import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const pageUrl = new URL("../docs/trial-gate.html", import.meta.url);
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
try {
  for (const width of [1440, 390, 320]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      offline: true,
    });
    const external = [];
    page.on("request", (r) => {
      if (r.url() !== pageUrl.href) external.push(r.url());
    });
    await page.goto(pageUrl.href);
    const verdict = page.locator("#verdict");
    const display = await page
      .locator(".workbench")
      .evaluate((element) => getComputedStyle(element).display);
    assert.equal(display, "grid", "the offline gate includes its stylesheet");
    const is = async (message) => {
      await verdict.getByText(message, { exact: true }).waitFor();
    };
    await is("Keep the current item.");
    assert.match(await page.locator("#source").innerText(), /73 of 64,214/);
    await page.selectOption("#preset", "women");
    await is("Plan a 50/50 test.");
    await page.selectOption("#preset", "custom");
    await is("Enter your store’s traffic.");
    await page.getByText("Calculate reach from paired picks").click();
    await page.locator("#pair-file").setInputFiles({
      name: "shadow.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("current_item,proposed_item\n23,23\n23,27\n"),
    });
    await page
      .getByText("1 of 2 imported pairs choose different items.")
      .waitFor();
    assert.equal(await page.locator("#reach").inputValue(), "50");
    await page.fill("#reach", "10");
    await page.getByRole("button", { name: "Check the plan" }).click();
    await is("Plan a 50/50 test.");
    await page.getByRole("button", { name: "Read test results" }).click();
    await page
      .getByRole("button", { name: "Load an example with made-up counts" })
      .click();
    await is("Wait for a complete test.");
    await page.check("#completed");
    await page.getByRole("button", { name: "Check the result" }).click();
    await is("Switch to the personalized item.");
    await page.fill("#treatment", "33000");
    await page.getByRole("button", { name: "Check the result" }).click();
    await is("Check the test setup.");
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.deepEqual(external, []);
    if (process.env.GATE_SCREENSHOTS) {
      await page.getByRole("button", { name: "Plan a test" }).click();
      await page.selectOption("#preset", "men");
      await page.screenshot({
        path: `${process.env.GATE_SCREENSHOTS}/gate-${width}.png`,
        fullPage: true,
      });
    }
    await page.close();
    console.log(`Trial gate passed offline at ${width}px`);
  }
} finally {
  await browser.close();
}
