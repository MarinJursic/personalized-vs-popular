"""Reproduce the published aggregate JSON from the verified full release."""
import argparse
import hashlib
import json
import os
import tempfile
from collections import Counter

import numpy as np

from .data import DAY, ROOT, read, split
from .estimators import block_bootstrap, interval, values, weights
from .models import fixed_item, select_model
from .followup import diagnostics, history_rates

KEYS = ["uniform", "global", "browsing", "ablated"]
NAMES = ["Uniform random", "Global fixed item", "Browsing model", "Model without browsing"]
OUTPUT = ROOT / "dashboard/data/results.json"


def disagreement(test, first, second):
    changed = first != second
    return {
        "impressions": int(changed.sum()),
        "first_matches": int(np.sum(changed & (test.action == first))),
        "second_matches": int(np.sum(changed & (test.action == second))),
        "first_clicks": int(test.click[changed & (test.action == first)].sum()),
        "second_clicks": int(test.click[changed & (test.action == second)].sum()),
    }


def signal_groups(test, model, global_id):
    rec = model.choose(test.affinity)
    zero = int(model.choose(np.zeros((1, test.affinity.shape[1])))[0])
    positive = (test.affinity > 0).sum(axis=1)
    groups = []
    for key, label, mask in [("none", "No prior item clicks", positive == 0),
                             ("one", "One item with prior clicks", positive == 1),
                             ("many", "Two or more items with prior clicks", positive >= 2)]:
        choices = Counter(rec[mask].tolist())
        preferred = []
        for item, n in sorted(choices.items(), key=lambda pair: (-pair[1], pair[0])):
            sub = mask & (rec == item)
            matched = sub & (test.action == item)
            preferred.append({"item": item, "n": n, "matches": int(matched.sum()),
                              "matched_clicks": int(test.click[matched].sum())})
        groups.append({"key": key, "label": label, "n": int(mask.sum()),
                       "changed_from_zero": int(np.sum(mask & (rec != zero))),
                       "changed_from_global": int(np.sum(mask & (rec != global_id))),
                       "choices": preferred})
    return {"zero_history_item": zero, "changed_from_zero": int(np.sum(rec != zero)), "groups": groups}


def evaluate(source_key="full", include_replay=False):
    data, source = read(source_key)
    size = source["catalog_size"]
    train, val, test = split(data)
    segments = {}
    for key, batch in zip(("train", "validation", "test"), (train, val, test)):
        n = np.bincount(batch.action, minlength=size)
        if (n == 0).any():
            raise ValueError(f"{key} lacks support for an eligible item")
        segments[key] = {"n": len(batch), "min_item_impressions": int(n.min()),
                         "max_item_impressions": int(n.max())}
    global_id = fixed_item(train)
    trained, tuning = select_model(train, val, True)
    simple, tuning_simple = select_model(train, val, False)
    fixed = np.full(len(test), global_id)
    browsing, ablated = trained.choose(test.affinity), simple.choose(test.affinity)
    targets = [np.full(len(test), 1/size), test.action == fixed, test.action == browsing, test.action == ablated]
    w = np.column_stack([weights(pi, test.propensity) for pi in targets])
    estimates = [values(col, test.click) for col in w.T]
    if not np.isclose(estimates[0]["ips"], 1000*test.click.mean()) or not np.allclose(w[:, 0], 1):
        raise ValueError("Uniform-policy sanity check failed")
    sensitivity, policies, contrasts = [], {}, {}
    for hours in (4, 2, 8):
        blocks = (test.second - 4*DAY) // (hours*3600)
        draws = block_bootstrap(w, test.click, blocks, 72//hours)
        sensitivity.append({"hours": hours, "blocks": 72//hours,
                            "ips_ci": interval(draws["ips"][:, 2] - draws["ips"][:, 1])})
        if hours == 4:
            for i, key in enumerate(KEYS):
                policy = {**estimates[i], "name": NAMES[i]}
                for metric in ("ips", "snips"):
                    policy[metric+"_ci"] = interval(draws[metric][:, i])
                    policy[metric+"_delta"] = estimates[i][metric] - estimates[1][metric]
                    policy[metric+"_delta_ci"] = interval(draws[metric][:, i] - draws[metric][:, 1])
                policies[key] = policy
            for other, i in [("global", 1), ("ablated", 3)]:
                contrast = disagreement(test, browsing, fixed if other == "global" else ablated)
                for metric in ("ips", "snips"):
                    contrast[metric] = estimates[2][metric] - estimates[i][metric]
                    contrast[metric+"_ci"] = interval(draws[metric][:, 2] - draws[metric][:, i])
                contrasts[other] = contrast
    block_rows = []
    for hour in range(0, 72, 4):
        mask = (test.second-4*DAY)//14400 == hour//4
        blocktest = test.select(mask)
        block_rows.append({"day": 28 + hour//24, "hour": hour%24, "n": len(blocktest),
                           **disagreement(blocktest, browsing[mask], fixed[mask])})
    primary = contrasts["global"]
    low, high = primary["ips_ci"]
    sparse = min(primary["first_clicks"], primary["second_clicks"]) < 20
    inconsistent = np.sign(primary["ips"]) != np.sign(primary["snips"])
    robust = all((row["ips_ci"][0] > 0 if low > 0 else row["ips_ci"][1] < 0)
                 for row in sensitivity)
    if low > 0 and robust and not (sparse or inconsistent):
        decision = "Test browsing signals online"
    elif high < 0 and robust and not (sparse or inconsistent):
        decision = "The fixed item performed better"
    else:
        decision = "Keep the fixed item for now"
    interval_settings = {"kind": "paired nonoverlapping time-block percentile bootstrap",
                         "confidence": 0.95, "hours": 4, "replicates": 10000, "seed": 20261208}
    followup = diagnostics(test, browsing, fixed, trained, simple,
                           (test.second - 4*DAY) // 14400, interval_settings)
    followup["history_rates_under_logger"] = {
        name: history_rates(batch) for name, batch in [("train", train), ("validation", val), ("test", test)]
    }
    report = {"schema_version": 1, "product": "Driver and Effect Explorer",
            "metric_unit": "estimated clicks per 1,000 left-position impressions",
            "source": {**source, "credit": "ZOZO Research, Open Bandit Dataset v1.0",
                       "license": "https://creativecommons.org/licenses/by/4.0/",
                       "release": "https://research.zozo.com/data.html",
                       "dataset": "https://huggingface.co/datasets/zozonext/open-bandit",
                       "paper": "https://arxiv.org/abs/2008.07146",
                       "authors": ["Yuta Saito", "Shunsuke Aihara", "Megumi Matsutani", "Yusuke Narita"],
                       "modifications": "Filtered left position, trained policies, aggregated estimates and counts"},
            "split_dates_utc_inclusive": {"train": ["2019-11-24", "2019-11-26"],
                                          "validation": ["2019-11-27", "2019-11-27"],
                                          "test": ["2019-11-28", "2019-11-30"]},
            "interval_method": interval_settings, "followup": followup,
            "observed_context_absolute_bound": 1000*primary["impressions"]/len(test), "splits": segments,
            "test_clicks": int(test.click.sum()), "global_item": global_id,
            "ablated_item": int(ablated[0]), "decision": decision,
            "sparse_disagreement": sparse, "estimator_sign_disagreement": bool(inconsistent),
            "policies": policies, "comparisons": contrasts, "block_sensitivity": sensitivity,
            "blocks": block_rows, "signal": signal_groups(test, trained, global_id),
            "models": {"browsing": tuning, "ablated": tuning_simple}}

    if include_replay:
        no_history = ~np.any(test.affinity > 0, axis=1)
        rounded = type(trained)(np.array(canonical(tuning["coefficients"])), True)
        replay = rounded.choose(test.affinity)
        if not np.array_equal(replay, browsing):
            raise ValueError("Released precision changes at least one ranking")
        report["replay"] = {
            "choice_digest_le_i64": hashlib.sha256(browsing.astype("<i8").tobytes()).hexdigest(),
            "zero_history_rows": int(no_history.sum()),
            "disagreements_on_zero_history": int(np.sum(no_history & (browsing != fixed))),
            "disagreements_with_history": int(np.sum(~no_history & (browsing != fixed))),
        }
    return report


def canonical(value):
    if isinstance(value, dict):
        return {key: canonical(val) for key, val in value.items()}
    if isinstance(value, list):
        return [canonical(val) for val in value]
    if isinstance(value, float):
        return round(value, 8)
    return value


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Compare recomputation with committed JSON")
    args = parser.parse_args()
    result = canonical(evaluate())
    payload = json.dumps(result, indent=2, allow_nan=False) + "\n"
    if args.check:
        if OUTPUT.read_text() != payload:
            raise SystemExit("Full recomputation differs from the versioned export")
        print("Full recomputation matches the versioned export.")
    else:
        with tempfile.NamedTemporaryFile(mode="w", dir=OUTPUT.parent, delete=False) as f:
            f.write(payload)
        os.replace(f.name, OUTPUT)
    print(result["splits"], result["comparisons"]["global"])


if __name__ == "__main__":
    main()
