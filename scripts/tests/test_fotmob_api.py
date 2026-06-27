import json
import tempfile
import unittest
from pathlib import Path


class FotmobApiTests(unittest.TestCase):
    def test_build_api_url_uses_current_data_namespace(self):
        from scripts.scraping.fotmob_api import build_api_url

        self.assertEqual(
            build_api_url("tltable", leagueId=47, season="2025/2026"),
            "https://www.fotmob.com/api/data/tltable?leagueId=47&season=2025%2F2026",
        )

    def test_write_json_mapping_preserves_existing_file_when_payload_is_empty(self):
        from scripts.scraping.fotmob_api import write_json_mapping

        with tempfile.TemporaryDirectory() as tmp_dir:
            output_path = Path(tmp_dir) / "all_teams.json"
            output_path.write_text(json.dumps({"eng-1": [{"id": 9937, "name": "Brentford"}]}), encoding="utf-8")

            did_write = write_json_mapping(output_path, {}, require_non_empty=True)

            self.assertFalse(did_write)
            self.assertEqual(json.loads(output_path.read_text(encoding="utf-8")), {"eng-1": [{"id": 9937, "name": "Brentford"}]})

    def test_merge_mapping_ignores_none_payloads(self):
        from scripts.scraping.fotmob_api import merge_mapping

        target = {"9937": ["W"]}

        merge_mapping(target, None)
        merge_mapping(target, {"8456": ["D"]})

        self.assertEqual(target, {"9937": ["W"], "8456": ["D"]})

    def test_extract_table_groups_reads_regular_and_composite_payloads(self):
        from scripts.scraping.fotmob_api import extract_table_groups

        regular = {"table": {"all": [{"id": 1}], "home": [{"id": 1}]}}
        composite = {"tables": [{"table": {"all": [{"id": 2}], "away": [{"id": 2}]}}]}

        self.assertEqual(extract_table_groups(regular), {"all": [{"id": 1}], "home": [{"id": 1}]})
        self.assertEqual(extract_table_groups(composite), {"all": [{"id": 2}], "away": [{"id": 2}]})

    def test_has_non_empty_section_rejects_null_stats_sections(self):
        from scripts.scraping.fotmob_api import has_non_empty_section

        self.assertFalse(has_non_empty_section({"players": None, "teams": None}, "players", "teams"))
        self.assertTrue(has_non_empty_section({"players": [{"id": 1}], "teams": None}, "players", "teams"))

    def test_should_fetch_file_respects_force_for_existing_files(self):
        from scripts.scraping.fotmob_api import should_fetch_file

        with tempfile.TemporaryDirectory() as tmp_dir:
            output_path = Path(tmp_dir) / "team.json"
            output_path.write_text("x" * 1200, encoding="utf-8")

            self.assertFalse(should_fetch_file(output_path))
            self.assertTrue(should_fetch_file(output_path, force=True))


if __name__ == "__main__":
    unittest.main()
