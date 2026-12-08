"""Bundle the existing dashboard and aggregate export for offline file:// use."""
import argparse
import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "dashboard"
OUTPUT = ROOT / "docs" / "explorer.html"


def build():
    template = (APP / "index.html").read_text(encoding="utf-8")
    css = (APP / "style.css").read_text(encoding="utf-8")
    script = (APP / "app.js").read_text(encoding="utf-8")
    result = (APP / "data/results.json").read_bytes()
    download = "data:application/json;base64," + base64.b64encode(result).decode("ascii")
    # JSON is raw text in a script element. Escape '<' so strings cannot close that element.
    embedded = result.decode("utf-8").replace("<", r"\u003c")
    replications = (APP / "data/replications.json").read_bytes()
    rep_download = "data:application/json;base64," + base64.b64encode(replications).decode("ascii")
    rep_json = replications.decode("utf-8").replace("<", r"\u003c")
    replacements = {
        'href="data/replications.json"': f'href="{rep_download}"',
        '<link rel="stylesheet" href="style.css" />': f"<style>\n{css}</style>",
        '    <script src="app.js" defer></script>\n': "",
        'href="data/results.json"': f'href="{download}"',
        '</body>': f'<script type="application/json" id="embedded-results">{embedded}</script>\n'
                   f'<script type="application/json" id="embedded-replications">{rep_json}</script>\n'
                   f'<script>\n{script}</script>\n</body>',
    }
    for old, new in replacements.items():
        if old not in template:
            raise ValueError(f"Missing dashboard asset reference {old}")
        template = template.replace(old, new)
    return template


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    rendered = build().encode("utf-8")
    if args.check:
        if OUTPUT.read_bytes() != rendered:
            raise SystemExit("Portable dashboard differs. Rebuild with make portable.")
    else:
        OUTPUT.write_bytes(rendered)
