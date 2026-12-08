"""Exploratory checks added after the original test result, with policies held fixed."""
import numpy as np

from .estimators import block_multiplicities, interval, weights


def dr_contributions(predicted_target, predicted_logged, importance, reward):
    """Individual DR values in clicks/impression, including the logged residual."""
    return predicted_target + importance * (reward - predicted_logged)


def paired_dr(test, first, second, model, block, draws):
    """Score both policies with one common, pre-test reward model and paired blocks."""
    row = np.arange(len(test))
    logits = model.scores(test.affinity)
    predicted = np.exp(-np.logaddexp(0, -logits))
    logged = predicted[row, test.action]
    first_values = dr_contributions(predicted[row, first], logged,
                                    weights(test.action == first, test.propensity), test.click)
    second_values = dr_contributions(predicted[row, second], logged,
                                     weights(test.action == second, test.propensity), test.click)
    direct = predicted[row, first] - predicted[row, second]
    # Subtract row by row. Contributions on policy agreements cancel exactly.
    difference = first_values - second_values
    block_n = np.bincount(block, minlength=draws.shape[1])
    totals = np.bincount(block, weights=difference, minlength=draws.shape[1])
    replicates = 1000 * (draws @ totals) / (draws @ block_n)
    return {
        "browsing_rate": float(1000 * first_values.mean()),
        "fixed_rate": float(1000 * second_values.mean()),
        "predicted_difference": float(1000 * direct.mean()),
        "residual_correction": float(1000 * (difference-direct).mean()),
        "difference": float(1000 * difference.mean()),
        "paired_ci": interval(replicates),
    }


def history_rates(batch):
    """Observed response under the logger, grouped by the pre-impression signal."""
    active = np.any(batch.affinity > 0, axis=1)
    groups = {}
    for name, mask in [("prior_clicks", active), ("no_prior_clicks", ~active)]:
        n = int(mask.sum())
        clicks = int(batch.click[mask].sum())
        groups[name] = {"n": n, "clicks": clicks, "clicks_per_1000": 1000 * clicks / n if n else None}
    return groups


def diagnostics(test, browsing, fixed, trained, ablated, block, interval_settings):
    blocks_per_day = 24 // interval_settings["hours"]
    draws = block_multiplicities(3 * blocks_per_day, interval_settings["replicates"], interval_settings["seed"])
    days = []
    for day in range(3):
        mask = block // blocks_per_day == day
        diff = mask & (browsing != fixed)
        days.append({
            "date_utc": f"2019-11-{28 + day}", "n": int(mask.sum()),
            "fixed_matches": int(np.sum(mask & (test.action == fixed))),
            "changed_choices": int(diff.sum()),
            "browsing_matches_on_changes": int(np.sum(diff & (test.action == browsing))),
            "fixed_matches_on_changes": int(np.sum(diff & (test.action == fixed))),
        })
    return {
        "status": "Exploratory, specified after the primary test result",
        "contrast": "browsing minus global fixed, clicks per 1,000",
        "doubly_robust": {
            name: paired_dr(test, browsing, fixed, model, block, draws)
            for name, model in [("browsing_reward_model", trained), ("item_only_reward_model", ablated)]
        },
        "daily_support": days,
    }
