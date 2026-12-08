"""Binomial logistic regression on identical training feature cells."""
from dataclasses import dataclass

import numpy as np


def fixed_item(train):
    size = train.affinity.shape[1]
    n = np.bincount(train.action, minlength=size)
    if (n == 0).any():
        raise ValueError("Training lacks an eligible item")
    return int(np.argmax(np.bincount(train.action, weights=train.click, minlength=size) / n))


def cells(data, browsing):
    own = data.affinity[np.arange(len(data)), data.action] if browsing else np.zeros(len(data))
    active = np.any(data.affinity > 0, axis=1) if browsing else np.zeros(len(data))
    keys, group = np.unique(np.column_stack([data.action, own, active]), axis=0, return_inverse=True)
    a, own, active = keys.T
    one_hot = np.eye(data.affinity.shape[1])[a.astype(int)]
    parts = [np.ones((len(a), 1)), one_hot]
    if browsing:
        parts += [np.log1p(own)[:, None], active[:, None] * one_hot]
    return np.column_stack(parts), np.bincount(group), np.bincount(group, weights=data.click)


@dataclass
class ClickModel:
    coefficients: np.ndarray
    browsing: bool

    def scores(self, affinity):
        size = affinity.shape[1]
        b = self.coefficients
        score = np.broadcast_to(b[0] + b[1:size+1], affinity.shape)
        if self.browsing:
            active = np.any(affinity > 0, axis=1, keepdims=True)
            score = score + b[size+1] * np.log1p(affinity) + active * b[size+2:]
        return score

    def choose(self, affinity):
        return np.argmax(self.scores(affinity), axis=1)


def fit(training_cells, penalty, browsing):
    x, n, y = training_cells
    ridge = np.full(x.shape[1], float(penalty))
    ridge[0] = 0
    b = np.zeros(x.shape[1])
    b[0] = np.log(y.sum() / (n.sum() - y.sum()))

    def objective(beta):
        z = x @ beta
        return float(n @ np.logaddexp(0, z) - y @ z + (ridge * beta) @ beta / 2)

    for _ in range(100):
        p = np.exp(-np.logaddexp(0, -(x @ b)))
        grad = x.T @ (n*p - y) + ridge*b
        if np.max(np.abs(grad)) < 1e-7:
            return ClickModel(b, browsing)
        hessian = x.T @ ((n*p*(1-p))[:, None] * x) + np.diag(ridge)
        step = np.linalg.solve(hessian, grad)
        scale = 1.0
        while objective(b - scale*step) > objective(b) + 1e-11:
            scale /= 2
            if scale < 1e-12:
                raise RuntimeError("Logistic regression line search stalled")
        b -= scale*step
    raise RuntimeError("Logistic regression failed to converge")


def select_model(train, validation, browsing):
    training_cells = cells(train, browsing)
    x, n, y = cells(validation, browsing)
    candidates = []
    for penalty in (1, 10, 100):
        model = fit(training_cells, penalty, browsing)
        z = x @ model.coefficients
        loss = float((n @ np.logaddexp(0, z) - y @ z) / n.sum())
        candidates.append((loss, -penalty, model))
    best = min(candidates, key=lambda result: result[:2])
    return best[2], {"penalty": -best[1], "validation_log_loss": [
        {"penalty": -penalty, "loss": round(loss, 10)} for loss, penalty, _ in candidates],
        "coefficients": best[2].coefficients.round(10).tolist()}
