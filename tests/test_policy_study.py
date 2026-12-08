import json
import unittest

import numpy as np

from explorer.data import DAY, Slice
from explorer.learning import (
    Learned,
    dr_action_scores,
    forward_scores,
    gibbs,
    group_scores,
    select_table,
)
from explorer.models import ClickModel
from explorer.policy_study import OUTPUT, aggregate, verify_result
from explorer.score_calibration import calibration


class DirectPolicyLearning(unittest.TestCase):
    def test_simplex_grid_and_gap(self):
        anchor = np.array([0.65, 0.35])
        s = np.array([0.09, 0.16])
        t = 0.08
        p = gibbs(s, anchor, t)

        def objective(q):
            return q @ s - t * np.sum(q * np.log(q / anchor), axis=-1)

        x = np.arange(1, 10000) / 10000
        grid = np.column_stack([x, 1 - x])
        self.assertAlmostEqual(grid[np.argmax(objective(grid)), 0], p[0], places=4)
        q = np.array([0.3, 0.7])
        self.assertAlmostEqual(
            objective(p) - objective(q), t * q @ np.log(q / p), places=13
        )
        np.testing.assert_array_equal(gibbs(s, anchor, None), anchor)
        np.testing.assert_array_equal(
            gibbs(np.array([1e6, -1e6]), anchor, 0.01), [1.0, 0.0]
        )

    def test_log_partition_gradient_and_hessian(self):
        anchor = np.array([0.6, 0.3, 0.1])
        s, t = np.array([0.07, 0.10, 0.01]), 0.08

        def dual(x):
            return t * np.log(np.sum(anchor * np.exp(x / t)))

        p = gibbs(s, anchor, t)
        delta = 1e-6 * np.eye(3)
        gradient = [(dual(s + d) - dual(s - d)) / (2e-6) for d in delta]
        jacobian = np.stack(
            [
                (gibbs(s + d, anchor, t) - gibbs(s - d, anchor, t)) / (2e-6)
                for d in delta
            ]
        )
        np.testing.assert_allclose(gradient, p, atol=1e-9)
        np.testing.assert_allclose(
            jacobian, (np.diag(p) - np.outer(p, p)) / t, atol=1e-8
        )

    def test_known_context_reward_and_paired_ope(self):
        # Exhaustive finite mixture, four equally frequent assignments per context.
        group = np.repeat([0, 1], 4)
        actions = np.array([0, 0, 0, 1, 0, 1, 1, 1])
        log_p = np.where(group == 0, 0.25, 0.75)
        prop = np.where(actions == 1, log_p, 1 - log_p)
        hist = np.column_stack((group, group * 0))
        batch = Slice(np.zeros(8), actions, (actions == group).astype(int), prop, hist)
        q = np.full((8, 2), 0.37)
        pseudo = dr_action_scores(batch, q)
        pooled, grouped = group_scores(
            np.array([pseudo[:4].sum(0), pseudo[4:].sum(0), [0, 0]]),
            np.array([4, 4, 0]),
        )
        np.testing.assert_allclose(pooled, [0.5, 0.5], atol=1e-14)
        np.testing.assert_allclose(grouped, [[1, 0], [0, 1], [0.5, 0.5]], atol=1e-14)
        anchor = np.full(2, 0.5)
        ctx = gibbs(grouped, anchor, 0.1)
        model = ClickModel(np.array([0.0, 0.0, 0.0]), False)
        frozen = Learned(anchor, 0, ctx, anchor, anchor, model, model)
        repeated = Slice(
            np.repeat(4 * DAY + np.arange(18) * 14400, 8),
            np.tile(actions, 18),
            np.tile(batch.click, 18),
            np.tile(prop, 18),
            np.tile(hist, (18, 1)),
        )
        out = aggregate([repeated], frozen)
        diff = 1000 * (ctx[0, 0] - 0.5)
        for metric in ("dr", "ips", "snips"):
            np.testing.assert_allclose(
                out["contextual_minus"]["pooled"][metric]["ci"], [diff, diff], atol=1e-9
            )

    def test_validation_tie_and_forward_isolation(self):
        _, record = select_table(
            np.zeros((1, 2)), np.array([0.6, 0.4]), np.zeros((1, 2)), 8
        )
        self.assertIsNone(record["selected_temperature"])
        acts = np.tile([0, 1], 90)
        history = np.column_stack([acts, 1 - acts])
        click = (np.arange(180) % 9 == 0).astype(float)
        seconds = np.repeat(np.arange(3) * DAY, 60)
        train = Slice(seconds, acts, click, np.full(180, 0.5), history)
        original = forward_scores(train)
        self.assertTrue(
            all(f["last_fit_second"] < f["first_scored_second"] for f in original[-1])
        )
        # Later rows are outside training. Their labels cannot affect either fold or scores.
        extended = Slice(
            np.r_[seconds, 4 * DAY],
            np.r_[acts, 0],
            np.r_[click, 1.0],
            np.r_[train.propensity, 0.5],
            np.vstack([history, [0, 0]]),
        )
        for a, b in zip(original[:3], forward_scores(extended)[:3]):
            np.testing.assert_array_equal(a, b)

    def test_doubly_robust_product_bias(self):
        d = calibration()
        for row in d["rows"]:
            self.assertAlmostEqual(row["analytic_bias"], row["product_bias"])
            offset = abs(row["monte_carlo_bias"] - row["analytic_bias"])
            self.assertLess(offset, 5 * row["bias_monte_carlo_se"])
            if "correct" in (row["logging_model"], row["reward_model"]):
                self.assertAlmostEqual(row["analytic_bias"], 0)
            else:
                self.assertGreater(abs(row["analytic_bias"]), 0.01)

    def test_reproduction_tolerance_preserves_support_and_counts(self):
        tiny = {"training": {"contextual": {"table": [[1e-13, 1.0]]}}, "n": 123}
        self.assertEqual(verify_result(tiny, tiny), 0)
        with self.assertRaisesRegex(ValueError, "table"):
            verify_result(
                tiny, {"training": {"contextual": {"table": [[0.0, 1.0]]}}, "n": 123}
            )
        with self.assertRaisesRegex(ValueError, "n"):
            verify_result(tiny, dict(tiny, n=124))
        self.assertEqual(verify_result(30000.00000001, 30000.00000002, ("ess",)), 1)
        with self.assertRaisesRegex(ValueError, "dr"):
            verify_result(1.0, 1.0001, ("dr",))

    def test_versioned_tables_and_logger(self):
        d = json.loads(OUTPUT.read_text())
        for s in d["campaigns"].values():
            t = s["training"]
            for name in ("contextual", "pooled"):
                policy = t[name]
                self.assertTrue(np.all(np.array(policy["table"]) > 0))
                np.testing.assert_allclose(
                    np.sum(policy["table"], axis=1), 1.0, rtol=0, atol=5e-11
                )
                best = max(
                    policy["path"], key=lambda row: row["validation_dr_per_1000"]
                )
                self.assertEqual(best["temperature"], policy["selected_temperature"])
        ref = d["separate_women"]["evaluation"]
        self.assertEqual(ref["n"], sum(ref["per_item_counts"]))
        self.assertEqual(ref["observed_items"], 46)
        self.assertGreater(ref["n"], 1000000)
