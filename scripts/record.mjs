// Capture live Chromium frames. Chrome, Playwright and FFmpeg are needed only
// to remake the recording, never to open the explorer.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const root = fileURLToPath(new URL("../", import.meta.url));
const docs = join(root, "docs");
const frames = await mkdtemp(join(tmpdir(), "recommendation-recording-"));
const executable = process.env.FFMPEG || "ffmpeg";
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
const fps = 25;

try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  await page.clock.install({ time: new Date("2020-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2020-01-01T00:02:00Z"));
  await page.goto(pathToFileURL(join(docs, "explorer.html")).href);
  await page.locator("#focus").click();
  const pick = async (item) =>
    page.locator('[data-item="' + item + '"]').click();
  await pick("none");
  await page.clock.runFor(1500);
  // Hidden accessibility text may be present. No painted words or numbers
  // are allowed in the captured viewport.
  async function checkNoText() {
    const painted = await page.evaluate(() => {
      const nodes = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      const words = [];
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
          words.push(node.textContent.trim());
      }
      return words;
    });
    assert.deepEqual(painted, []);
  }
  await checkNoText();
  const box = await page.locator("#ranks").boundingBox();
  let pointer = false;
  async function drag(from, to, amount) {
    await page.mouse.move(
      box.x + box.width * (from + (to - from) * amount),
      box.y + 0.5 * box.height,
    );
    if (!pointer) {
      await page.mouse.down();
      pointer = true;
    }
    if (amount === 1) {
      await page.mouse.up();
      pointer = false;
    }
  }
  for (let frame = 0; frame < 250; frame++) {
    if (frame === 18) await pick(27);
    if (frame >= 58 && frame <= 91) await drag(0.16, 0.84, (frame - 58) / 33);
    if (frame === 101) await pick(2);
    if (frame >= 140 && frame <= 174)
      await drag(0.84, 0.16, (frame - 140) / 34);
    if (frame === 178) await pick(6);
    if (frame === 214) await pick("none");
    if ([24, 95, 106, 175, 183, 219].includes(frame)) await checkNoText();
    await page.clock.runFor(1000 / fps);
    await page.screenshot({
      path: join(frames, String(frame).padStart(4, "0") + ".png"),
    });
  }
  const ffmpeg = (args) =>
    execFileSync(executable, [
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
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "20",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    video,
  ]);
  ffmpeg([
    "-i",
    video,
    "-vf",
    "fps=12,scale=800:-2:flags=lanczos",
    "-an",
    "-c:v",
    "libwebp_anim",
    "-quality",
    "78",
    "-loop",
    "0",
    join(docs, "showcase.webp"),
  ]);
  console.log(
    "Recorded 250 text-free frames at 1280 × 720, without an audio track.",
  );
} finally {
  await browser.close();
  await rm(frames, { recursive: true, force: true });
}
