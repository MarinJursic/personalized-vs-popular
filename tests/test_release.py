"""Check the version people cite, download and install."""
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
