"""Reproduce the historical planning examples and independent synthetic A/B checks."""

import json
import subprocess
from pathlib import Path

import numpy as np


ROOT = Path(__file__).resolve().parents[1]
NODE = """
const fs = require('node:fs');
const gate = require('./dashboard/gate-core.js');
const { mode, inputs } = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(inputs.map(gate[mode])));
"""


def evaluate(mode, inputs):
    return json.loads(subprocess.check_output(
        ["node", "-e", NODE], input=json.dumps({"mode": mode, "inputs": inputs}),
        text=True, cwd=ROOT,
    ))


def historical():
    path = ROOT / "dashboard/data/replications.json"
    cases = json.loads(path.read_text())["campaigns"]
    inputs = []
    for row in cases.values():
        inputs.append({"reach": row["comparisons"]["global"]["impressions"] / row["splits"]["test"]["n"],
                       "baseline": 0.01, "candidate": 0.03, "target": 0.1, "budget": 1_000_000})
    for label, inputs, result in zip(cases, inputs, evaluate("plan", inputs)):
        print(label, round(inputs["reach"] * 100, 4), result)


def simulate():
    rng = np.random.default_rng(20261209)
    reach, baseline, target = 0.03, 0.01, 0.1
    [plan] = evaluate("plan", [dict(reach=reach, baseline=baseline, target=target,
                                    candidate=0.03, budget=1_000_000)])
    n, per_arm = plan["required"], plan["perArm"]
    runs = 5000
    for candidate in [0.01, baseline + target / (1000 * reach), 0.03]:
        # Five mutually exclusive outcomes per shopper. The arm is assigned
        # only when frozen policies disagree.
        counts = rng.multinomial(n, [1-reach, reach/2*baseline, reach/2*(1-baseline),
                                     reach/2*candidate, reach/2*(1-candidate)], size=runs)
        inputs = [dict(total=n, control=int(cx + cn), treatment=int(tx + tn),
                       controlClicks=int(cx), treatmentClicks=int(tx), target=target,
                       perArm=per_arm, completed=True) for _, cx, cn, tx, tn in counts]
        results = evaluate("readout", inputs)
        truth = 1000 * reach * (candidate - baseline)
        switched = sum(r["status"] == "switch" for r in results)
        covered = sum(r["bounds"][0] <= truth <= r["bounds"][1] for r in results)
        print(f"synthetic: truth {truth:.3f}, N {n:,}, switched {switched}/{runs}, interval covered {covered}/{runs}")


if __name__ == "__main__":
    historical()
    simulate()
