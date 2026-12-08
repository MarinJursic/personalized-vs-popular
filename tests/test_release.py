"""Check the version people cite, download and install."""
import ast
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class ReleaseMetadata(unittest.TestCase):
    def test_published_version_and_rights(self):
        version = (ROOT / "VERSION").read_text().strip()
        package = json.loads((ROOT / "package.json").read_text())
        lock = json.loads((ROOT / "package-lock.json").read_text())
        self.assertEqual(package["version"], version)
        self.assertEqual(lock["version"], version)
        self.assertEqual(lock["packages"][""]["version"], version)
        self.assertIn(f'version: "{version}"', (ROOT / "CITATION.cff").read_text())
        self.assertIn(f"## v{version} ", (ROOT / "CHANGELOG.md").read_text())
        self.assertIn(f"/releases/tag/v{version}", (ROOT / "README.md").read_text())
        self.assertEqual(package["license"], "MIT")
        self.assertIn("Permission is hereby granted", (ROOT / "LICENSE").read_text())
        self.assertIn("creativecommons.org/licenses/by/4.0", (ROOT / "NOTICE.md").read_text())

    def test_readme_reports_measured_rates_and_points_to_recording(self):
        docs = (ROOT / "README.md").read_text()
        result = json.loads((ROOT / "dashboard/data/results.json").read_text())
        for name in ("uniform", "global", "browsing"):
            row = result["policies"][name]
            lo, hi = row["ips_ci"]
            self.assertIn(f'| {row["ips"]:.2f} | {lo:.2f} to {hi:.2f} |', docs)
        support = result["comparisons"]["global"]
        self.assertIn(f'{support["impressions"]} of {result["splits"]["test"]["n"]:,}', docs)
        separate = json.loads((ROOT / "dashboard/data/policy-study.json").read_text())
        cohort = separate["separate_women"]["evaluation"]
        self.assertIn(f'{cohort["n"]:,}', docs)
        gain = cohort["contextual_minus"]["pooled"]["dr"]["difference"]
        self.assertIn(f'{gain:.3f}'.replace("-", "−") + " clicks per 1,000", docs)
        self.assertIn("(docs/showcase.webp)", docs)
        version = (ROOT / "VERSION").read_text().strip()
        self.assertIn(f"/releases/download/v{version}/showcase.mp4)", docs)
        self.assertRegex((ROOT / "docs/showcase.webp").read_bytes()[:16], b"^RIFF....WEBP")
        movie = (ROOT / "docs/showcase.mp4").read_bytes()
        self.assertIn(b"ftyp", movie[:16])
        for track in (b"vide", b"soun", b"tx3g"):
            self.assertIn(track, movie, f"Missing video, narration or optional captions: {track!r}")
        tree = ast.parse((ROOT / "scripts/narrate.py").read_text())
        shots = next(ast.literal_eval(stmt.value) for stmt in tree.body
                     if isinstance(stmt, ast.Assign) and stmt.targets[0].id == "SHOTS")
        self.assertIn(" ".join(line for _, line in shots), docs)
