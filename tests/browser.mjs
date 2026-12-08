import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

(async function verifyBrowser() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "../dashboard");
  const data = JSON.parse(
    await readFile(join(root, "data/results.json"), "utf8"),
  );
  const types = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".css": "text/css",
    ".json": "application/json",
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
        "Chronology and click models",
        "Weighting, intervals and overlap",
        "Dataset, position and item availability",
      ]) {
        await page.getByText(summary, { exact: true }).click();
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
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})();
