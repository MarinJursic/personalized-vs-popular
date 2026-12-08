# Original first-slot study

Should a fashion retailer use a shopper’s past clicks to choose the first recommendation, or show everyone the same popular item? **Keep the fixed item for now.** In ZOZOTOWN’s historical men’s campaign, the browsing model changed the first pick only 73 times in 64,214 held-out impressions. The randomized log contains too little evidence on those changes to support a switch.

[Read the case study](CASE_STUDY.md) · [Case-study PDF](docs/case-study.pdf) · [Downloadable interactive dashboard](docs/explorer.html) · [Research report](RESEARCH.md) · [One-page research brief](docs/research-brief.pdf) · [Trial design](TRIAL_DESIGN.md)

![Measured decision and policy intervals in the dashboard](docs/dashboard.jpg)

## What changes across storefronts?

Two [pre-specified replications](REPLICATION_PROTOCOL.md) bring the comparison to **394,370 held-out first-slot impressions**. On the women's storefront, 3,596 choices changed and each candidate received one click on disagreements. On the general storefront, the model differed from the fixed rule on 199,603 of 204,846 impressions. Every one of those differences occurred with zero recorded affinity. The contextual model had learned a different default item. Its estimated gain was +4.69 clicks per 1,000 (95% paired interval −2.47 to +11.71).

The [research report](RESEARCH.md) explains the missing-outcome bounds, an exact rare-click calibration and a check against a policy ZOZO actually deployed. On separate men's traffic the off-policy uniform estimate was 5.27 clicks per 1,000, compared with 5.50 observed on uniform traffic. The [serving benchmark](INFERENCE.md) verifies identical choices for a shortcut that skips scoring the zero-history rows. [Replication and calibration export](dashboard/data/replications.json)

## Open the dashboard

For the offline version, download [explorer.html](docs/explorer.html) using GitHub’s **Download raw file** button and open it in a browser. The file includes the charts, drilldowns and measured JSON. It runs without a server or network connection.

From the repository root, run `make serve` and open [localhost:8000](http://localhost:8000). This serves the committed result with Python 3 and requires no package installation or data download. The server exposes only `dashboard/` on the loopback interface. Use `make serve PORT=8080` to change the port.

Compare absolute or incremental click estimates, switch between IPS and SNIPS, and select a policy to see its support. Inspect how prior clicks change the selected item, drill into a four-hour test block, or download the [measured JSON](dashboard/data/results.json). The export includes fitted coefficients, validation scores, intervals, counts, checksums and attribution. Follow-up estimates and group rates live under the separate `followup` key.

## Held-out result

The comparison uses the full official Uniform Random men’s storefront campaign at raw position **1, the leftmost of three items**. The test period is November 28–30, 2019 UTC. Rates and differences are estimated clicks per 1,000 comparable first-position impressions.

| Policy | IPS estimate (95% block interval) | Difference vs fixed (paired 95% interval) | SNIPS estimate | Effective sample size | Clicks on supported rows |
|---|---:|---:|---:|---:|---:|
| Uniform random | 5.50 (4.35 to 6.59) | −1.39 (−6.80 to 3.20) | 5.50 | 64,214 | 353 |
| Global fixed, item 23 | 6.88 (2.00 to 12.31) | 0.00 (reference) | 7.80 | 1,667 | 13 |
| Browsing model | 6.88 (2.00 to 12.31) | 0.00 (0.00 to 0.00) | 7.83 | 1,660 | 13 |
| Model fitted without browsing | 6.88 (2.00 to 12.31) | 0.00 (0.00 to 0.00) | 7.80 | 1,667 | 13 |

**Why the zero-width interval matters.** On the 73 disagreements, the displayed item matched the browsing model twice and the fixed item nine times. Neither group recorded a click. All 13 matched clicks occurred where the two policies agreed. Every resampled block therefore has zero paired IPS difference. That empirical interval gives no evidence of equal effects. SNIPS changes the denominators and gives **+0.033** incremental clicks per 1,000 (95% interval **−0.004 to +0.100**). At this observed mix, changing only 73 binary-click decisions can change the overall rate by at most 1.14 per 1,000 in either direction. That bound describes the 64,214 observed contexts.

**Where the choices changed.** The trained model picked item 23 whenever all 34 affinity scores were zero. Among the 1,406 impressions with prior clicks on exactly one item, the model changed its pick 46 times. It chose item 27 on 23 of those impressions, and the logger displayed item 27 on none of them. A further 27 choices changed among the 266 impressions with prior clicks on multiple items. These are associations in the fitted ranking. The experiment measures clicks and gives no purchase, revenue, deployment or endorsement evidence.

### Follow-up checks

Added after inspecting the primary test result. The policies, split, primary estimator and selection rule are the ones in the [original evaluation](https://github.com/MarinJursic/driver-effect-explorer/tree/2ca3827dad4bff993d73e6645fea4dc52f872745).

* **History and clicking.** In the test log, impressions with any positive affinity recorded 28 clicks in 1,672 displays (16.75 per 1,000). Impressions with all-zero affinities recorded 325 in 62,542 (5.20 per 1,000). These are raw rates under random item assignment. Shopper histories were observed. The difference between groups cannot establish the value of using history to choose the item.
* **Model-assisted sensitivity.** For a deterministic policy, doubly robust evaluation adds the predicted click probability for its pick to the importance-weighted residual on the displayed item. Both policies use the same frozen reward predictor within each contrast. With the browsing predictor, the paired difference is +0.027 per 1,000 (95% interval −0.004 to +0.061). With the item-only predictor it is +0.023 (−0.004 to +0.054). The browsing predictor contributes +0.00045 per 1,000 through its predictions on all contexts and +0.02611 through the difference in logged residual corrections. Neither estimator adds an observed click on the 73 disagreements. Their intervals use the primary four-hour block procedure. [Dudík, Langford and Li (2011)](https://arxiv.org/abs/1103.4601)
* **Exposure by day.** The log matched the browsing pick on 0, 1 and 1 of the changed choices on November 28, 29 and 30. It matched the fixed pick on 2, 7 and 0. Across *all* impressions the fixed item’s display share was below the nominal 1/34 on each day. These observations cannot validate per-impression eligibility or independence. All estimates retain the publisher’s recorded probabilities.

The [case study](CASE_STUDY.md#what-would-change-the-decision) describes a prospective randomized comparison and how to translate the result on changed choices to the overall impression mix.

## Reproduce and verify

Evaluation requires Python 3.9–3.12 with `venv`, Make, curl and about 2.6 GB for the original campaign and reference inputs (about 155 MB for the primary study alone). Full v1.0 verification also downloads the 2.91 GB women’s Thompson-sampling log for the [direct policy-learning study](POLICY_LEARNING.md). NumPy 1.26.4 is the sole Python runtime dependency. The dashboard has no JavaScript dependencies at runtime.

| Command | Result |
|---|---|
| `make verify` | Runs the estimator, split, bound, replay and export tests, smoke-tests the pinned sample, refits all three campaigns and checks all three result exports and the offline dashboard for drift. |
| `make verify-all` | Also installs the locked browser-test dependency and verifies the rendered dashboard in Chrome at five widths, including 390 and 320 px, and independently recounts every test pick and disagreement using the standard library. Requires Node 20+, npm and installed Google Chrome. Set `CHROME_PATH` to use a specific Chromium executable. |
| `make replicate` | Refit all three storefronts and reproduce the sparse-feedback calibration and deployed-uniform check. |
| `make benchmark` | Time dense and zero-history rank selection on your machine, with an exact prediction check on every pass. |
| `make ingest` | Downloads the two pinned full files into ignored `.data/full/`, verifies SHA-256, checks schema and probabilities, and reports counts and time coverage. |
| `make evaluate` | Fits and selects the models, scores the full test split, and writes the aggregate JSON atomically. |
| `make portable` | Rebuilds the single-file dashboard from its HTML, CSS, JavaScript and aggregate JSON with Python’s standard library. |
| `make brief` | Renders the case-study and research PDFs with Chrome and the locked development dependencies. The research brief uses the committed scientific figure. |
| `make smoke` | Checks the official 10,000-row sample in a separate cache. Its 3,284 left-position rows are used only for the loader check. |

To use a particular Python version, pass e.g. `PYTHON=python3.12` to Make on first setup. Verified cached source files can be reused offline. The synthetic known-reward tests enumerate a small unequal-probability log with a known policy value. The empirical evaluation always loads the pinned full release.

## Experiment design

The [frozen protocol](PROTOCOL.md) specifies split dates, model candidates, selection, comparison, and uncertainty. All training and scoring use the same position and 34 catalog items. Random assignment is used for policy evaluation on logged actions.

| Stage | UTC dates, November 2019 | Left-slot impressions | Use |
|---|---|---:|---|
| Training | 24–26 | 64,670 | Choose the global item by click rate and fit logistic coefficients on displayed actions. |
| Validation | 27 | 22,052 | Select L2 penalty by logged-action log loss. Both models selected 100 from 1, 10 and 100. |
| Test | 28–30 | 64,214 | Evaluate the frozen policies once under the predefined comparison. |

The browsing model learns an item offset, a shared coefficient for log(1 + candidate affinity), and item-specific adjustments when any prior affinity is positive. Its candidate scores depend only on pre-impression features. The ablation uses the same fitting and selection procedure with item offsets alone. The fixed threshold and logarithm have no fitted parameters. The pipeline also reranks each context after setting its affinities to zero. This distinguishes the full model’s response to history from the separately fitted ablation.

For each policy, let **w = target probability of the logged action / recorded propensity**. IPS is 1,000 × mean(w × click). SNIPS is 1,000 × sum(w × click) / sum(w). Kish effective sample size is sum(w)² / sum(w²). Uniform reproduces the observed 353 clicks in 64,214 impressions. For deterministic policies every matched row gets weight 34. Item 23 was displayed on 2.60% of the test impressions versus the nominal 2.94%. The release reports 1/34 throughout. The primary analysis uses that field and the sensitivity analysis shows how the realized weight mass affects the estimate.

The primary interval resamples 18 contiguous four-hour UTC blocks 10,000 times with a fixed seed. Each draw preserves the pairing across policies and carries its own impression and weight totals. Two- and eight-hour blocks also give a degenerate paired IPS interval here. Three held-out days limit inference about longer dependence, repeat shoppers and shifts in inventory or demand. The intervals condition on the trained policies and historical contexts.

## Provenance and attribution

Marin Jursic developed this independent study with OpenAI Codex assistance in implementation, analysis, testing and writing. ZOZO conducted the original storefront experiment.

Data from **ZOZO Research, Open Bandit Dataset v1.0**, distributed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). Yuta Saito, Shunsuke Aihara, Megumi Matsutani and Yusuke Narita describe the ZOZOTOWN experiment in [Open Bandit Dataset and Pipeline](https://arxiv.org/abs/2008.07146). This project filtered one position, fitted policies and derived aggregate estimates from the release. [ZOZO data release](https://research.zozo.com/data.html) · [Full pinned dataset directory](https://huggingface.co/datasets/zozonext/open-bandit/tree/90a1283aecd19026caf15a0840af1176a41f6a76/random/men)

Full revision `90a1283aecd19026caf15a0840af1176a41f6a76` contains 452,949 rows in the men's random log. The 150,936 left, 151,008 center and 151,005 right rows span **2019-11-24 00:00:03.800821 through 2019-11-30 23:59:58.340081 UTC** across all positions.

| Release file | SHA-256 |
|---|---|
| `random/men/men.csv` | `c4b6f65e62bf2c683914703ab6b875cc3e1b4ef0403a5779f548f5578cc34d6d` |
| `random/men/item_context.csv` | `ccdc500e5f96d79f48da43f5fc45c1dc14f07240720a4fd131e94519a16fcba4` |

The file’s `click` field is binary. Its `propensity_score` is the logging policy’s marginal probability of displaying that item in that position. The paper calls this field `action_prob`. The four hashed `user_feature_*` columns and the CSV row index are excluded. ZOZO describes `user-item_affinity_*` as shopper–item scores derived from previous clicks. The model aligns suffixes 0–33 to the identically indexed catalog items. Item attributes are excluded. The catalog file supplies the item IDs. These data describe the men's merchandising campaign, with shopper gender unspecified. [Release field definitions](https://research.zozo.com/data.html) · [Paper, Table 1 and Appendix D](https://arxiv.org/html/2008.07146v5)

The common 34-item pool is supported by the catalog, positive observations for every item in each split, and the constant recorded propensities. Per-impression inventory is unavailable, so continuous eligibility remains an assumption. Single-position evaluation also assumes neighboring recommendations do not change the click response to the left item. The smaller [official sample](https://github.com/st-tech/zr-obp/tree/8cbd5fa4558b7ad2ba4781546d6604e4cc3e07c4/obd/random/men) has separate pinned hashes in [the loader](explorer/data.py).


The extension uses the same pinned revision for `random/women`, `random/all` and `bts/men`. Each catalog and log is SHA-256 verified before use. The [replication export](dashboard/data/replications.json) records the full-row and position counts, time windows, catalog sizes, splits and hashes for the storefronts, with separate counts and hashes for the deployed reference check. The [original study](PROTOCOL.md), [replication design](REPLICATION_PROTOCOL.md), [reference design](ONLINE_REFERENCE.md) and [CPU benchmark](INFERENCE.md) identify when each question was specified.
