import sys
import unittest
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from scripts.analysis.entity_resolution import RepositoryLayout, build_master_entities


FIXTURE_ROOT = Path(__file__).resolve().parent / "fixtures" / "entity_resolution"


class EntityResolutionTestCase(unittest.TestCase):
    def setUp(self) -> None:
        self.layout = RepositoryLayout.from_project_root(FIXTURE_ROOT)

    def test_builds_master_dictionary_and_review_queue(self) -> None:
        master, review = build_master_entities(self.layout, season="2025-2026")

        self.assertIn("meta", master)
        self.assertIn("entities", master)
        self.assertIn("lookups", master)
        self.assertIn("review", review)

    def test_resolves_leagues_from_provider_folders(self) -> None:
        master, _review = build_master_entities(self.layout, season="2025-2026")
        by_source = master["lookups"]["by_source"]["league"]

        self.assertEqual(by_source["opta_scoresway:LaLiga_EA_Sports"], "league:esp-1")
        self.assertEqual(by_source["opta_scoresway:Premier_League"], "league:eng-1")
        self.assertEqual(by_source["opta_scoresway:Bundesliga"], "league:ger-1")
        self.assertEqual(by_source["opta_scoresway:Ligue_2_BKT"], "league:fra-2")

    def test_resolves_teams_accent_and_connector_variants(self) -> None:
        master, _review = build_master_entities(self.layout, season="2025-2026")
        by_source = master["lookups"]["by_source"]["team"]

        self.assertEqual(by_source["opta_scoresway:esp-1:Alavés"], "team:esp-1:9866")
        self.assertEqual(
            by_source["opta_scoresway:eng-1:Brighton and Hove Albion"],
            "team:eng-1:10204",
        )
        self.assertEqual(by_source["opta_scoresway:ger-1:Bayern Munich"], "team:ger-1:9823")

    def test_resolves_players_from_eventing_aliases(self) -> None:
        master, _review = build_master_entities(self.layout, season="2025-2026")
        by_source = master["lookups"]["by_source"]["player"]

        self.assertEqual(
            by_source["opta_scoresway:eng-1:9825:D. Rice"],
            "player:eng-1:9825:501",
        )
        self.assertEqual(
            by_source["opta_scoresway:eng-1:8678:M. Senesi"],
            "player:eng-1:8678:701",
        )
        self.assertEqual(
            by_source["opta_scoresway:esp-1:8634:Marc-André ter Stegen"],
            "player:esp-1:8634:601",
        )

    def test_default_build_includes_provider_aliases_from_all_available_seasons(self) -> None:
        master, _review = build_master_entities(self.layout)
        by_team_source = master["lookups"]["by_source"]["team"]
        by_player_source = master["lookups"]["by_source"]["player"]

        self.assertEqual(by_team_source["opta_scoresway:eng-1:Everton"], "team:eng-1:8668")
        self.assertEqual(
            by_player_source["opta_scoresway:eng-1:8668:J. Tarkowski"],
            "player:eng-1:8668:9010",
        )

    def test_legacy_indices_are_consistent(self) -> None:
        master, _review = build_master_entities(self.layout, season="2025-2026")
        by_legacy = master["lookups"]["by_legacy_id"]

        self.assertEqual(by_legacy["league"]["esp-1"], "league:esp-1")
        self.assertEqual(by_legacy["league"]["87"], "league:esp-1")
        self.assertEqual(by_legacy["team"]["9866"], "team:esp-1:9866")
        self.assertEqual(by_legacy["player"]["601"], "player:esp-1:8634:601")


if __name__ == "__main__":
    unittest.main()
