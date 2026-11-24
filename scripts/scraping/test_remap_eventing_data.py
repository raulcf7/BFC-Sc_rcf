"""Regression tests for safe remapping of persisted eventing data."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from remap_eventing_data import strip_mapped_fields
from opta_mappings import map_event


class RemapEventingDataTests(unittest.TestCase):
    def test_remap_retains_and_regenerates_existing_qualifiers(self):
        persisted_event = {
            "typeId": 1,
            "typeName": "Old pass label",
            "contestantId": "home-id",
            "qualifiers": [
                {
                    "qualifierId": 2,
                    "qualifierName": "Old qualifier label",
                    "value": "42",
                }
            ],
        }

        remapped = map_event(strip_mapped_fields(persisted_event))

        self.assertEqual(remapped["typeName"], "Pass")
        self.assertEqual(remapped["qualifiers"], [
            {"qualifierId": 2, "qualifierName": "Cross", "value": "42"}
        ])


if __name__ == "__main__":
    unittest.main()
