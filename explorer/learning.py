"""Forward-trained, KL-regularized stochastic policies for history strata."""

from dataclasses import dataclass

import numpy as np

from .data import DAY
from .models import cells, fit, fixed_item

TEMPERATURES = (None, 0.04, 0.01, 0.0025)


def history_group(affinity):
    return np.minimum(np.count_nonzero(affinity > 0, axis=1), 2)


def gibbs(scores, anchor, temperature):
    """Stable rowwise simplex optimizer. None is the infinite-temperature limit."""
    scores = np.asarray(scores, dtype=float)
    anchor = np.asarray(anchor, dtype=float)
    if (
        not np.all(np.isfinite(scores))
        or not np.all(anchor > 0)
        or not np.isclose(anchor.sum(), 1)
    ):
        raise ValueError("Invalid scores or full-support anchor")
    if temperature is None:
        return np.broadcast_to(anchor, scores.shape).copy()
    if not np.isfinite(temperature) or temperature <= 0:
        raise ValueError("Temperature must be positive")
    centered = (scores - scores.max(axis=-1, keepdims=True)) / temperature
    logits = centered + np.log(anchor)
    mass = np.exp(logits - logits.max(axis=-1, keepdims=True))
    return mass / mass.sum(axis=-1, keepdims=True)


def click_prob(model, affinity):
    return np.exp(-np.logaddexp(0.0, -model.scores(affinity)))


def dr_action_scores(batch, predicted):
    """One corrected score for each candidate, using one observed action per row."""
    out = predicted.copy()
    row = np.arange(len(batch))
    residual = batch.click - predicted[row, batch.action]
    out[row, batch.action] += residual / batch.propensity
    return out


def group_scores(sums, counts):
    pooled = sums.sum(axis=0) / counts.sum()
    grouped = np.broadcast_to(pooled, sums.shape).copy()
    observed = counts > 0
    grouped[observed] = sums[observed] / counts[observed, None]
    return pooled, grouped


def forward_scores(train):
    k = train.affinity.shape[1]
    sums, counts = np.zeros((3, k)), np.zeros(3, dtype=int)
    folds = []
    for day in (1, 2):
        earlier = train.select(train.second < day * DAY)
        held = train.select(
            (train.second >= day * DAY) & (train.second < (day + 1) * DAY)
        )
        if not len(earlier) or not len(held):
            raise ValueError("Missing forward fold")
        model = fit(cells(earlier, True), 100, True)
        values = dr_action_scores(held, click_prob(model, held.affinity))
        group = history_group(held.affinity)
        for g in range(3):
            mask = group == g
            sums[g] += values[mask].sum(axis=0)
            counts[g] += mask.sum()
        folds.append(
            {
                "fit_rows": len(earlier),
                "scored_rows": len(held),
                "last_fit_second": int(earlier.second.max()),
                "first_scored_second": int(held.second.min()),
            }
        )
    pooled, grouped = group_scores(sums, counts)
    return pooled, grouped, counts, folds


def select_table(scores, anchor, validation_totals, n):
    path = []
    best, best_value, selected = None, -np.inf, None
    for temp in TEMPERATURES:
        table = gibbs(scores, anchor, temp)
        value = float(np.sum(validation_totals * table) / n)
        path.append({"temperature": temp, "validation_dr_per_1000": 1000 * value})
        if value > best_value:
            best, best_value, selected = table, value, temp
    return best, {
        "selected_temperature": selected,
        "path": path,
        "table": best.tolist(),
    }


@dataclass
class Learned:
    anchor: np.ndarray
    fixed: int
    contextual: np.ndarray
    pooled: np.ndarray
    same_temperature: np.ndarray
    nuisance: object
    ranker: object


def learn(train, validation, ranker):
    k = train.affinity.shape[1]
    fixed = fixed_item(train)
    anchor = np.full(k, 0.1 / k)
    anchor[fixed] += 0.9
    pooled, grouped, counts, folds = forward_scores(train)
    nuisance = fit(cells(train, True), 100, True)
    validation_dr = dr_action_scores(
        validation, click_prob(nuisance, validation.affinity)
    )
    groups = history_group(validation.affinity)
    totals = np.array([validation_dr[groups == g].sum(axis=0) for g in range(3)])
    context_table, context_log = select_table(grouped, anchor, totals, len(validation))
    pooled_table, pooled_log = select_table(
        pooled[None, :], anchor, totals.sum(axis=0, keepdims=True), len(validation)
    )
    same_temperature = gibbs(pooled, anchor, context_log["selected_temperature"])
    policy = Learned(
        anchor,
        fixed,
        context_table,
        pooled_table[0],
        same_temperature,
        nuisance,
        ranker,
    )
    record = {
        "fixed_item": fixed,
        "anchor": anchor.tolist(),
        "group_fit_rows": counts.tolist(),
        "folds": folds,
        "contextual": context_log,
        "pooled": pooled_log,
        "context_scores": grouped.tolist(),
        "pooled_scores": pooled.tolist(),
        "pooled_at_context_temperature": same_temperature.tolist(),
        "nuisance_coefficients": nuisance.coefficients.tolist(),
    }
    return policy, record
