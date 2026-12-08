# When the log sees neither choice

**Research question.** How much evidence does a randomized recommendation log provide about two policies that usually make the same choice? Driver and Effect Explorer studies the point where a policy comparison becomes a missing-outcomes problem. Its contribution is a trace from fitted choices to observed clicks, a replication across storefronts, and an exact demonstration of a failure mode of the empirical interval.

![Policy gains and paired intervals on three storefronts alongside the probability of missing every possible success in a controlled assignment example](docs/support-study.png)

The [one-page research brief](docs/research-brief.pdf) summarizes the question, evidence and limitations. Regenerate the figure with `python scripts/figure.py` in an environment with Matplotlib 3.9.4.

## A comparison that changes across storefronts

The men's study and both replications use the same seven days from one merchant, the same position, chronological split, model family and validation rule. Each campaign supplies its own catalog and training data. The [replication protocol](https://github.com/MarinJursic/personalized-vs-popular/tree/858b38f640bdfa998f12df711c183793e5333e0a) was committed before the two replication outcomes were examined. The catalog files, actual affinity columns and all recorded probabilities give 46 items (IDs 0–45) for women and 80 (0–79) for general. The upper endpoints in the hosting page's prose are one larger. The code checks the released files. [Full pinned release](https://huggingface.co/datasets/zozonext/open-bandit/tree/90a1283aecd19026caf15a0840af1176a41f6a76/random)

| Storefront | Test impressions | Different from fixed | Changed by restoring history | Clicks on disagreements, model / fixed | Paired IPS gain per 1,000 (95% interval) |
|---|---:|---:|---:|---:|---:|
| Men | 64,214 | 73 | 73 | 0 / 0 | 0.00 (0.00 to 0.00) |
| Women | 125,310 | 3,596 | 3,596 | 1 / 1 | 0.00 (−1.18 to +1.02) |
| General | 204,846 | 199,603 | 5,243 | 26 / 14 | +4.69 (−2.47 to +11.71) |

**The general storefront changes the explanation.** The trained fixed rule chose item 41. The browsing model chose item 35 when all affinities were zero. There were 199,603 such rows, and they accounted for every disagreement with the fixed rule. On all 5,243 impressions with positive history, restoring the inputs changed the model back to item 41. A reader looking only at the 97.44% disagreement rate could conclude that personal histories drove nearly every change. The row-by-row replay shows the opposite pattern. The positive estimate has a wide interval, and its 2- and 8-hour intervals also span zero. A useful next comparison here would include a fixed item 35 learned from a separately frozen training rule.

The women's campaign supplied 94 model matches and 80 fixed matches on disagreements. Each group yielded one click. None of the three campaigns met the frozen evidence rule for promoting the browsing policy. The three reports describe separate populations on one platform during the same week. They do not measure transport to another retailer or season. All policy values, IPS/SNIPS intervals, effective sample sizes, training coefficients, checksums and paired DR checks are in the [aggregate export](dashboard/data/replications.json).

## What the bootstrap could miss

On the men's disagreements, a click on either recommended item would enter the paired IPS estimate with weight 34. No such click was recorded. Every observed block therefore has zero contribution. Resampling those blocks assigns the same effect to every bootstrap replicate.

Consider the finite set of binary potential outcomes at the observed contexts, assuming a stable response for each candidate and no interference from neighboring slots. Let D be disagreements, m and f the numbers displayed for model and fixed, and x and y their observed clicks. The model's total on those disagreements lies between x and x+D−m. The fixed rule's lies between y and y+D−f. Missing binary outcomes can simultaneously attain the two opposite extremes. The sharp difference bounds in clicks are **[x−y−(D−f), x−y+(D−m)]**. Divide by all test impressions and multiply by 1,000. For men, the realized difference could range from **−64 to +71 clicks**, or **−0.997 to +1.106 per 1,000**. This describes the missing outcomes of those fixed impressions. An interval for future shoppers answers a different question. [Ding and Li, potential outcomes as missing data](https://doi.org/10.1214/18-STS645)

### Exact calibration on constructed outcomes

Fix 73 disagreement opportunities and independently draw one of 34 items on each. Give A contexts one potential click only under the model and B other contexts one only under the fixed rule. All remaining potential outcomes are zero. The logged success counts are independent binomials with sizes A and B and probability 1/34. The chance of observing neither is (33/34) raised to A+B. Whenever A differs from B, an empirical paired resampling interval necessarily misses the true difference on that event. This bounds its coverage from above without having to pick a block arrangement. Other assignment outcomes can also miss.

| Constructed successes A / B | True extra clicks | Chance of seeing neither | Maximum possible empirical coverage | Mean width of inverted interval, clicks |
|---|---:|---:|---:|---:|
| 0 / 0 | 0 | 100.0% | Bound inapplicable | 146.0 |
| 1 / 0 | 1 | 97.1% | 2.9% | 146.0 |
| 3 / 1 | 2 | 88.7% | 11.3% | 145.9 |
| 10 / 2 | 8 | 69.9% | 30.1% | 145.5 |
| 25 / 10 | 15 | 35.2% | 64.8% | 143.5 |
| 40 / 25 | 15 | 14.4% | 85.6% | 139.6 |

As a comparison, invert the binomial count distribution over possible totals 0–73 using a 0.0125 tail probability on each side of each arm. Combine endpoints by subtraction. If even 73 is rejected on the upper tail, conservatively retain that boundary. The union bound gives at least 95% joint coverage under the stated thinning model. Enumerating all outcome pairs in these six settings yields 99.99–100% coverage to two decimals. The price is width, nearly the entire 146-click range. These are known-answer calculations, separate from the ZOZO outcomes. Repeated shoppers, changing context after an earlier exposure or dependent assignments can invalidate the thinning model in field data. The example motivates reporting support and width together. It does not establish a universally preferable interval. [Off-policy confidence sequences](https://proceedings.mlr.press/v139/karampatziakis21a.html)

## A deployed reference for the estimator

ZOZO actually ran uniform recommendations. This gives one policy whose observed click rate can be compared with an estimate from different traffic. Following a [separately frozen design](ONLINE_REFERENCE.md), use the men's Thompson-sampling log for the same position and UTC window to estimate the uniform policy, then compare it with the observed Uniform Random arm. Both arms are measured with sampling uncertainty. Resample corresponding time blocks together to preserve shared calendar variation. This uses the multiple-policy design of the [ZOZO paper](https://arxiv.org/abs/2008.07146).

| Uniform target value | Clicks per 1,000 | Difference from deployed reference (95% block interval) |
|---|---:|---:|
| Directly observed on uniform traffic | 5.50 | Reference |
| IPS on Thompson-sampling traffic | 5.27 | −0.23 (−1.35 to +0.91) |
| SNIPS on Thompson-sampling traffic | 5.02 | −0.48 (−1.90 to +1.00) |

The source contains 574,240 held-out displays and covers all 34 items. Its maximum weight is 5,882.35 and its Kish effective sample size is only 1,414.28. Both gap intervals include zero. The comparison can detect discrepancies for a known deployed policy, subject to comparable contexts, support and slate effects. Its precision is limited. The browsing policy itself has never been live-tested in this study.

## Reproduce the evidence

Run `make verify-all` to refit all models, reconstruct the results, validate the deployed reference, check the exact calibration, run desktop and mobile interactions and recount 394,370 held-out choices in an independent standard-library implementation. The [CPU benchmark](INFERENCE.md) tests exact replay with a faster batch-scoring path. The [trial brief](TRIAL_DESIGN.md) translates the measured reach into a prospective decision. All campaign and reference inputs are from ZOZO Research's Open Bandit Dataset v1.0, filtered to position 1 and aggregated here. [Data release](https://research.zozo.com/data.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
