import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

(async function verifyBrowser() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../dashboard");
  const data = JSON.parse(
    await readFile(join(root, "data/results.json"), "utf8"),
  );
  const extra = JSON.parse(await readFile(join(root,"data/replications.json"),"utf8"));
  const learning = JSON.parse(await readFile(join(root,"data/policy-study.json"),"utf8"));
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".webp": "image/webp",
  };
  const server = createServer(async (req, res) => {
    const resource = new URL(req.url, "http://127.0.0.1").pathname;
    const path = resolve(
      root,
      "." + (resource === "/" ? "/index.html" : resource),
    );
    try {
      if (!path.startsWith(root + sep)) throw new Error("Outside dashboard");
      const content = await readFile(path);
      res.setHeader(
        "Content-Type",
        types[extname(path)] || "application/octet-stream",
      );
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  let browser;
  const number = (x) => x.toLocaleString("en-US");
  const dec = (x, places) => x.toFixed(places).replace("-", "−");
  async function checkRanking(page) {
    await page.getByRole("img", {name:/Personalized recommendation, item 27/}).waitFor();
    assert.equal(await page.locator(".scene-label").first().isVisible(), false);
    assert.equal(await page.locator("#popular").textContent(), String(data.global_item));
    const k = data.source.catalog_size;
    const b = data.models.browsing.coefficients;
    for (const [id,score] of [["none",0],["2",2],["6",1],["27",1]]) {
      const button = page.locator('[data-item="' + id + '"]');
      await button.click();
      const scores = Array.from({length:k}, (_,a) => b[0] + b[1+a]
        + (score ? b[k+2+a] : 0) + b[k+1] * Math.log1p(a === Number(id) ? score : 0));
      const expected = scores.indexOf(Math.max(...scores));
      assert.equal(await page.locator("#winner").textContent(), String(expected).padStart(2,"0"));
      assert.equal(await button.getAttribute("aria-pressed"), "true");
      assert.equal(await page.locator("#tailored-object .object-picture").getAttribute("data-product"),
                   String(expected));
      assert.equal(await page.locator("#popular-frame .object-picture").getAttribute("data-product"),
                   String(data.global_item));
    }
    await page.locator('[data-item="27"]').press("ArrowRight");
    assert.equal(await page.locator('[data-item="2"]').getAttribute("aria-pressed"), "true");
    await page.locator('[data-item="27"]').click();
    await page.getByRole("button", {name:"Show labels"}).click();
    assert.equal(await page.locator(".scene-label").last().isVisible(), true);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".scene-label").last().isVisible(), false);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(await page.locator(".object > .object-picture").evaluateAll(async pictures =>
      Promise.all(pictures.map(async picture => {
        const image = new Image();
        image.src = getComputedStyle(picture).backgroundImage.slice(5, -2);
        await image.decode();
        return image.naturalWidth > 100 && image.naturalHeight > 100;
      }))), [true, true]);
    await page.getByRole("button",{name:"Study results"}).click();
    await page.getByText("Inspect all 34 ranks", {exact:true}).click();
    const before = await page.locator("#ranks").screenshot();
    await page.getByRole("button",{name:"Unfold chart"}).click();
    assert.equal(await page.locator("#unfold").getAttribute("aria-pressed"), "true");
    assert.ok(!(await page.locator("#ranks").screenshot()).equals(before), "Unfolding changes the actual drawing");
    await page.getByRole("button",{name:"Fold chart"}).click();
    await page.getByText("Inspect all 34 ranks", {exact:true}).click();
    assert.ok((await page.locator("#decision-copy").innerText()).includes("64,214"));
    const support = data.comparisons.global;
    assert.equal(await page.locator("#support-grid i").count(), support.impressions);
    assert.equal(await page.locator("#support-grid .model").count(), support.first_matches);
    assert.equal(await page.locator("#support-grid .fixed").count(), support.second_matches);
    assert.equal(await page.locator("#support-grid .other").count(),
      support.impressions - support.first_matches - support.second_matches);
    for (const [i,key] of ["uniform","global","browsing"].entries()) {
      const row = await page.locator("#rates tr").nth(i).innerText();
      assert.ok(row.includes(data.policies[key].ips.toFixed(2)));
      assert.ok(row.includes(data.policies[key].ips_ci.map(x=>x.toFixed(2)).join("–")));
    }
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("dialog").isVisible(), false);
    await page.getByRole("button",{name:"Study results"}).click();
    await page.getByRole("link",{name:/Explore all estimates/}).click();
  }
  try {
    browser = await chromium.launch(
      process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : { channel: "chrome" },
    );
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [320, 640],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height },
        reducedMotion: "reduce",
      });
      const errors = [],
        resources = new Set();
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("request", (r) => resources.add(r.url()));
      await page.goto(url);
      await checkRanking(page);
      await page.locator("#report").waitFor();
      assert.equal(
        await page.locator("#decision-title").textContent(),
        data.decision + ".",
      );
      assert.equal(
        await page.locator("#test-n").textContent(),
        number(data.splits.test.n),
      );
      assert.equal(
        await page.locator("#primary-value").textContent(),
        dec(data.comparisons.global.ips, 2),
      );
      assert.ok(
        await page
          .locator("#primary-note")
          .innerText()
          .then((s) => s.includes("cannot establish equal performance")),
      );
      for (const estimator of ["ips", "snips"]) {
        await page.locator("#estimator").selectOption(estimator);
        for (const mode of ["rate", "difference"]) {
          await page.locator(`[data-mode="${mode}"]`).click();
          const key = estimator + (mode === "difference" ? "_delta" : "");
          const digits = estimator === "snips" && mode === "difference" ? 3 : 2;
          for (const id of ["uniform", "global", "browsing"]) {
            const row = page.locator(`[data-policy="${id}"]`);
            const policy = data.policies[id];
            const [low, high] = policy[key + "_ci"];
            const values = `${dec(policy[key], digits)} [${dec(low, digits)}, ${dec(high, digits)}]`;
            assert.equal(await row.locator("small").innerText(), values);
            await row.click();
            assert.equal(await row.getAttribute("aria-pressed"), "true");
            assert.deepEqual(
              await page.locator(".policy-metrics b").allTextContents(),
              [policy.matches, policy.matched_clicks, policy.ess].map(number),
            );
          }
        }
      }
      await page
        .getByRole("link", { name: "Inspect the changed choices" })
        .click();
      assert.equal(new URL(page.url()).hash, "#signals");
      for (const g of data.signal.groups) {
        await page.locator("#history-group").selectOption(g.key);
        assert.equal(
          await page.locator("#change-n").innerText(),
          number(g.changed_from_zero),
        );
        const rows = page.locator("#choices-table tbody tr");
        assert.equal(await rows.count(), g.choices.length);
        for (let i = 0; i < g.choices.length; i++) {
          const choice = g.choices[i];
          assert.deepEqual(await rows.nth(i).locator("td").allTextContents(), [
            `Item ${choice.item}`,
            number(choice.n),
            number(choice.matches),
            number(choice.matched_clicks),
          ]);
        }
      }
      await page.getByRole("link", { name: "Method", exact: true }).click();
      for (const i of [0, data.blocks.length - 1]) {
        await page.locator("#time-block").selectOption(String(i));
        const block = data.blocks[i];
        assert.ok(
          (await page.locator("#block-result").innerText()).includes(
            `${number(block.n)} impressions · ${block.impressions} different choices`,
          ),
        );
      }
      for (const summary of [
        "Follow-up check using click predictions",
        "Chronology and click models",
        "Weighting, intervals and overlap",
        "Dataset, position and item availability",
      ]) {
        await page.getByText(summary, { exact: true }).click();
      }
      const drCopy = await page.locator("#dr-result").innerText();
      for (const fit of Object.values(data.followup.doubly_robust)) {
        assert.ok(drCopy.includes(dec(fit.difference, 3)));
        assert.ok(
          drCopy.includes(fit.paired_ci.map((x) => dec(x, 3)).join(" to ")),
        );
      }
      const historyCopy = await page.locator("#observed-rates").innerText();
      for (const group of Object.values(
        data.followup.history_rates_under_logger.test,
      )) {
        assert.ok(historyCopy.includes(dec(group.clicks_per_1000, 2)));
      }
      assert.ok(
        (await page.locator("#source-copy").innerText()).includes(
          number(data.source.rows),
        ),
      );
      assert.ok(
        (await page.locator("#split-copy").innerText()).includes(
          number(data.splits.train.n),
        ),
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        `Overflow at ${width}`,
      );
      for (const [key, row] of Object.entries(extra.campaigns)) {
        await page.locator("#campaign").selectOption(key);
        assert.equal(await page.locator("#rep-reach").innerText(), (100*row.comparisons.global.impressions/row.splits.test.n).toFixed(2)+"%");
        assert.equal(await page.locator("#rep-history-bar").evaluate(el=>el.value), row.changed_from_zero/row.splits.test.n);
        assert.ok((await page.locator("#rep-default").innerText()).includes(number(row.changed_from_zero)+" model picks"));
        assert.ok((await page.locator("#rep-outcomes").innerText()).includes(number(row.replay.disagreements_on_zero_history)+" disagreements"));
      }
      await page.getByText("What gain would justify a trial?", {exact:true}).click();
      for (const [value, expected] of [["0.1","8.80 percentage points"],["2","exceeds the binary-click ceiling"],["","Enter a nonnegative"],["-1","Enter a nonnegative"],["0","0.00 percentage points"]]) {
        await page.locator("#gain-target").fill(value);
        assert.ok((await page.locator("#plan-output").innerText()).includes(expected));
      }
      await page.getByText("Check against a policy ZOZO actually ran", {exact:true}).click();
      assert.ok((await page.locator("#reference-result").innerText()).includes(dec(extra.online_reference.estimates.ips.rate,2)));
      await page.getByText("How sparse feedback can hide a difference", {exact:true}).click();
      assert.ok((await page.locator("#calibration").innerText()).includes("88.7%"));
      const repDownload = page.waitForEvent("download");
      await page.getByRole("link",{name:/Download replication results/}).click();
      assert.deepEqual(JSON.parse(await readFile(await (await repDownload).path(),"utf8")),extra);
      await page.getByText("Can a policy learn directly from logged clicks?", {exact:true}).click();
      for (const [key, row] of Object.entries({separate:learning.separate_women, ...learning.campaigns})) {
        await page.locator("#policy-log").selectOption(key);
        assert.ok((await page.locator("#learning-gain").innerText()).includes(dec(row.evaluation.contextual_minus.pooled.dr.difference,3)));
        assert.ok((await page.locator("#learning-support").innerText()).includes(number(row.evaluation.n)));
      }
      const studyDownload = page.waitForEvent("download");
      await page.getByRole("link",{name:/Download the learned policies/}).click();
      assert.deepEqual(JSON.parse(await readFile(await (await studyDownload).path(),"utf8")),learning);
      const downloadP = page.waitForEvent("download");
      await page.getByRole("link", { name: "Export JSON" }).click();
      const download = await downloadP;
      assert.deepEqual(
        JSON.parse(await readFile(await download.path(), "utf8")),
        data,
      );
      assert.deepEqual(errors, []);
      for (const resource of resources) {
        assert.ok(
          resource.startsWith(url) || resource.startsWith("data:"),
          `Unexpected request ${resource}`,
        );
        assert.ok(!resource.includes(".csv"), "Source logs were requested");
      }
      if (width === 390) {
        await page.route("**/data/results.json", (route) =>
          route.fulfill({ status: 404, body: "" }),
        );
        await page.reload();
        await page.getByText(/results could not be loaded/).waitFor();
        assert.equal(await page.locator("#report").isVisible(), false);
      }
      console.log(
        `Passed ${width}×${height}: estimates, drilldowns, layout and export`,
      );
      await page.close();
    }
    const offline = await browser.newContext({
      offline: true,
      reducedMotion: "reduce",
      viewport: { width: 390, height: 844 },
    });
    const standalone = await offline.newPage();
    const requested = [];
    standalone.on("request", (r) => requested.push(r.url()));
    const file = pathToFileURL(resolve(root, "../docs/explorer.html")).href;
    await standalone.goto(file);
    await checkRanking(standalone);
    await standalone.locator("#report").waitFor();
    assert.equal(
      await standalone.locator("#test-n").innerText(),
      number(data.splits.test.n),
    );
    await standalone.locator("#estimator").selectOption("snips");
    await standalone.locator('[data-mode="difference"]').click();
    assert.equal(
      await standalone.locator('[data-policy="browsing"] b').innerText(),
      dec(data.comparisons.global.snips, 3),
    );
    await standalone.locator("#history-group").selectOption("many");
    assert.equal(
      await standalone.locator("#change-n").innerText(),
      number(
        data.signal.groups.find((group) => group.key === "many")
          .changed_from_zero,
      ),
    );
    await standalone.locator("#campaign").selectOption("women");
    assert.ok((await standalone.locator("#rep-count").innerText()).includes("125,310"));
    const exportReady = standalone.waitForEvent("download");
    await standalone.getByRole("link", { name: "Export JSON" }).click();
    const exported = await exportReady;
    assert.deepEqual(
      JSON.parse(await readFile(await exported.path(), "utf8")),
      data,
    );
    assert.ok(requested.every((u) => u === file || u.startsWith("data:") || u.startsWith("blob:")));
    console.log(
      "Passed offline file: chart, signal drilldown, JSON export and network isolation",
    );
    await offline.close();
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})();
