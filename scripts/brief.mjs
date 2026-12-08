import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { marked } from "marked";
import { chromium } from "playwright-core";

const source = new URL("../CASE_STUDY.md", import.meta.url);
const body = await marked.parse(await readFile(source, "utf8"));
const printStyle = await readFile(
  new URL("./brief.css", import.meta.url),
  "utf8",
);
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <title>Driver and Effect Explorer | Should browsing history choose the first item?</title>
    <style>${printStyle}</style></head><body><main>${body}</main></body></html>`);
  const footer = `<div style="width:100%;margin:0 15mm;font:9px Arial;color:#485347;display:flex;justify-content:space-between"><span>Driver and Effect Explorer</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  await page.pdf({
    path: fileURLToPath(new URL("../docs/case-study.pdf", import.meta.url)),
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: "<span></span>",
    footerTemplate: footer,
    tagged: true,
  });
} finally {
  await browser.close();
}
