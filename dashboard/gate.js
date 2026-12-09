"use strict";

const el = (id) => document.getElementById(id);
const value = (id) => el(id).valueAsNumber;
const whole = (n) => n.toLocaleString("en-US");
const decimal = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 3 });
function fillReach(reach) {
  el("reach").dataset.measured = reach;
  el("reach").value = +(100 * reach).toPrecision(5);
}
const names = { men: "Men’s", women: "Women’s", all: "General" };

const outcome = {
  ceiling: [
    "Keep the current item.",
    "Even perfect click-through on the changed recommendations would fall short of the target.",
  ],
  expected: [
    "Keep the current item.",
    "The gain under these click-rate assumptions falls short of your target.",
  ],
  "too-large": [
    "Keep the current item.",
    "The proposed gain clears the target on paper, but even a billion eligible shoppers would leave too much uncertainty in this plan.",
  ],
  budget: [
    "Keep the current item.",
    "A test of this change would need more shoppers than you have available.",
  ],
  test: [
    "Plan a 50/50 test.",
    "The test fits the traffic budget under these assumptions.",
  ],
  allocation: [
    "Check the test setup.",
    "The groups are too far from a 50/50 split. Investigate assignment before using this result.",
  ],
  incomplete: [
    "Wait for a complete test.",
    "Both groups must meet the predeclared minimum, and the planned test and guardrail checks must be complete.",
  ],
  switch: [
    "Switch to the personalized item.",
    "The lower end of the interval is above the gain you required.",
  ],
  keep: [
    "Keep the current item.",
    "Even the upper end of the interval is below the gain you required.",
  ],
  unresolved: [
    "Keep the current item for now.",
    "The interval still includes the gain you required.",
  ],
};

function show(context, verdict, reason, numbers = [], next = "") {
  el("context").textContent = context;
  el("verdict").textContent = verdict;
  el("reason").textContent = reason;
  el("next").textContent = next;
  el("numbers").replaceChildren(
    ...numbers.map(([label, amount]) => {
      const row = document.createElement("div");
      for (const [tag, text] of [
        ["dt", label],
        ["dd", amount],
      ]) {
        const field = document.createElement(tag);
        field.textContent = text;
        row.append(field);
      }
      return row;
    }),
  );
}

function calculatePlan(event) {
  event?.preventDefault();
  try {
    const p = TrialGate.plan({
      reach: Number(el("reach").dataset.measured ?? value("reach") / 100),
      baseline: value("baseline") / 100,
      candidate: value("candidate") / 100,
      target: value("plan-target"),
      budget: value("budget"),
    });
    const numbers = [
      ["Expected gain per 1,000", decimal(p.expected)],
      ["Your target per 1,000", decimal(value("plan-target"))],
      ["Expected shoppers per group at budget", whole(p.available)],
    ];
    if (p.status === "ceiling")
      numbers.push([
        "Best possible gain at the assumed current rate",
        decimal(p.ceiling),
      ]);
    if (p.required)
      numbers.push([
        "Minimum eligible shoppers to plan for",
        whole(p.required),
      ]);
    if (p.status === "test")
      numbers.push(["Planned minimum per group", whole(p.perArm)]);
    const next =
      el("preset").value === "custom" && p.status === "test"
        ? "Run both rules in shadow first. Freeze the target and test window. Randomize only when both items are eligible and the two rules disagree."
        : el("preset").value === "custom"
          ? "Review the input assumptions using your store’s own eligibility and browsing data."
          : "For a new store, measure disagreement on the first eligible display per shopper before relying on this plan.";
    show("Traffic plan", ...outcome[p.status], numbers, next);
  } catch (error) {
    show("Traffic plan", "Check the inputs.", error.message);
  }
}

function calculateReadout(event) {
  event?.preventDefault();
  try {
    const r = TrialGate.readout({
      total: value("total"),
      control: value("control"),
      treatment: value("treatment"),
      controlClicks: value("control-clicks"),
      treatmentClicks: value("treatment-clicks"),
      target: value("read-target"),
      perArm: value("per-arm"),
      completed: el("completed").checked,
    });
    const id = r.status;
    const numbers =
      id === "allocation"
        ? []
        : [
            ["Estimated extra clicks per 1,000", decimal(r.estimate)],
            ["95% interval per 1,000", r.bounds.map(decimal).join(" to ")],
            ["Shoppers where the rules differed", whole(r.triggered)],
          ];
    show(
      el("example-note").hidden ? "Test result" : "Illustrative test result",
      ...outcome[id],
      numbers,
      id === "switch"
        ? "Apply the change within the tested shopper and inventory rules."
        : "",
    );
  } catch (error) {
    show("Test result", "Check the inputs.", error.message);
  }
}

async function start() {
  const embedded = el("gate-data");
  const source = embedded
    ? JSON.parse(embedded.textContent)
    : await (async () => {
        const response = await fetch("data/replications.json");
        if (!response.ok) throw Error();
        const { campaigns } = await response.json();
        return Object.fromEntries(
          Object.entries(campaigns).map(([id, row]) => [
            id,
            [row.comparisons.global.impressions, row.splits.test.n],
          ]),
        );
      })();
  if (embedded)
    el("explorer-link").href =
      "https://github.com/MarinJursic/personalized-vs-popular#readme";

  function preset() {
    const id = el("preset").value;
    el("reach").readOnly = id !== "custom";
    el("import-pairs").hidden = id !== "custom";
    el("pair-file").value = "";
    delete el("reach").dataset.measured;
    if (id === "custom") {
      el("reach").value = "";
      el("source").textContent =
        "Run both rules without changing what shoppers see. Divide the number of different picks by all eligible first displays.";
      show(
        "Traffic plan",
        "Enter your store’s traffic.",
        "Use the share of first displays where the current and proposed rules choose different items.",
      );
      el("reach").focus();
      return;
    }
    const [changed, total] = source[id];
    fillReach(changed / total);
    el("source").textContent =
      `${names[id]} storefront. ${whole(changed)} of ${whole(total)} held-out displays had different picks. The click rates and traffic budget below are planning assumptions.`;
    calculatePlan();
  }
  for (const [mode, run] of [
    ["plan", calculatePlan],
    ["read", calculateReadout],
  ]) {
    el(mode).addEventListener("submit", (event) => {
      run(event);
      if (matchMedia("(max-width:760px)").matches)
        el("context").scrollIntoView({ block: "start" });
    });
  }
  el("reach").addEventListener("input", () => {
    delete el("reach").dataset.measured;
  });
  el("preset").addEventListener("change", preset);
  el("pair-file").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 20_000_000)
        throw Error(
          "Use a CSV smaller than 20 MB or enter the measured share directly.",
        );
      const row = TrialGate.shadowSummary(await file.text());
      if (el("preset").value !== "custom" || event.target.files[0] !== file)
        return;
      fillReach(row.reach);
      el("source").textContent =
        `${whole(row.changed)} of ${whole(row.total)} imported pairs choose different items.`;
      calculatePlan();
    } catch (error) {
      if (el("preset").value !== "custom" || event.target.files[0] !== file)
        return;
      el("reach").value = "";
      delete el("reach").dataset.measured;
      show("Traffic plan", "Check the CSV.", error.message);
    }
  });
  el("sample").addEventListener("click", () => {
    for (const [id, v] of [
      ["total", 1_000_000],
      ["control", 50_000],
      ["treatment", 50_000],
      ["control-clicks", 1_000],
      ["treatment-clicks", 4_000],
      ["read-target", 1],
      ["per-arm", 50_000],
    ])
      el(id).value = v;
    el("example-note").hidden = false;
    el("completed").checked = false;
    calculateReadout();
  });
  el("read").addEventListener("input", (event) => {
    if (event.target !== el("completed") && !el("example-note").hidden)
      el("example-note").textContent =
        "Edited example. Verify that every value comes from your completed test before relying on the result.";
  });
  for (const mode of ["plan", "read"]) {
    el("mode-" + mode).addEventListener("click", () => {
      for (const id of ["plan", "read"]) {
        el(id).hidden = id !== mode;
        el("mode-" + id).setAttribute("aria-pressed", String(id === mode));
      }
      if (mode === "read" && !el("read").checkValidity())
        show(
          "Test result",
          "Enter your A/B results.",
          "Use a completed 50/50 test where only shoppers who would see a different item were randomized.",
        );
      else if (mode === "read") calculateReadout();
      else if (el("plan").checkValidity()) calculatePlan();
      else
        show(
          "Traffic plan",
          "Enter your store’s traffic.",
          "Fill in the traffic and click-rate assumptions to check the plan.",
        );
    });
  }
  preset();
}

start().catch(() =>
  show(
    "Traffic plan",
    "Couldn’t load the examples.",
    "Reopen the original file or reload the page.",
  ),
);
