"""Recount the policy decisions from verified CSVs and released coefficients, using stdlib."""
import csv
import hashlib
import json
import math
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]
REPORT = json.loads((ROOT / "dashboard/data/replications.json").read_text())


def audit_campaign(key, result):
    k = result["source"]["catalog_size"]
    folder = ROOT / ".data" / ("full" if key == "men" else key)
    coef = result["models"]["browsing"]["coefficients"]
    base = [coef[0]+x for x in coef[1:k+1]]
    default = max(range(k), key=base.__getitem__)
    train_n, train_y = [0]*k, [0]*k
    fixed = result["global_item"]
    n = changed = only_a = only_b = matches_a = matches_b = observed = 0
    digest = hashlib.sha256()
    with (folder / f"{key}.csv").open() as stream:
        rows = csv.reader(stream)
        header = next(rows)
        ts, pos, act, y = [header.index(c) for c in ("timestamp", "position", "item_id", "click")]
        features = [header.index(f"user-item_affinity_{a}") for a in range(k)]
        for row in rows:
            if row[pos] != "1":
                continue
            date = row[ts][:10]
            a, click = int(row[act]), int(row[y])
            if "2019-11-24" <= date <= "2019-11-26":
                train_n[a] += 1
                train_y[a] += click
            if not "2019-11-28" <= date <= "2019-11-30":
                continue
            history = [float(row[i]) for i in features]
            choice = default
            if any(history):
                scores = [base[j]+coef[k+1]*math.log1p(h)+coef[k+2+j] for j,h in enumerate(history)]
                choice = max(range(k), key=scores.__getitem__)
            digest.update(struct.pack("<q", choice))
            n += 1
            observed += click
            if choice != fixed:
                changed += 1
                matches_a += a == choice
                matches_b += a == fixed
                only_a += click*(a == choice)
                only_b += click*(a == fixed)
    if fixed != max(range(k), key=lambda j: train_y[j]/train_n[j]):
        raise AssertionError(f"{key}: training-only comparator")
    contrast = result["comparisons"]["global"]
    expected = [n, changed, matches_a, matches_b, only_a, only_b, observed, digest.hexdigest()]
    actual = [result["splits"]["test"]["n"], contrast["impressions"], contrast["first_matches"],
              contrast["second_matches"], contrast["first_clicks"], contrast["second_clicks"],
              result["test_clicks"], result["replay"]["choice_digest_le_i64"]]
    if expected != actual:
        raise AssertionError(f"{key}: decision or reward mismatch")
    print(f"{key}: independently verified {n:,} choices and {changed:,} disagreements.")


if __name__ == "__main__":
    for key, result in REPORT["campaigns"].items():
        audit_campaign(key, result)
