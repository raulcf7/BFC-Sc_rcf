from __future__ import annotations

import unittest

from scripts.analysis.position_kpis.xg_model import estimate_shot_xg, estimate_shot_xgot


class XgModelTests(unittest.TestCase):
    def test_close_central_shot_has_higher_xg_than_far_wide_shot(self):
        close_central = {"typeName": "Attempt Saved", "x": 94, "y": 50, "qualifiers": [{"qualifierName": "Regular Play"}]}
        far_wide = {"typeName": "Miss", "x": 74, "y": 18, "qualifiers": [{"qualifierName": "Regular Play"}]}

        self.assertGreater(estimate_shot_xg(close_central), estimate_shot_xg(far_wide))

    def test_big_chance_and_one_on_one_raise_xg(self):
        base = {"typeName": "Attempt Saved", "x": 87, "y": 50, "qualifiers": [{"qualifierName": "Regular Play"}]}
        big_chance = {
            "typeName": "Attempt Saved",
            "x": 87,
            "y": 50,
            "qualifiers": [{"qualifierName": "Regular Play"}, {"qualifierName": "Big Chance"}, {"qualifierName": "1 on 1"}],
        }

        self.assertGreater(estimate_shot_xg(big_chance), estimate_shot_xg(base))

    def test_headers_are_discounted_against_footed_shots(self):
        footed = {"typeName": "Attempt Saved", "x": 88, "y": 50, "qualifiers": [{"qualifierName": "Right Footed"}]}
        header = {"typeName": "Attempt Saved", "x": 88, "y": 50, "qualifiers": [{"qualifierName": "Head"}]}

        self.assertLess(estimate_shot_xg(header), estimate_shot_xg(footed))

    def test_penalty_uses_fixed_baseline(self):
        penalty = {"typeName": "Goal", "x": 88.5, "y": 50, "qualifiers": [{"qualifierName": "Penalty"}]}

        self.assertAlmostEqual(estimate_shot_xg(penalty), 0.76, places=3)

    def test_post_shot_goalmouth_and_goalkeeper_fields_do_not_change_pre_shot_xg(self):
        base = {"typeName": "Attempt Saved", "x": 88, "y": 50, "qualifiers": [{"qualifierName": "Regular Play"}]}
        with_post_shot = {
            "typeName": "Attempt Saved",
            "x": 88,
            "y": 50,
            "qualifiers": [
                {"qualifierName": "Regular Play"},
                {"qualifierName": "Goal Mouth Y", "value": "50"},
                {"qualifierName": "Goal Mouth Z", "value": "10"},
                {"qualifierName": "GK X Coordinate", "value": "98"},
                {"qualifierName": "GK Y Coordinate", "value": "49"},
                {"qualifierName": "Blocked X Coordinate", "value": "90"},
                {"qualifierName": "Blocked Y Coordinate", "value": "48"},
            ],
        }

        self.assertAlmostEqual(estimate_shot_xg(base), estimate_shot_xg(with_post_shot), places=6)

    def test_xgot_uses_post_shot_placement_for_on_target_shots(self):
        central = {
            "typeName": "Attempt Saved",
            "x": 88,
            "y": 50,
            "qualifiers": [
                {"qualifierName": "Goal Mouth Y", "value": "50"},
                {"qualifierName": "Goal Mouth Z", "value": "15"},
            ],
        }
        corner = {
            "typeName": "Attempt Saved",
            "x": 88,
            "y": 50,
            "qualifiers": [
                {"qualifierName": "Goal Mouth Y", "value": "7"},
                {"qualifierName": "Goal Mouth Z", "value": "65"},
            ],
        }

        self.assertGreater(estimate_shot_xgot(corner), estimate_shot_xgot(central))

    def test_xgot_is_only_available_for_non_penalty_on_target_shots(self):
        self.assertIsNone(estimate_shot_xgot({"typeName": "Miss", "x": 88, "y": 50, "qualifiers": []}))
        self.assertIsNone(
            estimate_shot_xgot({"typeName": "Goal", "x": 88.5, "y": 50, "qualifiers": [{"qualifierName": "Penalty"}]})
        )


if __name__ == "__main__":
    unittest.main()
