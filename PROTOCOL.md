# Driver and Effect Explorer experiment protocol

Frozen before test scoring. The decision is whether to use prior shopper–item clicks to select the first recommendation or show every shopper one item learned from training. The estimand is the expected click difference per 1,000 left-position impressions with the test-period context mix and historical surrounding slate.

## Population and chronology

Use only the full ZOZOTOWN Uniform Random men's campaign, raw position 1 (left). The campaign concerns men's merchandise. Shopper gender is unspecified. The catalog is the 34 item IDs in the campaign's item_context.csv. Require those same IDs to have support in each split, and check every recorded position probability against 1/34. The release gives a campaign catalog, without a per-impression inventory mask. Assume these 34 items were eligible throughout and that replacing the left item leaves the response mechanism for that position comparable under the historical slate. Do not extrapolate to a different placement, slate design or merchant.

Split on the logged UTC timestamp with half-open calendar boundaries. Train on 2019-11-24 through 26, validate on the 27th, test on the 28th through 30th. Keep all identical timestamps together. The only history inputs are the released, pre-impression affinity scores induced by past clicks. No reconstructed histories, random splits, user identifiers, user-feature hashes, future item popularity, or test-fitted transforms. The index, position, outcome and propensity are excluded from predictors. The displayed action identifies the candidate whose click was observed during fitting.

## Policies and locked selection

1. Uniform gives probability 1/34 to each candidate.
2. Global fixed always picks the highest empirical training click rate, breaking ties by lowest item ID.
3. Browsing model fits a penalized logistic regression on displayed training items. Its logit has a common intercept, one offset per item, a shared coefficient on log(1 + candidate affinity), and one offset per item when any catalog affinity is positive. Fit the common intercept unpenalized. The other coefficients have the same L2 penalty. Use as-is transforms with fixed zero threshold. Fit penalties 1, 10 and 100 (loss summed over training impressions). Choose the lowest logged-action validation log loss, breaking exact ties toward the larger penalty. Freeze those training coefficients without refitting. Recommend the item with highest predicted probability, lowest ID on a tie.
4. Fit an item-only logistic model under the same training and validation procedure as the ablation. Separately rerank the full model with all affinity scores set to zero to isolate changes caused by its history inputs. Group test impressions by count of positive affinity scores (0, 1, 2+) and tabulate the most common recommendation changes by frequency. These are descriptive model associations.

## Estimation and uncertainty

On the same test rows, use w = target probability of the logged action / recorded propensity. IPS = mean(w × click). SNIPS = sum(w × click) / sum(w). Report each times 1,000, paired differences from global fixed and browsing minus ablation. Report denominator, positive weights, matched clicks, weight mass and Kish ESS = sum(w)^2 / sum(w^2). Uniform IPS must reproduce the observed click rate and have ESS equal to the full test size.

For the primary 95% percentile interval, resample the 18 contiguous nonoverlapping four-hour UTC blocks of the test window with replacement 10,000 times, seed 20261208. Recompute weighted ratios and differences from the same sampled blocks for all policies; sum numerators and denominators before division. Show the paired primary contrast also at two and eight hours (36 and 9 blocks). This retains within-block dependence and changing impression volume. Independence across blocks and applicability beyond these three days are uncertain. Intervals condition on trained policies. Report discordant matched clicks because only disagreements can contribute to the paired IPS difference. Flag sparse support below 20 matched clicks (policy or disagreement side), inconsistent estimator directions, or intervals that cross or touch zero. If all observed block differences are zero, label the empirical interval degenerate and do not infer equality.

A positive primary interval supports a prospective online test, a negative interval favors retaining the fixed item, and an interval including zero provides no demonstrated gain. Sparse disagreement support or disagreement across robustness checks qualifies that decision. The outcome is a historical offline click estimate. No revenue, purchase or client performance claim follows.

## Data release

ZOZO Research, Open Bandit Dataset v1.0, release revision 90a1283aecd19026caf15a0840af1176a41f6a76, CC BY 4.0. Saito, Aihara, Matsutani and Narita, *Open Bandit Dataset and Pipeline* (2021). The small official sample is reserved for an ingestion smoke test. Synthetic fixtures serve estimator tests only.

[Dataset release](https://research.zozo.com/data.html) · [Pinned files](https://huggingface.co/datasets/zozonext/open-bandit/tree/90a1283aecd19026caf15a0840af1176a41f6a76/random/men) · [Paper](https://arxiv.org/abs/2008.07146) · [License](https://creativecommons.org/licenses/by/4.0/)
