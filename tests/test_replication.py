import itertools
import json
import unittest
from math import fsum

import numpy as np

from explorer.coverage import calibration, compatible_bounds, count_interval, thinning
from explorer.data import ROOT
from explorer.models import ClickModel
from explorer.serving import sparse_choices


class CounterfactualBounds(unittest.TestCase):
    def test_bounds_attained_by_binary_completions(self):
        # A match to A, a match to B, and a display of a third item; two agreements cancel.
        for observed_a, observed_b in itertools.product(range(2), repeat=2):
            totals = [(observed_a-b0)+(a1-observed_b)+(a2-b2)
                      for b0, a1, a2, b2 in itertools.product(range(2), repeat=4)]
            counts = dict(impressions=3, first_matches=1, second_matches=1,
                          first_clicks=observed_a, second_clicks=observed_b)
            self.assertEqual(compatible_bounds(5, counts), [min(totals)*200, max(totals)*200])

    def test_exact_assignment_enumeration(self):
        # Independent check by enumerating every assignment to 3 contexts and 3 items.
        outcomes = list(itertools.product(range(3), repeat=3))
        observed = [(int(x[0]==0)+int(x[1]==0), int(x[2]==1)) for x in outcomes]
        for a,b in itertools.product(range(3),range(2)):
            self.assertAlmostEqual(observed.count((a,b))/len(observed),
                                   thinning(2,1/3)[a]*thinning(1,1/3)[b])
        for true_count in range(13):
            pmf = thinning(true_count, .25)
            cover = fsum(prob for obs,prob in enumerate(pmf)
                         if count_interval(obs,12,.25)[0] <= true_count <= count_interval(obs,12,.25)[1])
            self.assertGreaterEqual(cover, .975-1e-12)

    def test_calibration_probabilities(self):
        for row in calibration()["scenarios"]:
            self.assertGreaterEqual(row["inverted_count_interval_coverage"], .95)
            if row["true_click_difference"]:
                self.assertAlmostEqual(row["resampling_coverage_upper_bound"],
                                       1-row["probability_zero_observed"])

    def test_shortcut_preserves_argmax(self):
        history = np.array([[0,0,0],[1,1,1],[0,2,0],[3,0,2]], dtype=float)
        for coeff in (-2., 0., 2.):
            model = ClickModel(np.array([0, .1, .1, -.2, coeff, 1, 0, 3]), True)
            default = model.choose(history[:1])[0]
            for batch in (history[:0], history[:1], history[1:], history):
                np.testing.assert_array_equal(sparse_choices(model,batch,default),model.choose(batch))


class ReplicationExport(unittest.TestCase):
    def test_policy_replay_and_reference(self):
        extra = json.loads((ROOT/"dashboard/data/replications.json").read_text())
        timing = json.loads((ROOT/"docs/inference-run.json").read_text())
        for key,d in extra["campaigns"].items():
            c = d["comparisons"]["global"]
            r = d["replay"]
            self.assertEqual(r["disagreements_on_zero_history"]+r["disagreements_with_history"], c["impressions"])
            n, k = d["splits"]["test"]["n"], d["source"]["catalog_size"]
            self.assertAlmostEqual(c["ips"], 1000*k*(c["first_clicks"]-c["second_clicks"])/n)
            for runtime in timing["campaigns"][key]:
                self.assertEqual(runtime["choice_digest_le_i64"], r["choice_digest_le_i64"])
                self.assertEqual(runtime["impressions"], n)
        ref = extra["online_reference"]
        self.assertAlmostEqual(ref["on_policy"]["observed_rate"], extra["campaigns"]["men"]["policies"]["uniform"]["ips"])
        for est in ref["estimates"].values():
            self.assertAlmostEqual(est["gap"], est["rate"] - ref["on_policy"]["observed_rate"])
