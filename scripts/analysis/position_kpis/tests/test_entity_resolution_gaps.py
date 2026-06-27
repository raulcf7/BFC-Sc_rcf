from __future__ import annotations

import json
import tempfile
import unittest
from contextlib import redirect_stdout
from io import BytesIO, TextIOWrapper
from pathlib import Path

from scripts.analysis.position_kpis.audit_entity_resolution_gaps import audit_entity_resolution_gaps, print_table


class EntityResolutionGapAuditTests(unittest.TestCase):
    def write_snapshot(self, root: Path, file_name: str, rows: list[dict]) -> None:
        (root / file_name).write_text(
            json.dumps(
                {
                    "meta": {
                        "league_name": "Test League",
                        "season": "2025-2026",
                        "provider_league": "Test_League",
                        "rows": len(rows),
                    },
                    "rows": rows,
                }
            ),
            encoding="utf-8",
        )

    def test_audits_team_and_player_resolution_gaps_by_minutes(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            snapshot_root = root / "position_kpis"
            snapshot_root.mkdir()
            dictionary_path = root / "master_entities.json"
            dictionary_path.write_text(
                json.dumps(
                    {
                        "entities": {
                            "teams": {
                                "team:bel-1:8203": {
                                    "display_name": "KV Mechelen",
                                    "canonical_name": "KV Mechelen",
                                    "league_uid": "league:bel-1",
                                    "source_ids": {"fotmob": 8203},
                                    "aliases": ["KV Mechelen"],
                                    "source_names": {"fotmob": ["KV Mechelen"], "opta_scoresway": []},
                                }
                            },
                            "players": {
                                "player:ok": {"source_ids": {"fotmob": 10}},
                                "player:no-fotmob": {"source_ids": {}},
                            }
                        }
                    }
                ),
                encoding="utf-8",
            )
            self.write_snapshot(
                snapshot_root,
                "Test_League_2025-2026.json",
                [
                    {
                        "player_uid": None,
                        "player_id": "opta-p1",
                        "player_name": "A. Batrakov",
                        "player_display_name": "A. Batrakov",
                        "team_uid": None,
                        "team_id": None,
                        "team_name": "Lokomotiv Moskva",
                        "league_id": "rus-1",
                        "league_name": "Russian Premier Liga",
                        "provider_league": "Russian_Premier_Liga",
                        "season": "2025-2026",
                        "position_bucket": "forward",
                        "context": {"matches": 2, "minutes_played": 180},
                    },
                    {
                        "player_uid": None,
                        "player_id": "opta-p4",
                        "player_name": "Mechelen Player",
                        "player_display_name": "Mechelen Player",
                        "team_uid": None,
                        "team_id": None,
                        "team_name": "Mechelen",
                        "league_id": "bel-1",
                        "league_name": "Jupiler Pro League",
                        "provider_league": "Jupiler_Pro_League",
                        "season": "2025-2026",
                        "position_bucket": "forward",
                        "context": {"matches": 1, "minutes_played": 45},
                    },
                    {
                        "player_uid": "player:no-fotmob",
                        "player_id": "opta-p2",
                        "player_name": "No Photo",
                        "player_display_name": "No Photo",
                        "team_uid": "team:rus-1:10003",
                        "team_id": "10003",
                        "team_name": "Resolved Team",
                        "league_id": "rus-1",
                        "league_name": "Russian Premier Liga",
                        "provider_league": "Russian_Premier_Liga",
                        "season": "2025-2026",
                        "position_bucket": "forward",
                        "context": {"matches": 1, "minutes_played": 90},
                    },
                    {
                        "player_uid": "player:ok",
                        "player_id": "opta-p3",
                        "player_name": "Resolved",
                        "player_display_name": "Resolved",
                        "team_uid": "team:rus-1:10003",
                        "team_id": "10003",
                        "team_name": "Resolved Team",
                        "league_id": "rus-1",
                        "league_name": "Russian Premier Liga",
                        "provider_league": "Russian_Premier_Liga",
                        "season": "2025-2026",
                        "position_bucket": "forward",
                        "context": {"matches": 1, "minutes_played": 45},
                    },
                ],
            )

            audit = audit_entity_resolution_gaps(snapshot_root=snapshot_root, dictionary_path=dictionary_path)

        self.assertEqual(audit["summary"]["team_gaps"], 2)
        self.assertEqual(audit["summary"]["player_gaps"], 3)
        self.assertEqual(audit["teams"][0]["team_name"], "Lokomotiv Moskva")
        self.assertEqual(audit["teams"][0]["total_minutes"], 180.0)
        mechelen_gap = next(team for team in audit["teams"] if team["team_name"] == "Mechelen")
        self.assertEqual(mechelen_gap["candidate_overrides"][0]["fotmob_id"], 8203)
        self.assertEqual(mechelen_gap["candidate_overrides"][0]["display_name"], "KV Mechelen")
        self.assertEqual(audit["players"][0]["player_name"], "A. Batrakov")
        self.assertEqual(audit["players"][0]["reason"], "player_team_unresolved")
        no_photo_gap = next(player for player in audit["players"] if player["player_name"] == "No Photo")
        self.assertEqual(no_photo_gap["reason"], "player_fotmob_id_missing")

    def test_print_table_is_safe_for_windows_legacy_console_encoding(self):
        output = BytesIO()
        console = TextIOWrapper(output, encoding="cp1252", errors="strict")

        with redirect_stdout(console):
            print_table(
                "Team gaps",
                [
                    {
                        "team_name": "Osijek",
                        "league_name": "Croatian League",
                        "total_minutes": 90,
                        "sample_players": ["Luka Lučić"],
                    }
                ],
                limit=1,
            )
        console.flush()

        self.assertIn("Luka", output.getvalue().decode("cp1252"))

    def test_print_table_shows_first_team_override_candidate(self):
        output = BytesIO()
        console = TextIOWrapper(output, encoding="utf-8", errors="strict")

        with redirect_stdout(console):
            print_table(
                "Team gaps",
                [
                    {
                        "team_name": "Mechelen",
                        "league_name": "Jupiler Pro League",
                        "total_minutes": 90,
                        "sample_players": ["A. Player"],
                        "candidate_overrides": [
                            {"display_name": "KV Mechelen", "fotmob_id": 8203, "score": 90}
                        ],
                    }
                ],
                limit=1,
            )
        console.flush()

        self.assertIn("candidate: KV Mechelen=8203", output.getvalue().decode("utf-8"))

    def test_team_override_candidates_do_not_match_substrings_inside_other_names(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            root = Path(temp_dir)
            snapshot_root = root / "position_kpis"
            snapshot_root.mkdir()
            dictionary_path = root / "master_entities.json"
            dictionary_path.write_text(
                json.dumps(
                    {
                        "entities": {
                            "teams": {
                                "team:gre-1:8120": {
                                    "display_name": "AE Larissa",
                                    "canonical_name": "AE Larissa",
                                    "league_uid": "league:gre-1",
                                    "source_ids": {"fotmob": 8120},
                                }
                            }
                        }
                    }
                ),
                encoding="utf-8",
            )
            self.write_snapshot(
                snapshot_root,
                "Greek_Super_League_2025-2026.json",
                [
                    {
                        "player_uid": None,
                        "player_id": "opta-p5",
                        "player_name": "Aris Player",
                        "team_uid": None,
                        "team_id": None,
                        "team_name": "Aris",
                        "league_id": "gre-1",
                        "league_name": "Super League",
                        "provider_league": "Super_League",
                        "season": "2025-2026",
                        "context": {"matches": 1, "minutes_played": 90},
                    },
                ],
            )

            audit = audit_entity_resolution_gaps(snapshot_root=snapshot_root, dictionary_path=dictionary_path)

        self.assertEqual(audit["teams"][0]["candidate_overrides"], [])


if __name__ == "__main__":
    unittest.main()
