"""A finite population with exactly known policy value for checking DR bias."""

import numpy as np


def calibration(repetitions=4096, n=2000):
    context_p = np.array([0.7, 0.3])
    logger = np.array([[0.80, 0.15, 0.05], [0.05, 0.15, 0.80]])
    target = np.array([[0.15, 0.25, 0.60], [0.65, 0.25, 0.10]])
    truth = np.array([[0.03, 0.05, 0.11], [0.16, 0.06, 0.02]])
    value = float(context_p @ np.sum(target * truth, axis=1))
    # Enumerate (context, displayed action, binary reward) in this order.
    reward = np.array([0, 1])
    event_p = (context_p[:, None] * logger)[:, :, None] * np.stack(
        [1 - truth, truth], axis=2
    )
    draws = np.random.default_rng(20261208).multinomial(
        n, event_p.ravel(), size=repetitions
    )
    rows = []
    for model_key, model in [
        ("correct", truth),
        ("pooled_constant", np.full_like(truth, 0.06)),
    ]:
        for prop_key, prop in [
            ("correct", logger),
            ("uniform", np.full_like(logger, 1 / 3)),
        ]:
            direct = np.sum(target * model, axis=1)[:, None, None]
            score = direct + (target / prop)[:, :, None] * (reward - model[:, :, None])
            expected = float(np.sum(score * event_p))
            bias_product = float(
                np.sum(
                    context_p[:, None] * target * (1 - logger / prop) * (model - truth)
                )
            )
            variance = float(np.sum(event_p * (score - expected) ** 2))
            trials = draws @ score.ravel() / n
            rows.append(
                {
                    "reward_model": model_key,
                    "logging_model": prop_key,
                    "analytic_bias": expected - value,
                    "product_bias": bias_product,
                    "monte_carlo_bias": float(trials.mean() - value),
                    "analytic_sd": float(np.sqrt(variance / n)),
                    "monte_carlo_sd": float(trials.std(ddof=1)),
                    "bias_monte_carlo_se": float(np.sqrt(variance / (n * repetitions))),
                }
            )
    return {
        "kind": "Constructed independent assignments with known value",
        "true_value": value,
        "n": n,
        "repetitions": repetitions,
        "seed": 20261208,
        "rows": rows,
    }
