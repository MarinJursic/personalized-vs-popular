"use strict";
(async function startReport() {
  const byId = (id) => document.getElementById(id);
  const put = (id, value) => {
    byId(id).textContent = value;
  };
  const n = (value) => value.toLocaleString("en-US");
  const dec = (value, places = 2) => value.toFixed(places).replace("-", "−");
  const signed = (value, places = 2) =>
    (value > 0 ? "+" : "") + dec(value, places);
  const range = (pair, places = 2) =>
    pair.map((value) => dec(value, places)).join(" to ");
  const pct = (part, total) => ((100 * part) / total).toFixed(2) + "%";
  async function loadResults(name) {
    const embedded = byId("embedded-" + name);
    if (embedded) return JSON.parse(embedded.textContent);
    const response = await fetch("data/" + name + ".json");
    if (!response.ok) throw new Error("Result export unavailable");
    return response.json();
  }
  try {
    const [d, rep, study] = await Promise.all(["results", "replications", "policy-study"].map(loadResults));
    if (d.schema_version !== 1) throw new Error("Unexpected result format");
    const policies = d.policies;
    const testN = d.splits.test.n;
    const c = d.comparisons.global;
    const blockN = d.blocks.length;
    const policyKeys = ["uniform", "global", "browsing"];
    let mode = "rate";
    let selected = "browsing";
    put("decision-title", d.decision + ".");
    put(
      "decision-copy",
      `Should past clicks decide which item appears first? In this men’s campaign, the browsing model changed the fixed pick on just ${n(c.impressions)} of ${n(testN)} test impressions.`,
    );
    put("primary-value", signed(c.ips));
    const degenerate = c.ips_ci[0] === c.ips_ci[1];
    put(
      "primary-note",
      `Paired 95% IPS interval ${range(c.ips_ci)}. ` +
        (degenerate
          ? `Neither policy recorded a matched click where their choices differed. The interval cannot establish equal performance.`
          : `The interval resamples four-hour blocks of the held-out log.`),
    );
    put("test-n", n(testN));
    put("catalog", n(d.source.catalog_size));

    function renderChart(focusKey) {
      const estimator = byId("estimator").value;
      const key = estimator + (mode === "difference" ? "_delta" : "");
      const places = mode === "difference" && estimator === "snips" ? 3 : 2;
      const ends = policyKeys.flatMap((id) => policies[id][key + "_ci"]);
      const extreme = Math.max(1, ...ends.map(Math.abs));
      const tick = Math.ceil(extreme / (mode === "rate" ? 4 : 2));
      const min = mode === "rate" ? 0 : -2 * tick;
      const max = min + 4 * tick;
      const position = (value) => (100 * (value - min)) / (max - min);
      const pos = (value) => position(value).toFixed(3) + "%";
      const names = {
        uniform: "Uniform random",
        global: `Global fixed · item ${d.global_item}`,
        browsing: "Browsing model",
      };
      byId("chart").innerHTML =
        policyKeys
          .map((id) => {
            const p = policies[id];
            const [low, high] = p[key + "_ci"];
            return `<button type="button" class="chart-row" data-policy="${id}" aria-pressed="${id === selected}" aria-label="Inspect ${names[id]}, estimate ${dec(p[key], places)}, interval ${range([low, high], places)}">
            <span class="row-label"><strong>${names[id]}</strong><small><b>${dec(p[key], places)}</b> [${dec(low, places)}, ${dec(high, places)}]</small></span>
            <span class="track" aria-hidden="true"><i class="zero-line" style="left:${pos(0)}"></i><i class="whisker" style="left:${pos(low)};width:${(position(high) - position(low)).toFixed(3)}%"></i><i class="dot" style="left:${pos(p[key])}"></i></span>
          </button>`;
          })
          .join("") +
        `<div class="axis" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => `<span>${min + i * tick}</span>`).join("")}</div>`;
      document
        .querySelectorAll("[data-mode]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.mode === mode)),
        );
      const p = policies[selected];
      const supportLabel =
        selected === "uniform" ? "Supported rows" : "Matches";
      byId("policy-detail").innerHTML =
        `<h3>${names[selected]} · logged support</h3>
        <div class="policy-metrics"><span>${supportLabel} <b>${n(p.matches)}</b></span><span>Clicks <b>${n(p.matched_clicks)}</b></span><span>ESS <b>${n(Math.round(p.ess))}</b></span></div>
        <p class="support-note">${p.matched_clicks < 20 ? "Fewer than 20 matched clicks. The rate estimate is imprecise." : "Every logged item has positive probability under uniform recommendation."}</p>`;
      if (focusKey)
        byId("chart")
          .querySelector(`[data-policy="${focusKey}"]`)
          .focus({ preventScroll: true });
    }
    byId("chart").addEventListener("click", (event) => {
      const row = event.target.closest("[data-policy]");
      if (row) {
        selected = row.dataset.policy;
        renderChart(selected);
      }
    });
    document.querySelectorAll("[data-mode]").forEach((b) =>
      b.addEventListener("click", () => {
        mode = b.dataset.mode;
        renderChart();
      }),
    );
    byId("estimator").addEventListener("change", () => renderChart());
    renderChart();

    const oddsRatio = Math.exp(
      Math.log(2) * d.models.browsing.coefficients[d.source.catalog_size + 1],
    );
    put(
      "association-copy",
      `Within the same active-history context, doubling one plus a candidate’s affinity multiplies its modeled click odds by ${dec(oddsRatio)}. This describes the fitted ranking.`,
    );
    const historyRates = d.followup.history_rates_under_logger.test;
    put(
      "observed-rates",
      `Under random recommendations, impressions with prior item clicks recorded ${dec(historyRates.prior_clicks.clicks_per_1000)} clicks per 1,000. Those without recorded ${dec(historyRates.no_prior_clicks.clicks_per_1000)}. Shoppers arrived with different histories, so the group rates describe an association. The policy comparison above estimates the effect of changing the item.`,
    );
    function renderGroup() {
      const group = d.signal.groups.find(
        (g) => g.key === byId("history-group").value,
      );
      put("change-n", n(group.changed_from_zero));
      put(
        "change-caption",
        `of ${n(group.n)} impressions in this group (${pct(group.changed_from_zero, group.n)}).`,
      );
      put(
        "ablation-copy",
        `With all affinity scores set to zero, the fitted model picks item ${d.signal.zero_history_item}. The separately trained item-only model picks item ${d.ablated_item}.`,
      );
      put(
        "choices-info",
        "A match means the randomized log displayed the model’s pick.",
      );
      byId("choices-table").innerHTML =
        `<table><thead><tr><th scope="col">Item</th><th scope="col">Chosen</th><th scope="col">Matches</th><th scope="col">Clicks on matches</th></tr></thead><tbody>${group.choices.map((g) => `<tr><td class="item-cell">Item ${g.item}<div class="bar" aria-hidden="true"><i style="width:${pct(g.n, group.n)}"></i></div></td><td>${n(g.n)}</td><td>${n(g.matches)}</td><td>${n(g.matched_clicks)}</td></tr>`).join("")}</tbody></table>`;
    }
    byId("history-group").addEventListener("change", renderGroup);
    renderGroup();
    put(
      "support-copy",
      `Only ${n(c.first_matches)} logged displays matched the browsing choice and ${n(c.second_matches)} matched the fixed choice when the policies disagreed. This is too little support to resolve a click advantage.`,
    );
    byId("support-stats").innerHTML = [
      [c.impressions, "Different choices"],
      [c.first_clicks, "Browsing matched clicks"],
      [c.second_clicks, "Fixed matched clicks"],
    ]
      .map(
        ([value, label]) =>
          `<div><strong>${n(value)}</strong><span>${label}</span></div>`,
      )
      .join("");
    put(
      "sensitivity-copy",
      `Self-normalizing the weights gives ${signed(c.snips, 3)} clicks per 1,000 versus the fixed item (95% interval ${range(c.snips_ci, 3)}). Both policies matched ${policies.global.matched_clicks} clicks overall. Their total weights differ because their match counts differ.`,
    );
    const checks = d.followup.doubly_robust;
    const drLabel = (fit) =>
      `${signed(fit.difference, 3)} (95% interval ${range(fit.paired_ci, 3)})`;
    put(
      "dr-result",
      `Using the frozen browsing model to predict clicks gives ${drLabel(checks.browsing_reward_model)} extra clicks per 1,000. Using the item-only model gives ${drLabel(checks.item_only_reward_model)}. Both intervals include zero.`,
    );
    const informative = c.first_matches + c.second_matches;
    put(
      "dr-support",
      `Only ${informative} of the ${c.impressions} disagreements displayed either candidate. The remaining ${c.impressions - informative} displayed a third item. Predictions let the estimator use these contexts, but their missing click outcomes remain unknown.`,
    );
    const bound = d.observed_context_absolute_bound;
    put(
      "bound-copy",
      `With binary clicks and identical choices on all other test contexts, even the most extreme difference on these ${c.impressions} impressions changes the overall rate by at most ${dec(bound)} clicks per 1,000 in either direction. This is a logical bound for this observed mix.`,
    );
    d.blocks.forEach((b, i) =>
      byId("time-block").add(
        new Option(
          `Nov ${b.day} · ${String(b.hour).padStart(2, "0")}:00–${String(b.hour + 4).padStart(2, "0")}:00`,
          i,
        ),
      ),
    );
    function renderBlock() {
      const b = d.blocks[Number(byId("time-block").value)];
      put(
        "block-result",
        `${n(b.n)} impressions · ${b.impressions} different choices. On disagreements, the log matched browsing ${b.first_matches} times (${b.first_clicks} clicks) and fixed ${b.second_matches} times (${b.second_clicks} clicks).`,
      );
    }
    byId("time-block").addEventListener("change", renderBlock);
    renderBlock();
    put(
      "split-copy",
      `Training used Nov 24–26 (${n(d.splits.train.n)} first-position impressions), validation used Nov 27 (${n(d.splits.validation.n)}), and testing used Nov 28–30 (${n(testN)}). Dates are UTC in 2019. Training click rates selected global item ${d.global_item}.`,
    );
    put(
      "model-copy",
      `The browsing model fits item offsets, a shared coefficient for the candidate’s log-transformed affinity, and item offsets for having any past clicks. Validation log loss selected an L2 penalty of ${d.models.browsing.penalty}. These learned associations describe how the model ranks items. The model was frozen before test scoring.`,
    );
    put(
      "ablation-result",
      `Removing browsing features and fitting again gave ${dec(policies.ablated.ips)} estimated clicks per 1,000 (95% interval ${range(policies.ablated.ips_ci)}). The paired browsing-minus-ablation difference was ${signed(d.comparisons.ablated.ips)} (${range(d.comparisons.ablated.ips_ci)}).`,
    );
    put(
      "overlap-copy",
      `Uniform gives every logged row weight 1. Its estimate reproduces the observed ${n(d.test_clicks)} clicks in ${n(testN)} impressions. A deterministic policy gives weight ${d.source.catalog_size} to matches and zero elsewhere. The fixed item matched ${pct(policies.global.matches, testN)} of rows, compared with ${pct(1, d.source.catalog_size)} under exact balance. All item counts in test range from ${n(d.splits.test.min_item_impressions)} to ${n(d.splits.test.max_item_impressions)}. The primary calculation uses the recorded propensities.`,
    );
    put(
      "blocks-copy",
      `The 95% intervals resample ${blockN} four-hour UTC blocks 10,000 times, drawing the same blocks for every policy. Only three test days are available. Longer dependence and retraining uncertainty are outside these intervals. The paired IPS intervals using two- and eight-hour blocks were ${range(d.block_sensitivity.find((b) => b.hours === 2).ips_ci)} and ${range(d.block_sensitivity.find((b) => b.hours === 8).ips_ci)}.`,
    );
    put(
      "source-copy",
      `ZOZO Research’s full Uniform Random men’s campaign has ${n(d.source.rows)} position impressions, including ${n(d.source.position_counts[0])} at the left. The published click indicator is binary, and propensity_score is the item’s display probability at that position. Each row recorded 1/${d.source.catalog_size}.`,
    );
    function renderCampaign() {
      const row = rep.campaigns[byId("campaign").value];
      const contrast = row.comparisons.global;
      put("rep-reach", pct(contrast.impressions, row.splits.test.n));
      for (const [prefix, count] of [["rep-policy", contrast.impressions], ["rep-history", row.changed_from_zero]]) {
        byId(prefix+"-bar").value = count / row.splits.test.n;
        put(prefix+"-label", pct(count, row.splits.test.n));
      }
      put("rep-count", `${n(contrast.impressions)} of ${n(row.splits.test.n)} test impressions`);
      put("rep-value", `${signed(contrast.ips)} estimated extra clicks per 1,000`);
      put("rep-interval", `Paired 95% block interval ${range(contrast.ips_ci)}. Self-normalized estimate ${signed(contrast.snips)}.`);
      put("rep-default", `With all histories set to zero, the model chose item ${row.zero_history_item}. The fixed rule chose item ${row.global_item}. Restoring recorded histories changed ${n(row.changed_from_zero)} model picks.`);
      put("rep-outcomes", `On disagreements, the log recorded ${n(contrast.first_clicks)} clicks on the model’s pick and ${n(contrast.second_clicks)} on the fixed pick. ${n(row.replay.disagreements_on_zero_history)} disagreements occurred on impressions with all-zero history scores.`);
    }
    byId("campaign").addEventListener("change", renderCampaign);
    renderCampaign();

    const reach = c.impressions / testN;
    function plan() {
      const input = byId("gain-target");
      const target = input.valueAsNumber;
      const required = target / (1000 * reach);
      let message = "Enter a nonnegative number of extra clicks per 1,000.";
      if (Number.isFinite(target) && target >= 0) {
        message = required > 1
          ? `This exceeds the binary-click ceiling of ${dec(1000*reach)} per 1,000 at the observed reach.`
          : `This would require an absolute increase of ${dec(100*required)} percentage points in click probability on changed picks.`;
      }
      put("plan-output", message);
    }
    byId("gain-target").addEventListener("input", plan);
    plan();
    put("plan-volume", `One million comparable impressions would yield about ${n(Math.round(1e6*reach))} changed picks, or ${n(Math.round(5e5*reach))} displays per arm under equal allocation. These are planning assumptions.`);
    put("compatible", `For the recorded men’s impressions, filling in every unseen binary outcome gives a possible realized effect from ${range(rep.campaigns.men.compatible_gain_per_1000,3)} clicks per 1,000. This range describes missing outcomes on the fixed contexts. The empirical bootstrap interval only resamples observed outcomes.`);
    const scenario = rep.calibration.scenarios.find(s => s.model_only_successes === 3);
    put("calibration", `In a controlled example, suppose three of 73 changed picks could produce a click only for the model, and one only for the fixed item. Independent uniform assignment among 34 items misses all four clicks in ${dec(100*scenario.probability_zero_observed,1)}% of possible runs. In those runs the resampling interval collapses to zero despite two genuinely additional clicks. This example uses constructed rewards.`);
    const ref = rep.online_reference, ips = ref.estimates.ips;
    put("reference-result", `The separate Thompson-sampling log estimated ${dec(ips.rate)} clicks per 1,000 for the uniform policy. ZOZO observed ${dec(ref.on_policy.observed_rate)} when it actually showed uniform recommendations. Estimated gap ${signed(ips.gap)} (paired time-block interval ${range(ips.gap_ci)}).`);
    put("reference-support", `The source had ${n(ref.source.n)} comparable displays, with an effective sample size of ${n(Math.round(ref.source.ess))} after weighting. This checks the uniform target on the same merchant and dates. The personalized policy was evaluated offline.`);
    function renderLearning() {
      const key = byId("policy-log").value;
      const cohort = key === "separate" ? study.separate_women : study.campaigns[key];
      const result = cohort.evaluation;
      const primary = result.contextual_minus.pooled.dr;
      const matched = result.contextual_minus.same_temperature.dr;
      put("learning-gain", `History-aware minus pooled: ${signed(primary.difference, 3)} estimated clicks per 1,000. Paired 95% block interval ${range(primary.ci, 3)}.`);
      put("learning-support", `${n(result.n)} held-out displays. Weighting gives the history-aware policy an effective sample size of ${n(Math.round(result.policies.contextual.ess))}. This measures historical click value.`);
      put("learning-temperature", `In a follow-up check, holding regularization equal gives a difference of ${signed(matched.difference, 3)} per 1,000. This comparison isolates the fitted history groups at the selected temperature.`);
    }
    byId("policy-log").addEventListener("change", renderLearning);
    renderLearning();
    byId("report").hidden = false;
    byId("load-status").hidden = true;
  } catch (error) {
    put(
      "load-status",
      "The measured results could not be loaded. Serve the dashboard over HTTP and reload.",
    );
    console.error(error);
  }
})();
