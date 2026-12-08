"""Generate the walkthrough voice track and shot times. Only needed to remake the film.

Use Python 3.12 with kokoro-onnx==0.6.1. From the model-files-v1.0 release
of thewh1teagle/kokoro-onnx, download kokoro-v1.0.onnx and voices-v1.0.bin.
Run python scripts/narrate.py MODEL VOICES OUTPUT_DIR, then
node scripts/record.mjs OUTPUT_DIR with Chrome and FFmpeg installed.
"""

import argparse
import json
import wave
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro


SHOTS = [
    ("browse", "Imagine you just looked at this backpack. What should the shop show you next?"),
    ("popular", "If everyone gets the popular item, you see this blue shirt."),
    ("personal", "If the shop uses what you browsed, you see the orange backpack instead."),
    ("question", "Would that earn more clicks? These products are examples. We checked real clicks from a clothing store."),
    ("support", "The two rules usually agreed. When they differed, shoppers saw one of their picks only eleven times."),
    ("clicks", "None of those eleven got a click."),
    ("decision", "That's too little evidence to switch. We'd keep the popular item for now."),
]


def generate(model, voices, output):
    output.mkdir(parents=True, exist_ok=True)
    tts = Kokoro(str(model), str(voices))
    rate = 24_000
    pcm = np.zeros(round(0.25 * rate), dtype=np.int16)
    cues = []
    for name, line in SHOTS:
        samples, hz = tts.create(line, voice="af_heart", speed=1.07, lang="en-us")
        if hz != rate:
            raise ValueError(f"Unexpected sample rate: {hz}")
        # Keep a short breath around each line. Measure its actual timing so
        # highlighting and cuts stay in step with the finished voice track.
        speech = np.flatnonzero(abs(samples) > 0.008)
        samples = samples[max(0, speech[0] - 720):speech[-1] + 960]
        start = len(pcm) / rate
        pcm = np.concatenate((pcm, np.rint(np.clip(samples, -1, 1) * 32767).astype(np.int16)))
        cues.append(dict(shot=name, text=line, start=start, end=len(pcm) / rate))
        pcm = np.concatenate((pcm, np.zeros(round(0.23 * rate), dtype=np.int16)))
    with wave.open(str(output / "voice.wav"), "wb") as target:
        target.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        target.writeframes(pcm.astype("<i2").tobytes())
    (output / "cues.json").write_text(json.dumps(cues, indent=2) + "\n")
    print(f"{len(cues)} shots, {len(pcm) / rate:.2f} seconds")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for argument in ("model", "voices", "output"):
        parser.add_argument(argument, type=Path)
    args = parser.parse_args()
    generate(args.model, args.voices, args.output)
