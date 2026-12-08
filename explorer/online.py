"""Estimate the deployed random policy from the other logger on the same UTC blocks."""
import csv
from datetime import datetime
import numpy as np

from .data import DAY, EPOCH, K, REVISION, SOURCES, acquire
from .estimators import block_multiplicities, interval


def arm_blocks(source):
    folder = acquire(source)
    with (folder / "item_context.csv").open() as f:
        ids = sorted(int(r["item_id"]) for r in csv.DictReader(f))
    if ids != list(range(K)):
        raise ValueError("Unexpected men's item catalog")
    n, clicks, mass, weighted, squares = np.zeros((5, 18))
    max_w, observed, count = 0., set(), 0
    with (folder / "men.csv").open() as f:
        reader = csv.reader(f)
        header = next(reader)
        ts, pos, item, reward, prob = [header.index(col) for col in
                                      ("timestamp", "position", "item_id", "click", "propensity_score")]
        for row in reader:
            count += 1
            if row[pos] != "1":
                continue
            stamp = datetime.fromisoformat(row[ts])
            if stamp.utcoffset() != EPOCH.utcoffset():
                raise ValueError("Expected UTC")
            t = (stamp-EPOCH).total_seconds()
            if not 4*DAY <= t < 7*DAY:
                continue
            block = int((t-4*DAY)//14400)
            a, r, p = int(row[item]), int(row[reward]), float(row[prob])
            if a not in ids or r not in (0, 1) or not 0 < p <= 1:
                raise ValueError("Invalid reference observation or propensity")
            w = (1/K)/p
            if source == "full" and abs(w-1) > 1e-12:
                raise ValueError("Unexpected uniform target probability")
            n[block] += 1
            clicks[block] += r
            mass[block] += w
            squares[block] += w*w
            weighted[block] += w*r
            max_w = max(max_w, w)
            observed.add(a)
    if count != {"full": 452949, "bts-men": 4077727}[source] or min(n) == 0:
        raise ValueError("Incomplete source or missing four-hour block")
    return n, clicks, mass, weighted, {"rows": count, "n": int(n.sum()), "clicks": int(clicks.sum()),
                                     "observed_items": len(observed), "weight_mass": float(mass.sum()),
                                     "ess": float(mass.sum()**2 / squares.sum()), "max_weight": max_w,
                                     "observed_rate": float(1000*clicks.sum()/n.sum()),
                                     "files_sha256": SOURCES[source][1]}


def reference_check():
    n, _, mass, weighted, source = arm_blocks("bts-men")
    uniform_n, uniform_clicks, _, _, target = arm_blocks("full")
    draws = block_multiplicities(18, 10000, 20261208)
    reference = 1000*(draws @ uniform_clicks)/(draws @ uniform_n)
    estimates = {}
    for key, denominator in [("ips", n), ("snips", mass)]:
        rate = float(1000*weighted.sum()/denominator.sum())
        replicates = 1000*(draws @ weighted)/(draws @ denominator)
        estimates[key] = {"rate": rate, "ci": interval(replicates),
                          "gap": rate-target["observed_rate"], "gap_ci": interval(replicates-reference)}
    return {"target": "uniform random", "source_logger": "Bernoulli Thompson Sampling",
            "source": source, "on_policy": target, "on_policy_ci": interval(reference),
            "estimates": estimates, "revision": REVISION}
