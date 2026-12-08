import json
import unittest

import numpy as np

from explorer.data import DAY, K, Slice, split
from explorer.estimators import block_bootstrap, interval, values, weights
from explorer.evaluate import OUTPUT
from explorer.models import fixed_item, select_model


class PolicyEvaluation(unittest.TestCase):
    def test_exact_rewards_under_unequal_randomization(self):
        # Exhaustive finite mixture. Each context has four equally likely draws.
        context = np.repeat([0, 1], 4)
        action = np.array([0, 0, 0, 1, 0, 1, 1, 1])
        prob_one = np.where(context == 0, .25, .75)
        logging_p = np.where(action == 1, prob_one, 1-prob_one)
        reward = (action == context).astype(int)
        for target, truth in [(action == context, 1000), (action == 0, 500),
                              (action != context, 0), (np.full(8, .5), 500),
                              (logging_p, 750)]:
            v = values(weights(target, logging_p), reward)
            self.assertAlmostEqual(v["ips"], truth)
            self.assertAlmostEqual(v["snips"], truth)
        match = values(weights(action == context, logging_p), reward)
        self.assertAlmostEqual(match["ess"], 6)
        with self.assertRaises(ValueError):
            weights(np.array([1]), np.array([0]))
        with self.assertRaises(ValueError):
            values(np.zeros(8), reward)

    def test_pairing_and_block_denominators(self):
        # Three possible resamples of two unequal-volume blocks: AA, AB, BB.
        w = np.array([[2, 1], [1, 1], [1, 1], [1, 1]], dtype=float)
        clicks = np.array([1, 0, 0, 0])
        b = block_bootstrap(w, clicks, np.array([0, 1, 1, 1]), 2, repeats=1000)
        np.testing.assert_array_equal(np.unique(b["ips"][:, 0]), [0, 500, 2000])
        np.testing.assert_array_equal(np.unique(b["snips"][:, 0]), [0, 400, 1000])
        np.testing.assert_array_equal(np.unique(b["ips"][:, 0]-b["ips"][:, 1]), [0, 250, 1000])
        self.assertEqual(interval(b["ips"][:, 1]-b["ips"][:, 1]), [0, 0])

    def test_boundaries_and_equal_timestamps(self):
        ts = np.array([4*DAY, 3*DAY-1, 3*DAY, 4*DAY-1, 4*DAY, 7*DAY-1])
        ones = np.ones(6)
        log = Slice(ts, ones, ones, ones, np.zeros((6, K)))
        train, val, test = split(log)
        self.assertEqual(train.second.tolist(), [3*DAY-1])
        self.assertEqual(val.second.tolist(), [3*DAY, 4*DAY-1])
        self.assertEqual(test.second.tolist(), [4*DAY, 4*DAY, 7*DAY-1])
        log.second[0] = 7*DAY
        with self.assertRaises(ValueError):
            split(log)

    def test_fit_and_selection_are_isolated_from_test(self):
        rng = np.random.default_rng(42)
        count = K*100
        actions = np.tile(np.arange(K), 100)
        history = rng.binomial(1, .12, (count, K))
        clicks = rng.random(count) < (.04 + .75 * history[np.arange(count), actions])
        logs = Slice(np.repeat([0, 3*DAY, 4*DAY], [K*60, K*20, K*20]), actions, clicks,
                     np.full(count, 1/K), history)
        def select(log):
            train, val, _ = split(log)
            model, evidence = select_model(train, val, True)
            return model, evidence, fixed_item(train)
        model, evidence, fixed = select(logs)
        self.assertGreater(model.coefficients[K+1], 0)
        # Compare recommendations with identical held-out inputs before/after perturbing rewards.
        cases = np.eye(K) * 100
        np.testing.assert_array_equal(model.choose(cases), np.arange(K))
        logs.click[logs.second >= 4*DAY] ^= True
        logs.affinity[logs.second >= 4*DAY] = 1000
        other, other_evidence, other_fixed = select(logs)
        self.assertEqual(fixed, other_fixed)
        self.assertEqual(evidence, other_evidence)
        np.testing.assert_array_equal(model.coefficients, other.coefficients)


class MeasuredExport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = json.loads(OUTPUT.read_text())

    def test_population_and_support(self):
        d = self.d
        self.assertEqual(d["source"]["rows"], 452949)
        self.assertEqual(sum(d["source"]["position_counts"]), d["source"]["rows"])
        self.assertEqual(sum(s["n"] for s in d["splits"].values()), d["source"]["position_counts"][0])
        test_n = d["splits"]["test"]["n"]
        uniform = d["policies"]["uniform"]
        self.assertAlmostEqual(uniform["ips"], 1000*d["test_clicks"]/test_n)
        self.assertEqual(uniform["ess"], test_n)
        for key in ("global", "browsing", "ablated"):
            policy = d["policies"][key]
            self.assertEqual(policy["ess"], policy["matches"])
            self.assertEqual(policy["weight_mass"], K*policy["matches"])
            self.assertAlmostEqual(policy["ips"], 1000*K*policy["matched_clicks"]/test_n)

    def test_signal_and_time_drilldowns_reconcile(self):
        d = self.d
        groups = d["signal"]["groups"]
        self.assertEqual(sum(g["n"] for g in groups), d["splits"]["test"]["n"])
        for g in groups:
            self.assertEqual(sum(row["n"] for row in g["choices"]), g["n"])
        self.assertEqual(sum(row["matches"] for g in groups for row in g["choices"]),
                         d["policies"]["browsing"]["matches"])
        primary = d["comparisons"]["global"]
        self.assertEqual(sum(g["changed_from_global"] for g in groups), primary["impressions"])
        self.assertEqual(sum(b["n"] for b in d["blocks"]), d["splits"]["test"]["n"])
        for key in ("impressions", "first_matches", "second_matches", "first_clicks", "second_clicks"):
            self.assertEqual(sum(b[key] for b in d["blocks"]), primary[key])
        self.assertAlmostEqual(d["policies"]["browsing"]["ips"]-d["policies"]["global"]["ips"], primary["ips"])
