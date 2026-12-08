PYTHON ?= python3
PY = .venv/bin/python
PORT ?= 8000

.PHONY: serve ingest smoke evaluate test verify verify-all browser portable brief

serve:
	$(PYTHON) -m http.server $(PORT) --bind 127.0.0.1 --directory dashboard

.venv/ready: requirements.txt
	$(PYTHON) -m venv .venv
	$(PY) -m pip install --disable-pip-version-check -r requirements.txt
	touch $@

ingest: .venv/ready
	$(PY) -m explorer.data

smoke: .venv/ready
	$(PY) -m explorer.data --sample

evaluate: .venv/ready
	$(PY) -m explorer.evaluate
	$(PYTHON) scripts/portable.py

test: .venv/ready
	$(PY) -m unittest discover -s tests -v

portable:
	$(PYTHON) scripts/portable.py

verify: test smoke
	$(PY) -m explorer.evaluate --check
	$(PYTHON) scripts/portable.py --check

browser:
	npm ci --ignore-scripts --no-audit --no-fund
	npm run test:browser

verify-all: verify browser

brief:
	npm ci --ignore-scripts --no-audit --no-fund
	node scripts/brief.mjs
