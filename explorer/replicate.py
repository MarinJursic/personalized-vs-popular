"""Run both pre-specified replications and build a compact campaign comparison."""
import argparse
import json
import os
import tempfile

from .coverage import calibration, compatible_bounds
from .data import ROOT
from .online import reference_check
from .evaluate import OUTPUT as PRIMARY, canonical, evaluate

OUTPUT = ROOT / "dashboard/data/replications.json"


def summary(data):
    contrast = data["comparisons"]["global"]
    n = data["splits"]["test"]["n"]
    return {key: data[key] for key in (
        "replay", "source", "splits", "test_clicks", "global_item", "models", "policies", "comparisons",
        "block_sensitivity", "decision", "interval_method"
    )} | {"changed_from_zero": data["signal"]["changed_from_zero"],
         "zero_history_item": data["signal"]["zero_history_item"],
         "reach": contrast["impressions"]/n, "compatible_gain_per_1000": compatible_bounds(n, contrast),
         "paired_dr": data["followup"]["doubly_robust"],
         "history_rates": data["followup"]["history_rates_under_logger"]["test"]}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    results = {}
    for campaign in ("men", "women", "all"):
        data = evaluate("full" if campaign == "men" else campaign, include_replay=True)
        if campaign == "men":
            original = canonical({k: v for k, v in data.items() if k != "replay"})
            if json.dumps(original, indent=2, allow_nan=False) + "\n" != PRIMARY.read_text():
                raise ValueError("Shared fitting path no longer reproduces the primary analysis")
        results[campaign] = summary(data)
        print(campaign, data["splits"]["test"], data["comparisons"]["global"], flush=True)
    artifact = canonical({"schema_version": 1, "campaigns": results, "calibration": calibration(),
                          "online_reference": reference_check()})
    payload = json.dumps(artifact, indent=2, allow_nan=False) + "\n"
    if args.check:
        if OUTPUT.read_text() != payload:
            raise SystemExit("Recomputed campaign or calibration results differ from the export.")
        print("Full replication and calibration match the versioned export.")
    else:
        with tempfile.NamedTemporaryFile(mode="w", dir=OUTPUT.parent, delete=False) as f:
            f.write(payload)
        os.replace(f.name, OUTPUT)


if __name__ == "__main__":
    main()
