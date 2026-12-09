"""Package the exact current commit for GitHub Releases. No raw-data access required."""

import argparse
import hashlib
import json
import re
import subprocess
import tempfile
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ASSETS = {
    "explorer.html": "docs/explorer.html",
    "trial-gate.html": "docs/trial-gate.html",
    "showcase.mp4": "docs/showcase.mp4",
    "case-study.pdf": "docs/case-study.pdf",
    "research-brief.pdf": "docs/research-brief.pdf",
    "policy-learning.pdf": "docs/policy-learning.pdf",
    "policy-study.json": "dashboard/data/policy-study.json",
}


def git(*args):
    return subprocess.check_output(["git", "-C", str(ROOT), *args])


def build(output):
    sha = git("rev-parse", "HEAD").decode().strip()
    version = git("show", f"{sha}:VERSION").decode().strip()
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", version):
        raise ValueError("Invalid version")
    prefix = f"driver-effect-explorer-{version}/"
    output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output) as temp:
        stage = Path(temp)
        for name, src in ASSETS.items():
            (stage / name).write_bytes(git("show", f"{sha}:{src}"))
        archive = stage / f"driver-effect-explorer-v{version}.zip"
        provenance = {
            "version": version,
            "commit": sha,
            "tree": git("rev-parse", sha + "^{tree}").decode().strip(),
            "source": "https://github.com/MarinJursic/personalized-vs-popular",
            "verify": "make verify-all",
            "code_license": "MIT",
            "dataset_license": "CC-BY-4.0",
        }

        # Stored entries, a fixed timestamp and explicit Unix modes make the same
        # checkout package identically on macOS and Linux, independent of zlib.
        def add_file(z, name, data, mode=0o100644):
            entry = zipfile.ZipInfo(prefix + name, date_time=(1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = mode << 16
            z.writestr(entry, data)

        with zipfile.ZipFile(archive, "w") as z:
            for entry in git("ls-tree", "-r", "-z", sha).split(b"\0"):
                if not entry:
                    continue
                metadata, path = entry.split(b"\t", 1)
                mode, kind, oid = metadata.split()
                if kind != b"blob" or mode not in (b"100644", b"100755"):
                    raise ValueError(f"Unsupported release entry: {path!r}")
                add_file(
                    z,
                    path.decode(),
                    git("cat-file", "blob", oid.decode()),
                    int(mode, 8),
                )
            add_file(z, "RELEASE.json", json.dumps(provenance, indent=2) + "\n")
        with zipfile.ZipFile(archive) as z:
            if z.testzip() is not None or any(
                n.endswith(".csv") or "/.data/" in n for n in z.namelist()
            ):
                raise ValueError("Invalid reviewer archive")
            for name, src in ASSETS.items():
                if z.read(prefix + src) != (stage / name).read_bytes():
                    raise ValueError(f"Asset mismatch: {src}")
        manifest = "".join(
            f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n"
            for p in sorted(stage.iterdir())
        )
        (stage / "SHA256SUMS.txt").write_text(manifest)
        for path in stage.iterdir():
            path.replace(output / path.name)
    print(f"Packaged v{version} at {sha} in {output}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=ROOT / ".release")
    build(parser.parse_args().out)
