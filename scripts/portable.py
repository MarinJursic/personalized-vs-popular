"""Bundle the existing dashboard and aggregate export for offline file:// use."""
import argparse
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / "dashboard"
OUTPUT = ROOT / "docs" / "explorer.html"


def evidence_page():
    template = (APP / "evidence.html").read_text(encoding="utf-8")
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


def build():
    template = (APP / "index.html").read_text()
    css = (APP / "rank.css").read_text()
    for asset in sorted((APP / "assets").glob("item-*.webp")):
        path = f"assets/{asset.name}"
        if path not in css:
            continue
        uri = "data:image/webp;base64," + base64.b64encode(asset.read_bytes()).decode("ascii")
        css = css.replace(path, uri)
    script = (APP / "rank.js").read_text()
    data = json.loads((APP / "data/results.json").read_text())
    evidence = base64.b64encode(evidence_page().encode()).decode("ascii")
    inside = json.dumps(data, ensure_ascii=True).replace("<", r"\u003c")
    trial_url = "https://github.com/MarinJursic/personalized-vs-popular/releases/latest/download/trial-gate.html"
    return (template.replace('href="gate.html"', f'href="{trial_url}"')
            .replace('<link rel="stylesheet" href="rank.css">', f"<style>{css}</style>")
            .replace('  <script src="rank.js" defer></script>\n', "")
            .replace("</body>", f'<script type="application/json" id="rank-data">{inside}</script>\n'
                     f'<script type="text/plain" id="offline-evidence">{evidence}</script>\n'
                     f'<script>{script}</script>\n</body>'))


def gate_page():
    template = (APP / "gate.html").read_text()
    campaigns = json.loads((APP / "data/replications.json").read_text())["campaigns"]
    reach = {key: [row["comparisons"]["global"]["impressions"], row["splits"]["test"]["n"]]
             for key, row in campaigns.items()}
    replacements = {
        '<link rel="stylesheet" href="gate.css" />': f'<style>{(APP / "gate.css").read_text()}</style>',
        **{f'    <script src="{name}.js" defer></script>\n': "" for name in ("gate-core", "gate")},
    }
    for old, new in replacements.items():
        if old not in template:
            raise ValueError(f"Missing trial gate asset reference {old}")
        template = template.replace(old, new)
    scripts = "\n".join(f'<script>{(APP / (name + ".js")).read_text()}</script>'
                        for name in ("gate-core", "gate"))
    return template.replace("</body>", f'<script type="application/json" id="gate-data">'
                            f'{json.dumps(reach)}</script>\n{scripts}\n</body>')


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    for output, page in [(OUTPUT, build()), (OUTPUT.with_name("trial-gate.html"), gate_page())]:
        rendered = page.encode("utf-8")
        if args.check:
            if output.read_bytes() != rendered:
                raise SystemExit(f"{output.name} differs. Rebuild with make portable.")
        else:
            output.write_bytes(rendered)
