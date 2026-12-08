import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright-core";

const figure = await readFile(new URL("../docs/support-study.png", import.meta.url));
const browser = await chromium.launch(process.env.CHROME_PATH
  ? {executablePath:process.env.CHROME_PATH} : {channel:"chrome"});
try {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>When the log sees neither choice</title>
  <style>@page{size:A4;margin:16mm}*{box-sizing:border-box}body{margin:0;color:#25332b;font:10.3pt/1.43 Arial,sans-serif}
  h1{font:29pt/1.04 Georgia,serif;letter-spacing:-.7pt;margin:6pt 0 7pt}h2{font:16pt/1.1 Georgia,serif;margin:12pt 0 4pt}
  .meta,footer{font-size:8.6pt;color:#435249}header{border-bottom:1pt solid #77917f;padding-bottom:9pt}
  p{margin:5pt 0}img{width:100%;height:auto;display:block;margin:10pt 0 4pt}
  footer{margin-top:11pt;padding-top:7pt;border-top:.7pt solid #b1bdb2}a{color:#245e3d}</style></head>
  <body><header><span class="meta">Driver and Effect Explorer · Research brief · Marin Jursic · December 2026</span>
  <h1>When the log sees neither choice</h1>
  <p>How much can randomized recommendation logs tell us about two rules that usually select the same item?</p></header>
  <h2>Design</h2><p>I fitted a regularized contextual click model and compared it with a training-selected fixed item, uniform recommendation and an item-only ablation. The primary study used the men’s storefront. I froze the same procedure before fitting it in two other catalogs. All three used chronological training, validation and test periods, the left slot and recorded item probabilities.</p>
  <img alt="Three campaign effect intervals and the exact probability of missing every potential success in a controlled assignment example" src="data:image/png;base64,${figure.toString("base64")}">
  <h2>What changed across 394,370 held-out impressions?</h2>
  <p>On the men’s storefront, 73 recommendations differed and the log showed either pick 11 times, with zero clicks. On women’s, 3,596 differed and each side had one matched click. On general, the model differed from the fixed item on 97.44% of impressions. Every disagreement occurred with zero recorded affinity. The model learned a different default. Its gain was +4.69 clicks per 1,000 with a paired interval of −2.47 to +11.71.</p>
  <h2>Why the zero-width interval matters</h2>
  <p>On men’s traffic the paired bootstrap always returned zero. Completing the unobserved binary outcomes could give −64 to +71 clicks on the fixed test contexts. In a separate known-answer experiment with three model-only and one fixed-only potential clicks, random assignment misses all four in 88.7% of runs. A zero-width interval then misses the true two-click difference.</p>
  <h2>Validation and scope</h2>
  <p>An estimate from Thompson-sampling traffic put the deployed uniform policy at 5.27 clicks per 1,000. Its observed rate was 5.50 (gap interval −1.35 to +0.91). A separate standard-library implementation verified every held-out recommendation. Three contemporaneous storefronts still represent one merchant and one week. The personalized policy was evaluated offline.</p>
  <footer>Reproduce with <b>make verify-all</b> in the source package. Implementation and writing used OpenAI Codex assistance. Data from ZOZO Research’s Open Bandit Dataset v1.0, filtered by position and aggregated. <a href="https://research.zozo.com/data.html">Data release</a> · <a href="https://arxiv.org/abs/2008.07146">Original paper</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></footer>
  </body></html>`);
  await page.locator("img").evaluate(img=>img.decode());
  await page.pdf({path:fileURLToPath(new URL("../docs/research-brief.pdf",import.meta.url)),
    preferCSSPageSize:true,printBackground:true,tagged:true});
} finally { await browser.close(); }
