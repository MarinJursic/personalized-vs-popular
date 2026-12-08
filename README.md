# Driver and Effect Explorer

[![Verify study](https://github.com/MarinJursic/driver-effect-explorer/actions/workflows/verify.yml/badge.svg)](https://github.com/MarinJursic/driver-effect-explorer/actions/workflows/verify.yml) · [Release v1.0.0](https://github.com/MarinJursic/driver-effect-explorer/releases/tag/v1.0.0) · [Cite this software](CITATION.cff) · [MIT code license](LICENSE)

**Should a retailer use a shopper’s past clicks to choose the first recommendation, or show everyone the same popular item?** Keep the fixed item for now on the historical men’s storefront. The model changed only 73 of 64,214 held-out picks. The experiment showed the model's pick on two of those occasions and the fixed pick on nine. All eleven displays went unclicked.

[Open the offline explorer](https://github.com/MarinJursic/driver-effect-explorer/releases/download/v1.0.0/explorer.html) · [Read the retail case study](CASE_STUDY.md) · [Read the ML and math study](POLICY_LEARNING.md)

![Decision and uncertainty intervals in the explorer](docs/dashboard.jpg)

## What the experiments found

| Question | Measured result |
|---|---|
| Did the first finding travel? | Across three storefronts, 394,370 held-out first-slot impressions were evaluated. On the general storefront, every one of the model's 199,603 disagreements with the fixed rule occurred with all browsing scores at zero. The model had learned a different default. |
| Does direct policy learning help? | A regularized policy learned a distribution over items for each history group. On 1,125,891 previously unused women's Thompson-sampling impressions, its estimated gain over a separately tuned pooled policy was **−0.003 clicks per 1,000** (95% block interval **−0.031 to +0.019**). Its effective sample size was 6,940. |
| Can the estimator recover a deployed reference? | The estimated uniform policy rate from separate men's traffic was 5.27 clicks per 1,000. ZOZO observed 5.50 on uniform traffic. The estimated gap was −0.23 (95% interval −1.35 to +0.91). |

ZOZO ran the original experiment. All personalized-policy results here are offline estimates. The data cover a single merchant and week, with clicks as the outcome. [Original paper](https://arxiv.org/abs/2008.07146) · [Publisher's data release](https://research.zozo.com/data.html)

## Inspect the evidence

| If you want to inspect… | Start here |
|---|---|
| The business decision and a prospective trial | [Three-page case study](docs/case-study.pdf) · [Trial design and worthwhile-gain calculation](TRIAL_DESIGN.md) |
| The original primary result and its frozen analysis | [Primary study and data provenance](PRIMARY_STUDY.md) · [Protocol](PROTOCOL.md) · [Aggregate data](dashboard/data/results.json) |
| Why bootstrap uncertainty can collapse | [Research brief (PDF)](docs/research-brief.pdf) · [Bounds, calibration and storefront replications](RESEARCH.md) |
| Policy optimization and statistical identification | [Derivation and results](POLICY_LEARNING.md) · [Two-page mathematical brief](docs/policy-learning.pdf) · [Pre-fit protocol](POLICY_PROTOCOL.md) · [Learned tables](dashboard/data/policy-study.json) |
| The implementation | [Chronological policy learning](explorer/learning.py) · [Paired evaluation](explorer/policy_study.py) · [Mathematical tests](tests/test_policy_study.py) · [Exact CPU scoring benchmark](INFERENCE.md) |

## Run it

Open the downloadable HTML from the release for an offline dashboard with no installation. From a checkout, Python 3 and Make are sufficient to serve the committed aggregate results.

```sh
make serve
```

Open [localhost:8000](http://localhost:8000). The server exposes only the dashboard directory. Select a campaign, inspect disagreement support, compare estimators or enter the minimum worthwhile gain for a prospective trial.

For reproduction, use Python 3.9–3.12 with venv, Make and curl. Full verification additionally requires Node 20+, npm and Chrome. Set `CHROME_PATH` to an installed Chromium executable if needed. The first full run downloads about 5.5 GB of checksum-pinned inputs to ignored `.data/`. Raw logs stay outside the browser and Git. NumPy 1.26.4 is the sole Python runtime dependency.

| Command | What it does |
|---|---|
| `make test` | Tests the estimators, numerical derivatives, exact optimum, chronology and published outputs without downloading raw data. |
| `make learn` | Refits the direct policy learner and evaluates it on the three random logs and the separate women's log. |
| `make verify-all` | Recomputes both studies and replications, checks the offline bundle, tests desktop/mobile interactions and independently recounts all 394,370 original policy choices. |
| `make benchmark` | Repeats the hardware-dependent inference timing; checks every recommendation against dense scoring. |
| `make release` | Packages the committed source, offline explorer, briefs, aggregate export and SHA-256 manifest in ignored `.release/`. |

Pull requests and main-branch pushes run the tests and browser checks. Version tags also run full data verification. The Actions workflow permits a manual full run. For a release, save a draft with the tag matching `VERSION` and target `main`, then run [Prepare release downloads](.github/workflows/release.yml) on that commit. It verifies checksums and attaches the files to the draft. See the [release history](CHANGELOG.md) for what v1.0.0 contains.

## Attribution and reuse

Marin Jursic developed this independent study with OpenAI Codex assistance in implementation, analysis, testing and writing. Original software code is licensed under MIT. The underlying ZOZO Research Open Bandit Dataset v1.0 is CC BY 4.0. The study filters position and dates, fits policies and publishes aggregates. [Code license](LICENSE) · [Data and third-party notices](NOTICE.md) · [Pinned release](https://huggingface.co/datasets/zozonext/open-bandit/tree/90a1283aecd19026caf15a0840af1176a41f6a76)
