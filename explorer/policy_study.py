"""Evaluate fixed policy tables on randomized traffic and one separately logged cohort."""

import argparse
import csv
import json
import math
import os
import tempfile
from datetime import datetime

import numpy as np

from .data import DAY, EPOCH, REVISION, ROOT, SOURCES, Slice, acquire, read, split
from .estimators import block_multiplicities, interval
from .evaluate import canonical
from .learning import click_prob, history_group, learn
from .models import ClickModel
from .score_calibration import calibration

OUTPUT = ROOT / "dashboard/data/policy-study.json"
KEYS = (
    "contextual",
    "pooled",
    "global",
    "logistic",
    "uniform",
    "anchor",
    "same_temperature",
)
BATCH = 8192


def separate_log(info):
    folder = acquire("bts-women")
    with (folder / "item_context.csv").open() as f:
        ids = sorted(int(r["item_id"]) for r in csv.DictReader(f))
    if ids != list(range(46)):
        raise ValueError("Separate logger catalog differs")
    positions, pending = [0] * 3, []

    def pack(rows):
        t, a, r, p, hist = zip(*rows)
        batch = Slice(*(np.asarray(x) for x in (t, a, r, p, hist)))
        if not np.isfinite(batch.affinity).all() or (batch.affinity < 0).any():
            raise ValueError("Invalid history")
        return batch

    with (folder / "women.csv").open() as stream:
        reader = csv.reader(stream)
        header = next(reader)
        ts, pos, act, y, prop = [
            header.index(c)
            for c in ("timestamp", "position", "item_id", "click", "propensity_score")
        ]
        columns = [header.index(f"user-item_affinity_{a}") for a in ids]
        for row in reader:
            position = int(row[pos])
            if not 1 <= position <= 3:
                raise ValueError("Invalid position")
            positions[position - 1] += 1
            if position != 1 or not "2019-11-28" <= row[ts][:10] <= "2019-11-30":
                continue
            stamp = datetime.fromisoformat(row[ts])
            t = int((stamp - EPOCH).total_seconds())
            a, r, p = int(row[act]), int(row[y]), float(row[prop])
            if (
                stamp.utcoffset() != EPOCH.utcoffset()
                or not 4 * DAY <= t < 7 * DAY
                or a not in ids
                or r not in (0, 1)
                or not 0 < p <= 1
            ):
                raise ValueError("Invalid evaluation observation")
            pending.append((t, a, r, p, [float(row[j]) for j in columns]))
            if len(pending) == BATCH:
                yield pack(pending)
                pending = []
        if pending:
            yield pack(pending)
    info.update(
        {
            "directory": "bts/women",
            "revision": REVISION,
            "files_sha256": SOURCES["bts-women"][1],
            "position_counts": positions,
            "rows": sum(positions),
            "catalog_size": len(ids),
            "position": 1,
        }
    )


def aggregate(batches, learned):
    k = len(learned.anchor)
    counts, group_n, action_n = (
        np.zeros(18),
        np.zeros(3, dtype=int),
        np.zeros(k, dtype=int),
    )
    # per block and policy: weight, weighted click, squared weight, DR contribution
    stats = np.zeros((18, len(KEYS), 4))
    maxima = np.zeros(len(KEYS))
    for batch in batches:
        block = (batch.second - 4 * DAY) // 14400
        if not np.all((block >= 0) & (block < 18)):
            raise ValueError("Outside held-out window")
        counts += np.bincount(block, minlength=18)
        group = history_group(batch.affinity)
        group_n += np.bincount(group, minlength=3)
        action_n += np.bincount(batch.action, minlength=k)
        q = click_prob(learned.nuisance, batch.affinity)
        row = np.arange(len(batch))
        resid = batch.click - q[row, batch.action]
        rec = learned.ranker.choose(batch.affinity)
        ctx = learned.contextual[group]
        # Probability of the logged action and model expectation under each target.
        components = (
            (ctx[row, batch.action], np.sum(ctx * q, axis=1)),
            (learned.pooled[batch.action], q @ learned.pooled),
            (batch.action == learned.fixed, q[:, learned.fixed]),
            (batch.action == rec, q[row, rec]),
            (np.full(len(batch), 1 / k), q.mean(axis=1)),
            (learned.anchor[batch.action], q @ learned.anchor),
            (learned.same_temperature[batch.action], q @ learned.same_temperature),
        )
        for i, (probability, direct) in enumerate(components):
            w = probability / batch.propensity
            maxima[i] = max(maxima[i], w.max())
            for j, values in enumerate((w, w * batch.click, w * w, direct + w * resid)):
                stats[:, i, j] += np.bincount(block, weights=values, minlength=18)
    if min(counts) == 0:
        raise ValueError("Missing test block")

    def rates(frequency):
        total = np.einsum("db,bpm->dpm", frequency, stats)
        population = (frequency @ counts)[:, None]
        if (total[:, :, 0] <= 0).any():
            raise ValueError("Undefined SNIPS denominator")
        return {
            "ips": 1000 * total[:, :, 1] / population,
            "snips": 1000 * total[:, :, 1] / total[:, :, 0],
            "dr": 1000 * total[:, :, 3] / population,
        }

    point = rates(np.ones((1, 18)))
    draws = rates(block_multiplicities(18, 10000, 20261208))
    summary, contrasts = {}, {}
    total = stats.sum(axis=0)
    for i, name in enumerate(KEYS):
        summary[name] = {m: float(v[0, i]) for m, v in point.items()}
        summary[name].update(
            {
                "ess": float(total[i, 0] ** 2 / total[i, 2]),
                "max_weight": float(maxima[i]),
                "mean_weight": float(total[i, 0] / counts.sum()),
            }
        )
    for base in ("pooled", "global", "same_temperature"):
        j = KEYS.index(base)
        contrasts[base] = {
            m: {
                "difference": float(v[0, 0] - v[0, j]),
                "ci": interval(draws[m][:, 0] - draws[m][:, j]),
            }
            for m, v in point.items()
        }
    policy = learned.contextual
    logs = np.log(np.maximum(policy, np.finfo(float).tiny) / learned.anchor)
    kl = (policy * logs).sum(axis=1)
    return {
        "n": int(counts.sum()),
        "group_rows": group_n.tolist(),
        "observed_items": int(np.count_nonzero(action_n)),
        "per_item_counts": action_n.tolist(),
        "policies": summary,
        "contextual_minus": contrasts,
        "kl_to_anchor_by_group": kl.tolist(),
        "mean_kl_to_anchor": float(kl @ group_n / group_n.sum()),
        "tv_to_pooled_by_group": (
            0.5 * np.abs(policy - learned.pooled).sum(axis=1)
        ).tolist(),
    }


def run():
    old = json.loads((ROOT / "dashboard/data/replications.json").read_text())
    out = {
        "schema_version": 1,
        "product": "Driver and Effect Explorer",
        "contrast": "history-stratified minus independently selected pooled policy",
        "metric_unit": "estimated clicks per 1,000 left-position impressions",
        "temperature_unit": "clicks per impression; null is the anchor limit",
        "groups": [
            "zero positive affinities",
            "one positive affinity",
            "two or more positive affinities",
        ],
        "train_dates_utc": ["2019-11-24", "2019-11-26"],
        "validation_date_utc": "2019-11-27",
        "test_dates_utc": ["2019-11-28", "2019-11-30"],
        "uncertainty": {
            "block_hours": 4,
            "paired_draws": 10000,
            "seed": 20261208,
            "interval": "95% percentile",
        },
        "additional_diagnostic": "same_temperature uses the contextual temperature for the pooled rule, specified after the primary secondary-study results",
        "credit": "ZOZO Research, Open Bandit Dataset v1.0; filtered by position and dates",
        "license": "https://creativecommons.org/licenses/by/4.0/",
        "campaigns": {},
        "constructed_calibration": calibration(),
    }
    for key in ("men", "women", "all"):
        data, source = read("full" if key == "men" else key)
        train, val, test = split(data)
        ranker = ClickModel(
            np.array(old["campaigns"][key]["models"]["browsing"]["coefficients"]), True
        )
        policy, training = learn(train, val, ranker)
        batches = (test.select(slice(i, i + BATCH)) for i in range(0, len(test), BATCH))
        result = aggregate(batches, policy)
        out["campaigns"][key] = {
            "training": training,
            "evaluation": result,
            "source": source,
        }
        if key == "women":
            info = {}
            out["separate_women"] = {
                "evaluation": aggregate(separate_log(info), policy),
                "source": info,
            }
        print(key, result["contextual_minus"]["pooled"]["dr"], flush=True)
    published = canonical(out)

    # Decimal-place rounding would erase small, positive action probabilities.
    def probabilities(vector):
        return [float(format(x, ".11g")) for x in vector]

    for key, study in out["campaigns"].items():
        raw = study["training"]
        table = published["campaigns"][key]["training"]
        for name in ("contextual", "pooled"):
            table[name]["table"] = [probabilities(row) for row in raw[name]["table"]]
        for name in ("anchor", "pooled_at_context_temperature"):
            table[name] = probabilities(raw[name])
    return published


def verify_result(expected, actual, path=()):
    """Require exact metadata and counts, with scale-aware floating-point checks."""
    label = ".".join(map(str, path))
    if type(expected) is not type(actual):
        raise ValueError(f"{label}: different types")
    if isinstance(expected, dict):
        if expected.keys() != actual.keys():
            raise ValueError(f"{label}: different fields")
        return sum(verify_result(v, actual[k], (*path, k)) for k, v in expected.items())
    if isinstance(expected, list):
        if len(expected) != len(actual):
            raise ValueError(f"{label}: different lengths")
        return sum(
            verify_result(v, actual[i], (*path, i)) for i, v in enumerate(expected)
        )
    if isinstance(expected, float):
        is_probability = (
            any(
                key in path
                for key in ("table", "anchor", "pooled_at_context_temperature")
            )
            and "training" in path
        )
        rel, absolute = (2e-10, 0.0) if is_probability else (1e-12, 1.01e-8)
        if not math.isclose(expected, actual, rel_tol=rel, abs_tol=absolute):
            raise ValueError(f"{label}: published {expected}, recomputed {actual}")
        if expected != actual:
            print(f"Numeric rounding at {label}: {expected} -> {actual}", flush=True)
            return 1
        return 0
    if expected != actual:
        raise ValueError(f"{label}: published {expected!r}, recomputed {actual!r}")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = run()
    if args.check:
        rounded = verify_result(json.loads(OUTPUT.read_text()), result)
        print(
            f"Policy-learning results match ({rounded} floating-point rounding differences)."
        )
    else:
        with tempfile.NamedTemporaryFile(
            mode="w", dir=OUTPUT.parent, delete=False
        ) as f:
            f.write(json.dumps(result, indent=2, allow_nan=False) + "\n")
        os.replace(f.name, OUTPUT)
