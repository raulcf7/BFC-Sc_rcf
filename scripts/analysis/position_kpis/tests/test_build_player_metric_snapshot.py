from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from scripts.analysis.position_kpis.build_player_metric_snapshot import (
    credit_shot_chain_metrics,
    enrich_player_metrics,
    merge_rows,
    process_match,
)
from scripts.analysis.position_kpis.extractors import PlayerMetricAccumulator
from scripts.analysis.position_kpis.xg_model import estimate_shot_xg


class BuildPlayerMetricSnapshotTests(unittest.TestCase):
    def write_match(self, events: list[dict]) -> Path:
        temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(temp_dir.cleanup)
        match_path = Path(temp_dir.name) / "Bundesliga" / "2025-2026" / "match.json"
        match_path.parent.mkdir(parents=True)
        match_path.write_text(
            json.dumps(
                {
                    "matchInfo": {
                        "homeTeam": "Team A",
                        "awayTeam": "Team B",
                        "score": {"home": 0, "away": 0},
                    },
                    "events": events,
                }
            ),
            encoding="utf-8",
        )
        return match_path

    def test_merge_rows_replaces_player_id_placeholder_with_real_name(self):
        existing = {
            "Team A:p1": {
                "player_id": "p1",
                "player_name": "p1",
                "context": {"matches": 1, "minutes_played_real": 90.0},
                "metrics": {},
                "unresolved": {},
                "primary_position_raw": "Defender",
                "position_bucket": "full-back",
            }
        }
        incoming = {
            "Team A:p1": {
                "player_id": "p1",
                "player_name": "Real Player",
                "context": {"matches": 1, "minutes_played_real": 45.0},
                "metrics": {},
                "unresolved": {},
                "primary_position_raw": "Defender",
                "position_bucket": "full-back",
            }
        }

        merged = merge_rows(existing, incoming)

        self.assertEqual(merged["Team A:p1"]["player_name"], "Real Player")

    def test_quick_recovery_after_team_loss_counts_within_five_seconds(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 0,
                    "teamName": "Team A",
                    "playerId": "p1",
                    "playerName": "Loser",
                    "timeMin": 10,
                    "timeSec": 0,
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Recoverer",
                    "timeMin": 10,
                    "timeSec": 4,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertEqual(rows["Team A:p2"]["metrics"].get("quick_recoveries_after_loss", 0.0), 1.0)

    def test_quick_recovery_after_team_loss_ignores_late_or_opponent_recoveries(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 0,
                    "teamName": "Team A",
                    "playerId": "p1",
                    "playerName": "Loser",
                    "timeMin": 10,
                    "timeSec": 0,
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team B",
                    "playerId": "p3",
                    "playerName": "Opponent",
                    "timeMin": 10,
                    "timeSec": 3,
                },
                {
                    "eventId": 3,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Late Recoverer",
                    "timeMin": 10,
                    "timeSec": 6,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertNotIn("quick_recoveries_after_loss", rows["Team A:p2"]["metrics"])
        self.assertNotIn("quick_recoveries_after_loss", rows["Team B:p3"]["metrics"])

    def test_goalkeeper_received_pass_uses_team_player_formation_and_next_same_team_action(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 16,
                    "typeName": "Team Set Up",
                    "teamName": "Team A",
                    "qualifiers": [
                        {"qualifierName": "Involved", "value": "gk1, p2"},
                        {"qualifierName": "Team Player Formation", "value": "1, 2"},
                    ],
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Outfielder",
                    "timeMin": 10,
                    "timeSec": 0,
                },
                {
                    "eventId": 3,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "gk1",
                    "playerName": "Goalkeeper",
                    "timeMin": 10,
                    "timeSec": 2,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertEqual(rows["Team A:gk1"]["primary_position_raw"], "Goalkeeper")
        self.assertEqual(rows["Team A:gk1"]["metrics"].get("back_passes_received_from_goalkeeper", 0.0), 1.0)

    def test_goalkeeper_received_pass_is_not_counted_when_next_action_is_not_goalkeeper(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 16,
                    "typeName": "Team Set Up",
                    "teamName": "Team A",
                    "qualifiers": [
                        {"qualifierName": "Involved", "value": "gk1, p2, p3"},
                        {"qualifierName": "Team Player Formation", "value": "1, 2, 3"},
                    ],
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Outfielder",
                    "timeMin": 10,
                    "timeSec": 0,
                },
                {
                    "eventId": 3,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p3",
                    "playerName": "Other Outfielder",
                    "timeMin": 10,
                    "timeSec": 2,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertNotIn("back_passes_received_from_goalkeeper", rows["Team A:gk1"]["metrics"])

    def test_progressive_carry_from_received_pass_counts_successful_terminal_action(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p1",
                    "playerName": "Creator",
                    "x": 30,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 0,
                    "qualifiers": [
                        {"qualifierName": "Pass End X", "value": "40"},
                        {"qualifierName": "Pass End Y", "value": "50"},
                    ],
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Carrier",
                    "x": 56,
                    "y": 52,
                    "timeMin": 10,
                    "timeSec": 5,
                    "qualifiers": [
                        {"qualifierName": "Pass End X", "value": "65"},
                        {"qualifierName": "Pass End Y", "value": "50"},
                    ],
                },
            ]
        )

        rows = process_match(match_path)

        self.assertEqual(rows["Team A:p2"]["metrics"].get("progressive_carry_attempts", 0.0), 1.0)
        self.assertEqual(rows["Team A:p2"]["metrics"].get("progressive_carry_success", 0.0), 1.0)

    def test_progressive_carry_from_received_pass_counts_loss_terminal_action_as_failed(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p1",
                    "playerName": "Creator",
                    "x": 30,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 0,
                    "qualifiers": [
                        {"qualifierName": "Pass End X", "value": "40"},
                        {"qualifierName": "Pass End Y", "value": "50"},
                    ],
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Dispossessed",
                    "outcome": 0,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Carrier",
                    "x": 56,
                    "y": 52,
                    "timeMin": 10,
                    "timeSec": 5,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertEqual(rows["Team A:p2"]["metrics"].get("progressive_carry_attempts", 0.0), 1.0)
        self.assertNotIn("progressive_carry_success", rows["Team A:p2"]["metrics"])

    def test_progressive_carry_is_not_counted_across_opponent_action_or_long_delay(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Carrier",
                    "x": 30,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 0,
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team B",
                    "playerId": "p3",
                    "playerName": "Opponent",
                    "x": 45,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 3,
                },
                {
                    "eventId": 3,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Carrier",
                    "x": 50,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 4,
                },
                {
                    "eventId": 4,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p4",
                    "playerName": "Slow Carrier",
                    "x": 30,
                    "y": 50,
                    "timeMin": 11,
                    "timeSec": 0,
                },
                {
                    "eventId": 5,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p4",
                    "playerName": "Slow Carrier",
                    "x": 50,
                    "y": 50,
                    "timeMin": 11,
                    "timeSec": 20,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertNotIn("progressive_carry_attempts", rows["Team A:p2"]["metrics"])
        self.assertNotIn("progressive_carry_attempts", rows["Team A:p4"]["metrics"])

    def test_acceleration_proxy_counts_fast_forward_carry_from_received_pass(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p1",
                    "playerName": "Creator",
                    "x": 30,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 0,
                    "qualifiers": [
                        {"qualifierName": "Pass End X", "value": "40"},
                        {"qualifierName": "Pass End Y", "value": "50"},
                    ],
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Carrier",
                    "x": 55,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 4,
                    "qualifiers": [
                        {"qualifierName": "Pass End X", "value": "70"},
                        {"qualifierName": "Pass End Y", "value": "50"},
                    ],
                },
            ]
        )

        rows = process_match(match_path)

        self.assertEqual(rows["Team A:p2"]["metrics"].get("accelerations", 0.0), 1.0)

    def test_acceleration_proxy_ignores_slow_or_short_forward_carry(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Slow Carrier",
                    "x": 30,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 0,
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Slow Carrier",
                    "x": 45,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 8,
                },
                {
                    "eventId": 3,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p3",
                    "playerName": "Short Carrier",
                    "x": 30,
                    "y": 50,
                    "timeMin": 20,
                    "timeSec": 0,
                },
                {
                    "eventId": 4,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p3",
                    "playerName": "Short Carrier",
                    "x": 39,
                    "y": 50,
                    "timeMin": 20,
                    "timeSec": 2,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertNotIn("accelerations", rows["Team A:p2"]["metrics"])
        self.assertNotIn("accelerations", rows["Team A:p3"]["metrics"])

    def test_failed_take_on_counts_as_ball_loss_in_own_half(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Dribbler", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 1,
                "typeName": "Take On",
                "outcome": 0,
                "x": 42,
                "qualifiers": [{"qualifierName": "Offensive"}],
            },
        )

        self.assertEqual(player.metrics["ball_losses"], 1.0)
        self.assertEqual(player.metrics["losses_own_half"], 1.0)

    def test_failed_pass_counts_as_ball_loss(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Passer", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 2,
                "typeName": "Pass",
                "outcome": 0,
                "x": 42,
                "qualifiers": [
                    {"qualifierName": "Pass End X", "value": "58"},
                    {"qualifierName": "Pass End Y", "value": "50"},
                ],
            },
        )

        self.assertEqual(player.metrics["ball_losses"], 1.0)
        self.assertEqual(player.metrics["losses_own_half"], 1.0)

    def test_offensive_duels_use_offensive_qualifier_across_duel_events(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Duelist", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 3,
                "typeName": "Aerial",
                "outcome": 1,
                "qualifiers": [{"qualifierName": "Offensive"}],
            },
        )
        enrich_player_metrics(
            player,
            {
                "eventId": 4,
                "typeName": "Challenge",
                "outcome": 0,
                "qualifiers": [{"qualifierName": "Offensive"}],
            },
        )

        self.assertEqual(player.metrics["offensive_duel_attempts"], 2.0)
        self.assertEqual(player.metrics["offensive_duel_wins"], 1.0)

    def test_one_v_one_defensive_duels_use_defensive_actions_not_keeper_one_on_one(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Defender", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 5,
                "typeName": "Tackle",
                "outcome": 1,
                "qualifiers": [{"qualifierName": "Defensive"}],
            },
        )
        enrich_player_metrics(
            player,
            {
                "eventId": 6,
                "typeName": "Challenge",
                "outcome": 1,
                "qualifiers": [{"qualifierName": "Offensive"}],
            },
        )
        enrich_player_metrics(
            player,
            {
                "eventId": 7,
                "typeName": "Attempt Saved",
                "outcome": 1,
                "qualifiers": [{"qualifierName": "1 on 1"}],
            },
        )

        self.assertEqual(player.metrics["one_v_one_defensive_duel_attempts"], 1.0)
        self.assertEqual(player.metrics["one_v_one_defensive_duel_wins"], 1.0)

    def test_defensive_pressures_count_active_defensive_actions_proxy(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Presser", team_name="Team")

        for event in [
            {"eventId": 70, "typeName": "Tackle", "outcome": 1, "qualifiers": [{"qualifierName": "Defensive"}]},
            {"eventId": 71, "typeName": "Challenge", "outcome": 0, "qualifiers": [{"qualifierName": "Defensive"}]},
            {"eventId": 72, "typeName": "Foul", "outcome": 1, "qualifiers": [{"qualifierName": "Attempted Tackle"}]},
        ]:
            enrich_player_metrics(player, event)

        self.assertEqual(player.metrics.get("defensive_pressures", 0.0), 3.0)

    def test_defensive_pressures_exclude_aerial_interceptions_and_recoveries(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Presser", team_name="Team")

        for event in [
            {"eventId": 73, "typeName": "Aerial", "outcome": 1, "qualifiers": [{"qualifierName": "Defensive"}]},
            {"eventId": 74, "typeName": "Interception", "outcome": 1},
            {"eventId": 75, "typeName": "Ball Recovery", "outcome": 1},
        ]:
            enrich_player_metrics(player, event)

        self.assertNotIn("defensive_pressures", player.metrics)

    def test_forward_and_progressive_pass_thresholds_are_explicit(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Passer", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 8,
                "typeName": "Pass",
                "outcome": 1,
                "x": 40,
                "qualifiers": [
                    {"qualifierName": "Pass End X", "value": "45"},
                    {"qualifierName": "Pass End Y", "value": "50"},
                ],
            },
        )
        enrich_player_metrics(
            player,
            {
                "eventId": 9,
                "typeName": "Pass",
                "outcome": 1,
                "x": 40,
                "qualifiers": [
                    {"qualifierName": "Pass End X", "value": "55"},
                    {"qualifierName": "Pass End Y", "value": "50"},
                ],
            },
        )

        self.assertEqual(player.metrics["forward_pass_attempts"], 1.0)
        self.assertEqual(player.metrics["forward_pass_success"], 1.0)
        self.assertEqual(player.metrics["progressive_pass_attempts"], 1.0)
        self.assertEqual(player.metrics["progressive_pass_success"], 1.0)

    def test_short_medium_pass_uses_strict_short_open_play_threshold(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Passer", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 30,
                "typeName": "Pass",
                "outcome": 1,
                "qualifiers": [{"qualifierName": "Length", "value": "14.9"}],
            },
        )
        enrich_player_metrics(
            player,
            {
                "eventId": 31,
                "typeName": "Pass",
                "outcome": 1,
                "qualifiers": [{"qualifierName": "Length", "value": "15"}],
            },
        )

        self.assertEqual(player.metrics["short_medium_pass_attempts"], 1.0)
        self.assertEqual(player.metrics["short_medium_pass_success"], 1.0)

    def test_short_medium_pass_excludes_crosses_and_set_pieces(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Passer", team_name="Team")

        excluded_qualifiers = ["Cross", "Corner Taken", "Free Kick Taken", "Throw-in", "Goal Kick", "Long Ball"]
        for index, qualifier_name in enumerate(excluded_qualifiers, start=40):
            enrich_player_metrics(
                player,
                {
                    "eventId": index,
                    "typeName": "Pass",
                    "outcome": 1,
                    "qualifiers": [
                        {"qualifierName": "Length", "value": "10"},
                        {"qualifierName": qualifier_name},
                    ],
                },
            )

        self.assertNotIn("short_medium_pass_attempts", player.metrics)
        self.assertNotIn("short_medium_pass_success", player.metrics)

    def test_dangerous_dribbles_start_at_final_third(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Dribbler", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 10,
                "typeName": "Take On",
                "outcome": 1,
                "x": 66.7,
                "qualifiers": [{"qualifierName": "Offensive"}],
            },
        )

        self.assertEqual(player.metrics["dangerous_take_on_attempts"], 1.0)
        self.assertEqual(player.metrics["dangerous_take_on_success"], 1.0)

    def test_line_breaking_passes_use_through_ball_qualifier(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Passer", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 10,
                "typeName": "Pass",
                "outcome": 1,
                "qualifiers": [{"qualifierName": "Through Ball"}],
            },
        )

        self.assertEqual(player.metrics["line_breaking_passes"], 1.0)

    def test_related_pass_is_credited_as_pass_ending_in_shot_once(self):
        passer = PlayerMetricAccumulator(player_id="p1", player_name="Creator", team_name="Team")
        team_players = {"p1": passer}
        pass_event = {
            "eventId": 11,
            "typeName": "Pass",
            "playerId": "p1",
            "playerName": "Creator",
            "teamName": "Team",
            "keyPass": 1,
        }
        shot_event = {
            "eventId": 12,
            "typeName": "Attempt Saved",
            "playerId": "p2",
            "playerName": "Shooter",
            "teamName": "Team",
            "qualifiers": [{"qualifierName": "Related Event ID", "value": "11"}],
        }

        enrich_player_metrics(passer, pass_event)
        credit_shot_chain_metrics(team_players, shot_event, {"11": pass_event})

        self.assertEqual(passer.metrics["passes_ending_in_shot"], 1.0)

    def test_goal_from_cross_is_credited_to_scorer_from_related_cross(self):
        scorer = PlayerMetricAccumulator(player_id="p2", player_name="Scorer", team_name="Team")
        team_players = {"p2": scorer}
        cross_event = {
            "eventId": 20,
            "typeName": "Pass",
            "playerId": "p1",
            "playerName": "Crosser",
            "teamName": "Team",
            "qualifiers": [{"qualifierName": "Cross"}],
        }
        goal_event = {
            "eventId": 21,
            "typeName": "Goal",
            "playerId": "p2",
            "playerName": "Scorer",
            "teamName": "Team",
            "qualifiers": [{"qualifierName": "Related Event ID", "value": "20"}],
        }

        credit_shot_chain_metrics(team_players, goal_event, {"20": cross_event})

        self.assertEqual(scorer.metrics["goals_from_crosses"], 1.0)

    def test_related_pass_is_credited_with_bfc_xa_from_shot_xg(self):
        passer = PlayerMetricAccumulator(player_id="p1", player_name="Creator", team_name="Team")
        team_players = {"p1": passer}
        pass_event = {
            "eventId": 30,
            "typeName": "Pass",
            "playerId": "p1",
            "playerName": "Creator",
            "teamName": "Team",
        }
        shot_event = {
            "eventId": 31,
            "typeName": "Attempt Saved",
            "playerId": "p2",
            "playerName": "Shooter",
            "teamName": "Team",
            "x": 90,
            "y": 50,
            "qualifiers": [{"qualifierName": "Related Event ID", "value": "30"}],
        }

        credit_shot_chain_metrics(team_players, shot_event, {"30": pass_event})

        self.assertAlmostEqual(passer.metrics["xA"], estimate_shot_xg(shot_event, {"30": pass_event}))

    def test_xa_uses_closest_valid_related_pass_only(self):
        first_passer = PlayerMetricAccumulator(player_id="p1", player_name="First", team_name="Team")
        closest_passer = PlayerMetricAccumulator(player_id="p2", player_name="Closest", team_name="Team")
        team_players = {"p1": first_passer, "p2": closest_passer}
        first_pass = {
            "eventId": 40,
            "typeName": "Pass",
            "playerId": "p1",
            "playerName": "First",
            "teamName": "Team",
        }
        closest_pass = {
            "eventId": 41,
            "typeName": "Pass",
            "playerId": "p2",
            "playerName": "Closest",
            "teamName": "Team",
        }
        shot_event = {
            "eventId": 42,
            "typeName": "Goal",
            "playerId": "p3",
            "playerName": "Shooter",
            "teamName": "Team",
            "x": 91,
            "y": 49,
            "qualifiers": [
                {"qualifierName": "Related Event ID", "value": "40"},
                {"qualifierName": "2nd Related Event ID", "value": "41"},
            ],
        }

        credit_shot_chain_metrics(team_players, shot_event, {"40": first_pass, "41": closest_pass})

        self.assertNotIn("xA", first_passer.metrics)
        self.assertGreater(closest_passer.metrics.get("xA", 0.0), 0.0)

    def test_throw_in_vaep_to_box_proxy_credits_thrower_with_following_shot_xg(self):
        throw_in = {
            "eventId": 1,
            "periodId": 1,
            "typeName": "Pass",
            "outcome": 1,
            "teamName": "Team A",
            "playerId": "p1",
            "playerName": "Thrower",
            "x": 80,
            "y": 10,
            "timeMin": 10,
            "timeSec": 0,
            "qualifiers": [
                {"qualifierName": "Throw-in"},
                {"qualifierName": "Pass End X", "value": "85"},
                {"qualifierName": "Pass End Y", "value": "50"},
            ],
        }
        shot = {
            "eventId": 2,
            "periodId": 1,
            "typeName": "Attempt Saved",
            "outcome": 1,
            "teamName": "Team A",
            "playerId": "p2",
            "playerName": "Shooter",
            "x": 90,
            "y": 50,
            "timeMin": 10,
            "timeSec": 6,
            "qualifiers": [{"qualifierName": "Related Event ID", "value": "1"}],
        }
        match_path = self.write_match([throw_in, shot])

        rows = process_match(match_path)

        self.assertAlmostEqual(
            rows["Team A:p1"]["metrics"].get("throw_in_vaep_to_box", 0.0),
            estimate_shot_xg(shot, {"1": throw_in, "2": shot}),
        )

    def test_throw_in_vaep_to_box_proxy_ignores_broken_or_late_sequences(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p1",
                    "playerName": "Broken Thrower",
                    "x": 80,
                    "y": 10,
                    "timeMin": 10,
                    "timeSec": 0,
                    "qualifiers": [
                        {"qualifierName": "Throw-in"},
                        {"qualifierName": "Pass End X", "value": "85"},
                        {"qualifierName": "Pass End Y", "value": "50"},
                    ],
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Ball Recovery",
                    "outcome": 1,
                    "teamName": "Team B",
                    "playerId": "p3",
                    "playerName": "Opponent",
                    "x": 86,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 3,
                },
                {
                    "eventId": 3,
                    "periodId": 1,
                    "typeName": "Attempt Saved",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p2",
                    "playerName": "Shooter",
                    "x": 90,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 6,
                },
                {
                    "eventId": 4,
                    "periodId": 1,
                    "typeName": "Pass",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p4",
                    "playerName": "Late Thrower",
                    "x": 80,
                    "y": 10,
                    "timeMin": 20,
                    "timeSec": 0,
                    "qualifiers": [
                        {"qualifierName": "Throw-in"},
                        {"qualifierName": "Pass End X", "value": "85"},
                        {"qualifierName": "Pass End Y", "value": "50"},
                    ],
                },
                {
                    "eventId": 5,
                    "periodId": 1,
                    "typeName": "Attempt Saved",
                    "outcome": 1,
                    "teamName": "Team A",
                    "playerId": "p5",
                    "playerName": "Late Shooter",
                    "x": 90,
                    "y": 50,
                    "timeMin": 20,
                    "timeSec": 11,
                },
            ]
        )

        rows = process_match(match_path)

        self.assertNotIn("throw_in_vaep_to_box", rows["Team A:p1"]["metrics"])
        self.assertNotIn("throw_in_vaep_to_box", rows["Team A:p4"]["metrics"])

    def test_shot_events_accumulate_bfc_xg(self):
        player = PlayerMetricAccumulator(player_id="p1", player_name="Shooter", team_name="Team")

        enrich_player_metrics(
            player,
            {
                "eventId": 30,
                "typeName": "Attempt Saved",
                "outcome": 1,
                "x": 90,
                "y": 50,
                "qualifiers": [{"qualifierName": "Regular Play"}],
            },
        )

        self.assertGreater(player.metrics.get("xg", 0.0), 0.0)

    def test_goalkeeper_accumulates_xgot_faced_and_non_penalty_goals_conceded(self):
        match_path = self.write_match(
            [
                {
                    "eventId": 1,
                    "periodId": 16,
                    "typeName": "Team Set Up",
                    "teamName": "Team A",
                    "qualifiers": [
                        {"qualifierName": "Involved", "value": "gk1"},
                        {"qualifierName": "Team Player Formation", "value": "1"},
                    ],
                },
                {
                    "eventId": 2,
                    "periodId": 1,
                    "typeName": "Attempt Saved",
                    "outcome": 1,
                    "teamName": "Team B",
                    "playerId": "p2",
                    "playerName": "Shooter",
                    "x": 88,
                    "y": 50,
                    "timeMin": 10,
                    "timeSec": 1,
                    "qualifiers": [
                        {"qualifierName": "Goal Mouth Y", "value": "10"},
                        {"qualifierName": "Goal Mouth Z", "value": "60"},
                    ],
                },
                {
                    "eventId": 3,
                    "periodId": 1,
                    "typeName": "Goal",
                    "outcome": 1,
                    "teamName": "Team B",
                    "playerId": "p2",
                    "playerName": "Shooter",
                    "x": 90,
                    "y": 50,
                    "timeMin": 20,
                    "timeSec": 1,
                    "qualifiers": [
                        {"qualifierName": "Goal Mouth Y", "value": "50"},
                        {"qualifierName": "Goal Mouth Z", "value": "12"},
                    ],
                },
                {
                    "eventId": 4,
                    "periodId": 1,
                    "typeName": "Goal",
                    "outcome": 1,
                    "teamName": "Team B",
                    "playerId": "p2",
                    "playerName": "Shooter",
                    "x": 88.5,
                    "y": 50,
                    "timeMin": 30,
                    "timeSec": 1,
                    "qualifiers": [{"qualifierName": "Penalty"}],
                },
            ]
        )

        rows = process_match(match_path)

        goalkeeper_metrics = rows["Team A:gk1"]["metrics"]
        self.assertGreater(goalkeeper_metrics.get("xgot_faced", 0.0), 0.0)
        self.assertEqual(goalkeeper_metrics.get("non_penalty_goals_conceded", 0.0), 1.0)


if __name__ == "__main__":
    unittest.main()
