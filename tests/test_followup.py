import json
import unittest

import numpy as np

from explorer.estimators import weights
from explorer.evaluate import OUTPUT
from explorer.followup import dr_contributions


class FollowupEvaluation(unittest.TestCase):
    def test_known_value_when_either_component_is_correct(self):
        # Given context 0/1, logging chooses item 1 with probability 1/4 or 3/4.
        context = np.repeat([0, 1], 4)
        action = np.array([0, 0, 0, 1, 0, 1, 1, 1])
        reward = (context == action).astype(float)
        logged_p = np.where(action == 1, np.where(context == 0, .25, .75),
                            np.where(context == 0, .75, .25))
        target = np.zeros(8, dtype=int)
        biased = np.array([[.25, .7], [.8, .2]])
        correct = np.eye(2)
        for predictions, propensity in [(biased, logged_p), (correct, np.full(8, .5))]:
            contributions = dr_contributions(predictions[context, target], predictions[context, action],
                                              weights(action == target, propensity), reward)
            self.assertAlmostEqual(contributions.mean(), .5)
        wrong = dr_contributions(biased[context, target], biased[context, action],
                                 weights(action == target, np.full(8, .5)), reward)
        self.assertNotAlmostEqual(wrong.mean(), .5)

    def test_followup_reconciles_with_frozen_contrast(self):
        d = json.loads(OUTPUT.read_text())
        extra, primary = d["followup"], d["comparisons"]["global"]
        for fit in extra["doubly_robust"].values():
            self.assertAlmostEqual(fit["browsing_rate"]-fit["fixed_rate"],fit["difference"])
            self.assertAlmostEqual(fit["predicted_difference"]+fit["residual_correction"],fit["difference"])
            self.assertLess(fit["paired_ci"][0], 0)
            self.assertGreater(fit["paired_ci"][1], 0)
        rates = extra["history_rates_under_logger"]["test"]
        self.assertEqual(sum(r["n"] for r in rates.values()), d["splits"]["test"]["n"])
        self.assertEqual(sum(r["clicks"] for r in rates.values()), d["test_clicks"])
        for r in rates.values():
            self.assertAlmostEqual(r["clicks_per_1000"], 1000 * r["clicks"] / r["n"])
        days = extra["daily_support"]
        self.assertEqual(sum(r["n"] for r in days), d["splits"]["test"]["n"])
        self.assertEqual(sum(r["fixed_matches"] for r in days), d["policies"]["global"]["matches"])
        self.assertEqual(sum(r["changed_choices"] for r in days), primary["impressions"])
        self.assertEqual(sum(r["browsing_matches_on_changes"] for r in days), primary["first_matches"])
        self.assertEqual(sum(r["fixed_matches_on_changes"] for r in days), primary["second_matches"])
