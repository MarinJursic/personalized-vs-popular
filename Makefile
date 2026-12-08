PYTHON ?= python3
PY = .venv/bin/python
PORT ?= 8000

.PHONY: learn release replicate benchmark serve ingest smoke evaluate test verify verify-all browser portable brief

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

learn: .venv/ready
	$(PY) -m explorer.policy_study
	$(PYTHON) scripts/portable.py

release:
	$(PYTHON) scripts/release.py

replicate: .venv/ready
	$(PY) -m explorer.replicate
	$(PYTHON) scripts/portable.py

benchmark: .venv/ready
	OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 $(PY) -m explorer.serving --out .data/local-inference-run.json

portable:
	$(PYTHON) scripts/portable.py

verify: test smoke
	$(PY) -m explorer.replicate --check
	$(PY) -m explorer.policy_study --check
	$(PYTHON) scripts/portable.py --check

browser:
	npm ci --ignore-scripts --no-audit --no-fund
	npm run test:browser

verify-all: verify browser
	$(PYTHON) scripts/audit.py

brief:
	npm ci --ignore-scripts --no-audit --no-fund
	node scripts/brief.mjs
	node scripts/research-brief.mjs
