"""Checksum-pinned inputs. Only the aggregate evaluator writes to dashboard/."""
import argparse
import csv
import hashlib
import subprocess
import tempfile
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".data"
REVISION = "90a1283aecd19026caf15a0840af1176a41f6a76"
SAMPLE_REVISION = "8cbd5fa4558b7ad2ba4781546d6604e4cc3e07c4"
SOURCES = {
    "full": (f"https://huggingface.co/datasets/zozonext/open-bandit/resolve/{REVISION}/random/men/", {
        "men.csv": "c4b6f65e62bf2c683914703ab6b875cc3e1b4ef0403a5779f548f5578cc34d6d",
        "item_context.csv": "ccdc500e5f96d79f48da43f5fc45c1dc14f07240720a4fd131e94519a16fcba4",
    }),
    "sample": (f"https://raw.githubusercontent.com/st-tech/zr-obp/{SAMPLE_REVISION}/obd/random/men/", {
        "men.csv": "ede6d08c6877f99cd3770f7d09e26c738e6aa6de4445ccccfb1356ba5d06b1eb",
        "item_context.csv": "6d855c2b7e917d0448d71bbe62c023147495882c0fdc8c41e86fef86abf9fe09",
    }),
}
K = 34
EPOCH = datetime(2019, 11, 24, tzinfo=timezone.utc)
DAY = 86400


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def acquire(source):
    base, hashes = SOURCES[source]
    folder = CACHE / source
    folder.mkdir(parents=True, exist_ok=True)
    for name, checksum in hashes.items():
        dest = folder / name
        if dest.exists() and digest(dest) == checksum:
            continue
        with tempfile.TemporaryDirectory(dir=folder) as temp:
            partial = Path(temp) / name
            subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location",
                            "--retry", "3", "--output", str(partial), base + name], check=True)
            if digest(partial) != checksum:
                raise ValueError(f"{source}/{name} failed its SHA-256 check")
            partial.replace(dest)
    return folder


@dataclass
class Slice:
    second: np.ndarray
    action: np.ndarray
    click: np.ndarray
    propensity: np.ndarray
    affinity: np.ndarray

    def select(self, mask):
        return Slice(*(array[mask] for array in vars(self).values()))

    def __len__(self):
        return len(self.action)


def read(source):
    folder = acquire(source)
    with (folder / "item_context.csv").open() as f:
        catalog = sorted(int(r["item_id"]) for r in csv.DictReader(f))
    if catalog != list(range(K)):
        raise ValueError("Unexpected men's item catalog")
    fields = [f"user-item_affinity_{a}" for a in catalog]
    seconds, actions, clicks, probabilities, histories = [], [], [], [], []
    positions = [0, 0, 0]
    start, end = None, None
    with (folder / "men.csv").open() as f:
        for row in csv.DictReader(f):
            stamp = datetime.fromisoformat(row["timestamp"])
            if stamp.utcoffset() != timezone.utc.utcoffset(stamp):
                raise ValueError("Expected UTC timestamps")
            start = min(start or stamp, stamp)
            end = max(end or stamp, stamp)
            p, a, r = float(row["propensity_score"]), int(row["item_id"]), int(row["click"])
            pos = int(row["position"])
            if pos not in (1, 2, 3) or a not in range(K) or r not in (0, 1) or abs(p - 1/K) > 1e-12:
                raise ValueError("Unexpected observation or randomization probability")
            positions[pos-1] += 1
            if pos == 1:
                seconds.append(int((stamp - EPOCH).total_seconds()))
                actions.append(a)
                clicks.append(r)
                probabilities.append(p)
                histories.append([float(row[key]) for key in fields])
    data = Slice(*(np.asarray(x) for x in (seconds, actions, clicks, probabilities, histories)))
    expected = 452949 if source == "full" else 10000
    if sum(positions) != expected or not np.isfinite(data.affinity).all() or (data.affinity < 0).any():
        raise ValueError("Incomplete log or invalid affinities")
    return data, {"rows": expected, "position_counts": positions, "window_utc": [
        start.isoformat(), end.isoformat()], "position": 1, "catalog_size": K,
        "revision": REVISION if source == "full" else SAMPLE_REVISION,
        "files_sha256": SOURCES[source][1], "directory": "random/men"}


def split(data):
    t = data.second
    if (t < 0).any() or (t >= 7 * DAY).any():
        raise ValueError("Unexpected dates outside the frozen experiment")
    return (data.select(t < 3*DAY), data.select((t >= 3*DAY) & (t < 4*DAY)),
            data.select(t >= 4*DAY))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--sample", action="store_true", help="Smoke-test the official small sample only")
    args = parser.parse_args()
    _, summary = read("sample" if args.sample else "full")
    print(summary)
