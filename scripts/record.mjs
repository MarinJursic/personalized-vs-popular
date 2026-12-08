// Illustrate one verified explorer example and the measured comparison.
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
  // The illustrative shirt and backpack stand in for the actual two item
  // IDs. Verify both picks against the offline explorer before recording.
  await page.goto(pathToFileURL(join(docs, "explorer.html")).href);
  await page.locator('[data-item="none"]').click();
  assert.equal(
    await page.locator("#live").textContent(),
    "No history. Popular pick 23. Personalized pick 23.",
  );
  await page.locator('[data-item="27"]').click();
  assert.equal(
    await page.locator("#live").textContent(),
    "Browsed item 27. Popular pick 23. Personalized pick 27.",
  );
  const data = JSON.parse(
    await readFile(
      new URL("../dashboard/data/results.json", import.meta.url),
      "utf8",
    ),
  );
  const result = data.comparisons.global;
  assert.equal(result.first_matches + result.second_matches, 11);
  assert.equal(result.first_clicks + result.second_clicks, 0);
  assert.ok(result.impressions / data.splits.test.n < 0.01);

  await page.goto(new URL("film/scene.html", import.meta.url).href);
  await page.evaluate(() => ready);
  const end = cues.at(-1).end + 0.5;
  for (let frame = 0; frame < Math.ceil(end * fps); frame++) {
    await page.evaluate(({ t, at, result }) => draw(t, at, result), {
      t: frame / fps,
      at,
      result,
    });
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
