from __future__ import annotations

import unittest

from scripts.analysis.position_kpis.extractors import (
    PlayerMetricAccumulator,
    build_ratio,
    coerce_position_label,
    infer_position_bucket,
)


class ExtractorTests(unittest.TestCase):
    def test_position_labels_from_setup_codes(self):
        self.assertEqual(coerce_position_label("1"), "Goalkeeper")
        self.assertEqual(coerce_position_label("2"), "Defender")
        self.assertEqual(coerce_position_label("5"), "Substitute")

    def test_bucket_inference_for_wide_and_central_roles(self):
        self.assertEqual(infer_position_bucket("Defender", 50), "centre-back")
        self.assertEqual(infer_position_bucket("Defender", 10), "full-back")
        self.assertEqual(infer_position_bucket("Midfielder", 80), "winger")
        self.assertEqual(infer_position_bucket("Forward", 50), "forward")

    def test_ratio_builder_handles_zero_denominator(self):
        self.assertIsNone(build_ratio(5, 0))
        self.assertAlmostEqual(build_ratio(3, 6), 0.5)

    def test_player_average_y(self):
        player = PlayerMetricAccumulator(player_id="1", player_name="A", team_name="T")
        self.assertIsNone(player.average_y())
        player.y_sum = 90
        player.y_count = 2
        self.assertEqual(player.average_y(), 45)


if __name__ == "__main__":
    unittest.main()
