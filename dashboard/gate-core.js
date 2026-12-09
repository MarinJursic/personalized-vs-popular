"use strict";

const TrialGate = (() => {
  const confidenceTail = 0.05 / 6;
  const planningTail = (0.2 - 0.01) / 5; // Reserve 1% for the allocation check.
  const maxTraffic = 1_000_000_000;
  const probability = (x) => Number.isFinite(x) && x >= 0 && x <= 1;
  const count = (x) => Number.isSafeInteger(x) && x >= 0 && x <= maxTraffic;

  function divergence(a, b) {
    if (a === b) return 0;
    if (b === 0 || b === 1) return Infinity;
    return (
      (a === 0 ? 0 : a * Math.log(a / b)) +
      (a === 1 ? 0 : (1 - a) * (Math.log1p(-a) - Math.log1p(-b)))
    );
  }

  // Invert either the confidence bound for a true rate or the sampling
  // tail for an observed rate. Keep the outside bracket when rounding.
  function endpoint(rate, n, tail, upper, sample = false) {
    let lo = upper ? rate : 0;
    let hi = upper ? 1 : rate;
    const cutoff = Math.log(1 / tail) / n;
    for (let i = 0; i < 48; i++) {
      const mid = (lo + hi) / 2;
      const outside =
        (sample ? divergence(mid, rate) : divergence(rate, mid)) > cutoff;
      if (outside === upper) hi = mid;
      else lo = mid;
    }
    return upper ? hi : lo;
  }

  const interval = (rate, n) => [
    endpoint(rate, n, confidenceTail, false),
    endpoint(rate, n, confidenceTail, true),
  ];

  function projectedBound(n, reach, baseline, candidate) {
    const nArm = Math.floor(
      n * endpoint(reach / 2, n, planningTail, false, true),
    );
    if (nArm < 1) return { lower: 0, perArm: 0 };
    const seenReach = endpoint(reach, n, planningTail, false, true);
    const seenControl = endpoint(baseline, nArm, planningTail, true, true);
    const seenCandidate = endpoint(candidate, nArm, planningTail, false, true);
    const effect =
      interval(seenCandidate, nArm)[0] - interval(seenControl, nArm)[1];
    return {
      lower: 1000 * interval(seenReach, n)[0] * Math.max(0, effect),
      perArm: nArm,
    };
  }

  function plan({ reach, baseline, candidate, target, budget }) {
    if (
      ![reach, baseline, candidate].every(probability) ||
      !Number.isFinite(target) ||
      target <= 0 ||
      !count(budget) ||
      budget < 1
    )
      throw Error("Enter valid rates, a positive gain, and a traffic budget.");
    const ceiling = 1000 * reach * (1 - baseline);
    const expected = 1000 * reach * (candidate - baseline);
    const base = {
      ceiling,
      expected,
      available: Math.floor((budget * reach) / 2),
    };
    if (target >= ceiling) return { ...base, status: "ceiling" };
    if (target >= expected) return { ...base, status: "expected" };
    if (projectedBound(maxTraffic, reach, baseline, candidate).lower <= target)
      return { ...base, status: "too-large" };
    let lo = 1;
    let hi = maxTraffic;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (projectedBound(mid, reach, baseline, candidate).lower > target)
        hi = mid;
      else lo = mid + 1;
    }
    return {
      ...base,
      status: lo > budget ? "budget" : "test",
      required: lo,
      ...projectedBound(lo, reach, baseline, candidate),
    };
  }

  function readout({
    total,
    control,
    treatment,
    controlClicks,
    treatmentClicks,
    target,
    perArm,
    completed,
  }) {
    if (
      ![
        total,
        control,
        treatment,
        controlClicks,
        treatmentClicks,
        perArm,
      ].every(count) ||
      !total ||
      !control ||
      !treatment ||
      !perArm ||
      controlClicks > control ||
      treatmentClicks > treatment ||
      control + treatment > total ||
      !Number.isFinite(target) ||
      target <= 0 ||
      typeof completed !== "boolean"
    )
      throw Error(
        "Enter valid shopper and click counts, plus the predeclared gain and minimum per arm.",
      );
    const triggered = control + treatment;
    const rate = triggered / total;
    const [reachLo, reachHi] = interval(rate, total);
    const [controlLo, controlHi] = interval(controlClicks / control, control);
    const [treatmentLo, treatmentHi] = interval(
      treatmentClicks / treatment,
      treatment,
    );
    const lower = treatmentLo - controlHi;
    const upper = treatmentHi - controlLo;
    const bounds = [
      1000 * lower * (lower < 0 ? reachHi : reachLo),
      1000 * upper * (upper < 0 ? reachLo : reachHi),
    ];
    const estimate =
      1000 * rate * (treatmentClicks / treatment - controlClicks / control);
    const allocationFlag =
      triggered * divergence(treatment / triggered, 0.5) > Math.log(200);
    const status = allocationFlag
      ? "allocation"
      : !completed || Math.min(control, treatment) < perArm
        ? "incomplete"
        : bounds[0] > target
          ? "switch"
          : bounds[1] < target
            ? "keep"
            : "unresolved";
    return { status, estimate, bounds, triggered };
  }

  function shadowSummary(csv) {
    const rows = csv.trim().split(/\r?\n/);
    if (rows[0] !== "current_item,proposed_item" || rows.length < 2)
      throw Error(
        "Use a CSV with current_item,proposed_item and at least one pair.",
      );
    let changed = 0;
    for (let i = 1; i < rows.length; i++) {
      const pair = rows[i].split(",").map((value) => value.trim());
      if (
        pair.length !== 2 ||
        !pair.every((value) => /^[A-Za-z0-9._:-]{1,100}$/.test(value))
      )
        throw Error(`Invalid item pair on line ${i + 1}.`);
      changed += Number(pair[0] !== pair[1]);
    }
    const total = rows.length - 1;
    return { total, changed, reach: changed / total };
  }

  return { interval, plan, readout, shadowSummary };
})();

if (typeof module !== "undefined") module.exports = TrialGate;
