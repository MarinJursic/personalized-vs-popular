"""Reproducible, hardware-dependent measurement of exact rank selection."""
import argparse
import hashlib
import json
import os
import platform
import statistics
import subprocess
import time
from pathlib import Path

import numpy as np

from .data import ROOT, read, split
from .models import ClickModel


def sparse_choices(model, affinities, default):
    active = np.any(affinities > 0, axis=1)
    picks = np.full(len(affinities), default, dtype=np.intp)
    if active.any():
        picks[active] = model.choose(affinities[active])
    return picks


def benchmark(model, histories, batch_size):
    default = int(model.choose(np.zeros((1, histories.shape[1])))[0])
    def run(method):
        picks = np.empty(len(histories), dtype=np.intp)
        start = time.perf_counter_ns()
        for i in range(0, len(histories), batch_size):
            block = histories[i:i+batch_size]
            picks[i:i+batch_size] = (model.choose(block) if method == "dense"
                                      else sparse_choices(model, block, default))
        return picks, (time.perf_counter_ns()-start)/1e6

    truth, _ = run("dense")
    optimized, _ = run("shortcut")
    np.testing.assert_array_equal(truth, optimized)
    times = {"dense": [], "shortcut": []}
    for repeat in range(8):
        for method in (("dense", "shortcut") if repeat % 2 == 0 else ("shortcut", "dense")):
            picks, elapsed = run(method)
            np.testing.assert_array_equal(truth, picks)
            times[method].append(round(elapsed, 6))
    ratios = [a/b for a, b in zip(times["dense"], times["shortcut"])]
    return {"batch_size": batch_size, "elapsed_ms": times, "median_paired_speedup": statistics.median(ratios),
            "impressions": len(truth), "mismatches": 0,
            "choice_digest_le_i64": hashlib.sha256(truth.astype("<i8").tobytes()).hexdigest()}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    evidence = json.loads((ROOT/"dashboard/data/replications.json").read_text())
    cpu = platform.processor() or platform.machine()
    if platform.system() == "Darwin":
        cpu = subprocess.check_output(["sysctl", "-n", "machdep.cpu.brand_string"], text=True).strip()
    report = {"python": platform.python_version(), "numpy": np.__version__, "cpu": cpu,
              "system": platform.platform(), "thread_settings": {k: os.getenv(k) for k in
              ("OPENBLAS_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OMP_NUM_THREADS")}, "campaigns": {}}
    for key in ("men", "women", "all"):
        data, _ = read("full" if key == "men" else key)
        _, _, test = split(data)
        # Match the deployed artifact exactly: both paths use its versioned coefficients.
        model = ClickModel(np.array(evidence["campaigns"][key]["models"]["browsing"]["coefficients"]), True)
        report["campaigns"][key] = [benchmark(model, test.affinity, size) for size in (256, 4096)]
    args.out.write_text(json.dumps(report, indent=2, allow_nan=False)+"\n")


if __name__ == "__main__":
    main()
