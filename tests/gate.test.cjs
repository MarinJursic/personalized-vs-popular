const assert = require("node:assert/strict");
const test = require("node:test");
const { interval, plan, readout } = require("../dashboard/gate-core.js");
const { campaigns } = require("../dashboard/data/replications.json");

const planning = {
  baseline: 0.01,
  candidate: 0.03,
  target: 0.1,
  budget: 1_000_000,
};
const result = {
  total: 1_000_000,
  control: 50_000,
  treatment: 50_000,
  controlClicks: 1_000,
  treatmentClicks: 4_000,
  target: 1,
  perArm: 50_000,
  completed: true,
};

test("the Bernoulli interval respects exact boundary expressions", () => {
  const epsilon = 1e-12;
  const [zero, zeroUpper] = interval(0, 11);
  const [allLower, all] = interval(1, 11);
  assert.equal(zero, 0);
  assert.equal(all, 1);
  assert.ok(Math.abs(zeroUpper - (1 - (0.05 / 6) ** (1 / 11))) < epsilon);
  assert.ok(Math.abs(allLower - (0.05 / 6) ** (1 / 11)) < epsilon);
  assert.ok(interval(0.5, 1000)[0] > interval(0.5, 100)[0]);
});

test("historic male reach prevents a wasteful trial, while more reach changes the plan", () => {
  const at = (id) =>
    campaigns[id].comparisons.global.impressions / campaigns[id].splits.test.n;
  const men = plan({ ...planning, reach: at("men") });
  assert.equal(men.status, "expected");
  assert.equal(men.available, 568);
  assert.equal(
    plan({ ...planning, reach: at("men"), target: 1.5 }).status,
    "ceiling",
  );
  assert.equal(
    plan({ ...planning, reach: at("men"), candidate: 0.15 }).status,
    "budget",
  );
  const women = plan({ ...planning, reach: at("women") });
  assert.equal(women.status, "test");
  assert.ok(women.lower > planning.target);
  assert.equal(
    plan({ ...planning, reach: at("women"), budget: women.required - 1 })
      .status,
    "budget",
  );
  assert.equal(
    plan({ ...planning, reach: at("women"), budget: women.required }).status,
    "test",
  );
});

test("readout advances above the target and blocks incomplete or imbalanced experiments", () => {
  const pass = readout(result);
  assert.equal(pass.status, "switch");
  assert.equal(pass.estimate, 6);
  assert.ok(pass.bounds[0] > 1 && pass.bounds[0] < 6 && pass.bounds[1] > 6);
  assert.equal(readout({ ...result, completed: false }).status, "incomplete");
  assert.equal(readout({ ...result, perArm: 51_000 }).status, "incomplete");
  assert.equal(readout({ ...result, treatment: 33_000 }).status, "allocation");
  assert.equal(readout({ ...result, treatmentClicks: 1_000 }).status, "keep");
  assert.equal(readout({ ...result, target: 6 }).status, "unresolved");
  assert.throws(() => readout({ ...result, total: 99_999 }));
});

test("all-zero outcomes have nonzero uncertainty and the estimated gain can be negative", () => {
  const zero = readout({
    ...result,
    total: 100,
    control: 6,
    treatment: 6,
    controlClicks: 0,
    treatmentClicks: 0,
    perArm: 6,
  });
  assert.equal(zero.status, "unresolved");
  assert.equal(zero.estimate, 0);
  assert.ok(zero.bounds[0] < 0 && zero.bounds[1] > 0);
  const negative = readout({
    ...result,
    controlClicks: 4_000,
    treatmentClicks: 1_000,
  });
  assert.equal(negative.estimate, -6);
  assert.ok(negative.bounds[1] < 0);
});

test("shadow picks are counted without identifiers and partial rows are rejected", () => {
  const { shadowSummary } = require("../dashboard/gate-core.js");
  assert.deepEqual(
    shadowSummary("current_item,proposed_item\r\n23,23\r\n23,27\r\n"),
    { total: 2, changed: 1, reach: 0.5 },
  );
  assert.throws(() => shadowSummary("current_item,proposed_item\n23,"));
  assert.throws(() =>
    shadowSummary("shopper,current_item,proposed_item\n1,23,23"),
  );
});
