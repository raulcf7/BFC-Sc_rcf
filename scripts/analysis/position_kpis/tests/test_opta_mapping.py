from __future__ import annotations

import unittest

from scripts.analysis.position_kpis.extractors import PlayerMetricAccumulator
from scripts.analysis.position_kpis.normalization_context import PlayerContextAccumulator
from scripts.analysis.position_kpis.opta_mapping import (
    KPI_OPTA_MAPPING_REGISTRY,
    get_kpi_mapping_coverage,
    resolve_all_kpi_values,
    resolve_kpi_value,
)


class OptaMappingTests(unittest.TestCase):
    def test_registry_exposes_auditable_direct_mapping(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Player",
            team_name="Team",
            metrics={"interceptions": 3.0},
        )

        result = resolve_kpi_value("interceptions", player, PlayerContextAccumulator())

        self.assertEqual(result.value, 3.0)
        self.assertEqual(result.trace.status, "mapped")
        self.assertEqual(result.trace.kind, "direct")
        self.assertIn("Interception", result.trace.source_events)
        self.assertIn("player.metrics.interceptions", result.trace.source_fields)

    def test_percentage_mapping_returns_formula_and_sources(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Goalkeeper",
            team_name="Team",
            metrics={"saves": 8.0},
        )
        context = PlayerContextAccumulator(goals_conceded=2)

        result = resolve_kpi_value("save_percentage", player, context)

        self.assertEqual(result.value, 0.8)
        self.assertEqual(result.trace.kind, "percentage")
        self.assertIn("saves / (saves + goals_conceded)", result.trace.formula)
        self.assertIn("player.metrics.saves", result.trace.source_fields)
        self.assertIn("context.goals_conceded", result.trace.source_fields)

    def test_accelerations_are_mapped_as_bfc_carry_burst_proxy(self):
        result = resolve_kpi_value(
            "accelerations",
            PlayerMetricAccumulator(
                player_id="1",
                player_name="Forward",
                team_name="Team",
                metrics={"accelerations": 2.0},
            ),
            PlayerContextAccumulator(),
        )

        self.assertEqual(result.value, 2.0)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("BFC acceleration proxy", " ".join(result.trace.notes))
        self.assertIn("not official tracking", " ".join(result.trace.notes).lower())

    def test_throw_in_vaep_to_box_is_mapped_as_bfc_xg_sequence_proxy(self):
        result = resolve_kpi_value(
            "throw_in_vaep_to_box",
            PlayerMetricAccumulator(
                player_id="1",
                player_name="Full-back",
                team_name="Team",
                metrics={"throw_in_vaep_to_box": 0.42},
            ),
            PlayerContextAccumulator(),
        )

        self.assertEqual(result.value, 0.42)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("BFC throw-in box value proxy", " ".join(result.trace.notes))
        self.assertIn("not official vaep", " ".join(result.trace.notes).lower())

    def test_bfc_xg_and_dependent_metrics_are_mapped(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Forward",
            team_name="Team",
            metrics={"xg": 1.2, "goals": 2.0, "shots_on_target": 2.0, "misses": 1.0, "shots_post": 1.0},
        )

        xg = resolve_kpi_value("xg", player, PlayerContextAccumulator())
        differential = resolve_kpi_value("xg_differential", player, PlayerContextAccumulator())
        xg_per_shot = resolve_kpi_value("xg_per_shot", player, PlayerContextAccumulator())

        self.assertEqual(xg.value, 1.2)
        self.assertEqual(xg.trace.status, "mapped")
        self.assertIn("BFC xG", " ".join(xg.trace.notes))
        self.assertAlmostEqual(differential.value, 0.8)
        self.assertAlmostEqual(xg_per_shot.value, 0.3)

    def test_goals_prevented_is_mapped_from_bfc_xgot_faced(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Goalkeeper",
            team_name="Team",
            metrics={"xgot_faced": 1.4, "non_penalty_goals_conceded": 1.0},
        )

        result = resolve_kpi_value("goals_prevented", player, PlayerContextAccumulator())

        self.assertAlmostEqual(result.value, 0.4)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("BFC xGoT", " ".join(result.trace.notes))

    def test_bfc_xa_is_mapped_from_related_shot_xg(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Creator",
            team_name="Team",
            metrics={"xA": 0.72},
        )

        result = resolve_kpi_value("xA", player, PlayerContextAccumulator())

        self.assertEqual(result.value, 0.72)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("BFC xA", " ".join(result.trace.notes))

    def test_one_v_one_defensive_mapping_is_mapped_from_defensive_duels(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Defender",
            team_name="Team",
            metrics={
                "one_v_one_defensive_duel_wins": 2.0,
                "one_v_one_defensive_duel_attempts": 4.0,
            },
        )

        result = resolve_kpi_value("one_v_one_defensive_duels_won_pct", player, PlayerContextAccumulator())

        self.assertEqual(result.value, 0.5)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("defensive tackle/challenge", " ".join(result.trace.notes).lower())

    def test_short_medium_pass_accuracy_is_mapped_from_strict_short_open_play_passes(self):
        result = resolve_kpi_value(
            "short_medium_pass_accuracy",
            PlayerMetricAccumulator(player_id="1", player_name="Player", team_name="Team"),
            PlayerContextAccumulator(),
        )

        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("length < 15", " ".join(result.trace.notes).lower())

    def test_quick_recoveries_after_loss_is_mapped_from_five_second_team_window(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Presser",
            team_name="Team",
            metrics={"quick_recoveries_after_loss": 2.0},
        )

        result = resolve_kpi_value("quick_recoveries_after_loss", player, PlayerContextAccumulator())

        self.assertEqual(result.value, 2.0)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("5 seconds", result.trace.formula)

    def test_defensive_pressures_are_mapped_as_active_defensive_action_proxy(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Presser",
            team_name="Team",
            metrics={"defensive_pressures": 4.0},
        )

        result = resolve_kpi_value("defensive_pressures", player, PlayerContextAccumulator())

        self.assertEqual(result.value, 4.0)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("proxy", " ".join(result.trace.notes).lower())

    def test_progressive_carries_success_pct_is_mapped_from_reconstructed_sequence(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Carrier",
            team_name="Team",
            metrics={
                "progressive_carry_success": 3.0,
                "progressive_carry_attempts": 4.0,
            },
        )

        result = resolve_kpi_value("progressive_carries_success_pct", player, PlayerContextAccumulator())

        self.assertEqual(result.value, 0.75)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("reconstructed", " ".join(result.trace.notes).lower())
        self.assertIn("15", result.trace.formula)

    def test_goalkeeper_received_passes_are_mapped_from_sequence_inference(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Goalkeeper",
            team_name="Team",
            metrics={"back_passes_received_from_goalkeeper": 3.0},
        )

        result = resolve_kpi_value(
            "back_passes_received_from_goalkeeper",
            player,
            PlayerContextAccumulator(),
        )

        self.assertEqual(result.value, 3.0)
        self.assertEqual(result.trace.status, "mapped")
        self.assertIn("next same-team on-ball event", " ".join(result.trace.notes).lower())

    def test_shot_chain_mappings_are_promoted_from_unavailable(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Forward",
            team_name="Team",
            metrics={
                "goals_from_crosses": 1.0,
                "line_breaking_passes": 3.0,
                "passes_ending_in_shot": 4.0,
            },
        )

        goals_from_crosses = resolve_kpi_value("goals_from_crosses", player, PlayerContextAccumulator())
        line_breaking = resolve_kpi_value("line_breaking_passes", player, PlayerContextAccumulator())
        passes_to_shot = resolve_kpi_value("passes_ending_in_shot", player, PlayerContextAccumulator())

        self.assertEqual(goals_from_crosses.value, 1.0)
        self.assertEqual(goals_from_crosses.trace.status, "mapped")
        self.assertEqual(line_breaking.value, 3.0)
        self.assertEqual(line_breaking.trace.status, "mapped")
        self.assertEqual(passes_to_shot.value, 4.0)
        self.assertIn("Related Event ID", " ".join(passes_to_shot.trace.notes))

    def test_bulk_resolution_outputs_metrics_unresolved_and_mapping_traces(self):
        player = PlayerMetricAccumulator(
            player_id="1",
            player_name="Forward",
            team_name="Team",
            metrics={
                "goals": 2.0,
                "shots_on_target": 3.0,
                "misses": 4.0,
                "shots_post": 1.0,
            },
        )

        metrics, unresolved, mapping_traces = resolve_all_kpi_values(player, PlayerContextAccumulator())

        self.assertEqual(metrics["shots_per_goal"], 4.0)
        self.assertEqual(unresolved, {})
        self.assertNotIn("accelerations", unresolved)
        self.assertEqual(mapping_traces["goals"]["kind"], "direct")
        self.assertEqual(mapping_traces["xA"]["status"], "mapped")

    def test_registry_has_coverage_for_every_configured_phase_six_kpi(self):
        expected_kpis = {
            "throw_in_vaep_to_box",
            "goals_prevented",
            "save_percentage",
            "keeper_claims",
            "keeper_sweeper_actions",
            "aerial_duels_won",
            "aerial_duels_won_pct",
            "back_passes_received_from_goalkeeper",
            "clean_sheets",
            "goals_conceded",
            "shots_against",
            "interceptions",
            "xg",
            "defensive_pressures",
            "defensive_duels_won_pct",
            "one_v_one_defensive_duels_won_pct",
            "fouls_committed",
            "clearances",
            "progressive_carries_success_pct",
            "losses_own_half",
            "progressive_pass_accuracy",
            "long_ball_accuracy",
            "line_breaking_passes",
            "recoveries",
            "recoveries_final_third",
            "recoveries_opponent_half",
            "quick_recoveries_after_loss",
            "offensive_duels_won_pct",
            "dangerous_dribble_success_pct",
            "xg_differential",
            "cross_accuracy_to_box",
            "pass_accuracy_to_box",
            "xA",
            "short_medium_pass_accuracy",
            "forward_pass_accuracy",
            "final_third_pass_accuracy",
            "ball_losses",
            "goals_from_crosses",
            "goals",
            "shots_on_target",
            "assists",
            "key_passes",
            "shots_per_goal",
            "accelerations",
            "first_goals",
            "non_penalty_goals",
            "xg_per_shot",
            "passes_ending_in_shot",
            "touches_in_opp_box",
            "winning_goals",
        }

        self.assertEqual(set(KPI_OPTA_MAPPING_REGISTRY), expected_kpis)
        coverage = get_kpi_mapping_coverage()
        self.assertIn("mapped", coverage)
        self.assertIn("partial", coverage)
        self.assertIn("unavailable", coverage)
        self.assertEqual(coverage["partial"], [])
        self.assertEqual(coverage["unavailable"], [])


if __name__ == "__main__":
    unittest.main()
