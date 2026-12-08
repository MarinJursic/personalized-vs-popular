// Capture the real explorer, then mux the narration and optional captions.
// See scripts/narrate.py for producing the WAV and its measured cue times.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

if (!process.argv[2])
  throw Error("Usage: node scripts/record.mjs NARRATION_DIR");
const audio = resolve(process.argv[2]);
const docs = fileURLToPath(new URL("../docs/", import.meta.url));
const cues = JSON.parse(await readFile(join(audio, "cues.json"), "utf8"));
const at = Object.fromEntries(cues.map((c) => [c.shot, c.start]));
const frames = await mkdtemp(join(tmpdir(), "recommendation-recording-"));
const fps = 25;
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);

function captionTime(seconds) {
  return new Date(Math.round(seconds * 1000))
    .toISOString()
    .slice(11, 23)
    .replace(".", ",");
}

try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  await page.clock.install({ time: new Date("2020-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2020-01-01T00:02:00Z"));
  await page.goto(pathToFileURL(join(docs, "explorer.html")).href);
  await page.locator("#focus").click();
  await page.locator('[data-item="none"]').click();
  assert.equal(
    await page.locator("#live").textContent(),
    "No history. Popular pick 23. Personalized pick 23.",
  );
  await page.clock.runFor(1500);

  // The recorder adds a visible pointer and crops the results shot to the
  // dot plot. The ranks, selections and all 73 dots come from the explorer.
  await page.addStyleTag({
    content: `
    #film-pointer { position:fixed; z-index:20; left:0; top:0; width:38px; height:38px;
      border:1.75px solid #342e26; border-radius:50%; box-shadow:0 0 0 3px #f7f6f1bc;
      pointer-events:none; transform:translate(-50%,-50%); }
    #film-pointer.pressed { box-shadow:0 0 0 9px #ad432331; border-color:#ad4323; }
    #study[open] { inset:0; width:100vw; height:100vh; max-width:none; max-height:none;
      margin:0; padding:0; border:0; box-shadow:none; display:grid; place-items:center; }
    #study > :not(.support), .support figcaption { display:none; }
    .support { margin:0; transform:scale(3.1); }
    #support-grid i { opacity:0; }
    #support-grid i.revealed { opacity:1; }
    #support-grid i.unmarked { background:#d3d4ca; border:none; }`,
  });
  await page.evaluate(() => {
    const pointer = document.createElement("div");
    pointer.id = "film-pointer";
    pointer.hidden = true;
    document.body.append(pointer);
    addEventListener("pointermove", (e) => {
      pointer.style.left = e.clientX + "px";
      pointer.style.top = e.clientY + "px";
    });
  });
  const canvas = await page.locator("#ranks").boundingBox();
  const button = await page.locator('[data-item="27"]').boundingBox();
  const center = (b) => [b.x + b.width / 2, b.y + b.height / 2];
  const chart = (x, y) => [
    canvas.x + x * canvas.width,
    canvas.y + y * canvas.height,
  ];
  const left = chart(0.045, 0.28);
  const right = chart(0.955, 0.13);
  const flatLeft = chart(0.045, 0.1);
  const dragStart = chart(0.18, 0.55);
  const dragEnd = chart(0.82, 0.55);
  const movements = [
    [0, left],
    [at.agree + 0.35, left],
    [at.agree + 1.65, right],
    [at.choose - 0.25, right],
    [at.choose + 0.55, center(button)],
    [at.choose + 1.35, center(button)],
    [at.change + 0.3, right],
    [at.change + 1.0, right],
    [at.change + 1.6, dragStart],
    [at.change + 1.68, dragStart],
    [at.change + 2.78, dragEnd],
    [at.decision, flatLeft],
  ];
  function pointerAt(t) {
    const i = movements.findIndex(([when]) => when >= t);
    if (i < 0) return movements.at(-1)[1];
    if (!i) return movements[0][1];
    const [a, from] = movements[i - 1],
      [b, to] = movements[i];
    const u = (t - a) / (b - a);
    const ease = u * u * (3 - 2 * u);
    return from.map((v, k) => Math.round(v + ease * (to[k] - v)));
  }
  async function checkNoText() {
    const words = await page.evaluate(() => {
      const nodes = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      const visible = [];
      while (nodes.nextNode()) {
        const node = nodes.currentNode;
        if (
          !node.textContent.trim() ||
          node.parentElement.closest(
            "script,style,noscript,.sr,.skip:not(:focus)",
          )
        )
          continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        if (
          range.getClientRects().length &&
          getComputedStyle(node.parentElement).visibility === "visible"
        )
          visible.push(node.textContent.trim());
      }
      return visible;
    });
    assert.deepEqual(words, []);
  }
  const end = cues.at(-1).end + 0.48;
  const cut = at.test + 2.25;
  const pickAt = at.choose + 0.94;
  for (let frame = 0; frame < Math.ceil(end * fps); frame++) {
    const t = frame / fps;
    const crosses = (time) => frame === Math.ceil(time * fps);
    if (t < cut || t >= at.decision) await page.mouse.move(...pointerAt(t));
    if (crosses(0.4))
      await page.locator("#film-pointer").evaluate((el) => (el.hidden = false));
    if (crosses(pickAt)) {
      await page.mouse.click(...center(button));
      assert.equal(
        await page.locator("#live").textContent(),
        "Browsed item 27. Popular pick 23. Personalized pick 27.",
      );
      await page
        .locator("#film-pointer")
        .evaluate((el) => el.classList.add("pressed"));
    }
    if (crosses(pickAt + 0.28))
      await page
        .locator("#film-pointer")
        .evaluate((el) => el.classList.remove("pressed"));
    if (crosses(at.change + 1.68)) await page.mouse.down();
    if (crosses(at.change + 2.78)) await page.mouse.up();
    if (crosses(cut)) {
      await page.locator("#results-button").evaluate((el) => el.click());
      assert.equal(await page.locator("#support-grid i").count(), 73);
      assert.equal(
        await page
          .locator("#support-grid .model, #support-grid .fixed")
          .count(),
        11,
      );
    }
    if (t >= cut && t < at.decision) {
      await page.locator("#support-grid").evaluate(
        (grid, { shown, matched }) => {
          [...grid.children].forEach((dot, i) => {
            dot.classList.toggle("revealed", i < shown);
            dot.classList.toggle("unmarked", i >= matched);
          });
        },
        {
          shown: 1 + Math.floor((t - cut) * 55),
          matched: Math.max(0, Math.floor((t - at.matches) * 13)),
        },
      );
    }
    if (crosses(at.decision))
      await page.locator("#study").evaluate((el) => el.close());
    if (frame % fps === 0 || crosses(cut)) await checkNoText();
    await page.clock.runFor(1000 / fps);
    await page.screenshot({
      path: join(frames, String(frame).padStart(4, "0") + ".png"),
    });
  }
  const subtitles = cues
    .map(
      (c, i) =>
        `${i + 1}\n${captionTime(c.start)} --> ${captionTime(c.end)}\n${c.text}\n`,
    )
    .join("\n");
  const srt = join(frames, "narration.srt");
  await writeFile(srt, subtitles);
  const ffmpeg = (args) =>
    execFileSync(process.env.FFMPEG || "ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      ...args,
    ]);
  const video = join(docs, "showcase.mp4");
  ffmpeg([
    "-framerate",
    String(fps),
    "-i",
    join(frames, "%04d.png"),
    "-i",
    join(audio, "voice.wav"),
    "-i",
    srt,
    "-map",
    "0:v",
    "-map",
    "1:a",
    "-map",
    "2:s",
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "20",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "96k",
    "-af",
    "loudnorm=I=-16:LRA=7:TP=-1.5",
    "-ar",
    "48000",
    "-c:s",
    "mov_text",
    "-metadata:s:s:0",
    "language=eng",
    "-disposition:s:0",
    "0",
    "-movflags",
    "+faststart",
    video,
  ]);
  ffmpeg([
    "-i",
    video,
    "-vf",
    "fps=10,scale=800:-2:flags=lanczos",
    "-an",
    "-sn",
    "-c:v",
    "libwebp_anim",
    "-quality",
    "78",
    "-loop",
    "0",
    join(docs, "showcase.webp"),
  ]);
  console.log(
    `Captured ${Math.ceil(end * fps)} frames with narration and optional captions.`,
  );
} finally {
  await browser.close();
  await rm(frames, { recursive: true, force: true });
}
