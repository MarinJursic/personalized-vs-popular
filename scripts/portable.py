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
    embedded = []
    replacements = {
        '<link rel="stylesheet" href="style.css" />': f"<style>\n{css}</style>",
        '    <script src="app.js" defer></script>\n': "",
    }
    for name in ("results", "replications", "policy-study"):
        result = (APP / f"data/{name}.json").read_bytes()
        uri = "data:application/json;base64," + base64.b64encode(result).decode("ascii")
        replacements[f'href="data/{name}.json"'] = f'href="{uri}"'
        safe_json = result.decode("utf-8").replace("<", r"\u003c")
        embedded.append(f'<script type="application/json" id="embedded-{name}">{safe_json}</script>')
    replacements["</body>"] = "\n".join([*embedded, f"<script>\n{script}</script>\n</body>"])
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
