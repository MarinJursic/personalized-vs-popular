# Should browsing history choose the first item?

Driver and Effect Explorer · Independent analysis by Marin Jursic · December 2026

**Keep the fixed item for now.** Across 64,214 held-out impressions, a model using shoppers’ past clicks chose a different item only 73 times. On those 73 impressions, the historical experiment displayed the model’s pick twice and the fixed pick nine times. All 11 went unclicked. The other 62 displayed a third item.

## One slot, three ways to fill it

ZOZOTOWN’s men’s storefront displayed three recommendations in a row. This study asks which item to place on the left. The benchmark gives everyone the item with the highest training click rate, item 23. The alternative scores the same 34 items for each impression using the shopper’s past item clicks. A uniform random policy provides a check against the observed click rate.

ZOZO randomized which item appeared. That makes it possible to estimate each policy’s historical click rate from the displays that match its choices. For either deterministic policy a match counts 34 times, the inverse of its recorded display probability. The denominator is all 64,214 test impressions. [ZOZO experiment and data](https://arxiv.org/abs/2008.07146)

| Policy | Estimated clicks per 1,000 | 95% block interval | Effective sample size |
|---|---:|---:|---:|
| Uniform random | 5.50 | 4.35 to 6.59 | 64,214 |
| Global fixed item | 6.88 | 2.00 to 12.31 | 1,667 |
| Browsing model | 6.88 | 2.00 to 12.31 | 1,660 |

**The paired difference was 0.00 clicks per 1,000.** All 13 matched clicks for either policy occurred on impressions where both chose the same item. Subtract the policies’ weighted clicks on each impression and every difference is zero. Resampling four-hour blocks can only reproduce zeros. The resulting 0.00 to 0.00 interval leaves the effect on the changed choices unresolved.

## Who clicked, and which pick changed?

Under random recommendations, impressions with prior item clicks recorded 28 clicks in 1,672 displays (16.75 per 1,000). Impressions without that history recorded 325 in 62,542 (5.20 per 1,000). Shoppers arrived with different histories. This association can help predict a click while leaving the best item uncertain.

On 62,542 impressions, every affinity score was zero and the model picked item 23. On the 1,406 impressions with prior clicks on exactly one item, the model changed 46 picks. It chose item 27 on 23 of those impressions. The experiment displayed item 27 on none of those 23. Another 27 picks changed in the group with prior clicks on multiple items.

## How strong is the result?

Training used November 24–26, 2019. Validation on November 27 selected the penalty for the logistic click model. The November 28–30 test used the frozen policies. A separate model trained without browsing features also chose item 23 throughout. The affinities capture previous clicks, and their fitted coefficients describe associations.

| Browsing minus fixed item | Extra clicks per 1,000 | Paired 95% block interval |
|---|---:|---:|
| Inverse propensity weighting (primary) | 0.000 | 0.000 to 0.000 |
| Self-normalized weighting (planned check) | +0.033 | −0.004 to +0.100 |
| Doubly robust, browsing reward model (follow-up) | +0.027 | −0.004 to +0.061 |
| Doubly robust, item-only reward model (follow-up) | +0.023 | −0.004 to +0.054 |

Self-normalizing changes the denominators because the policies had different numbers of matches. The exploratory doubly robust checks combine frozen click predictions with a correction from logged rewards. Both reuse the same test data, and both intervals span zero. All intervals resample the same 18 four-hour blocks across policies. Three test days provide limited information about longer-term changes. [Doubly robust evaluation](https://arxiv.org/abs/1103.4601)

## What would change the decision?

At the historical disagreement rate of 0.114%, even an extreme change from zero clicks to a click on every changed impression could move the overall rate by only 1.14 per 1,000. That ceiling applies to this mix of impressions. A retailer can compare it with its smallest worthwhile gain before spending traffic on a trial.

For a new trial, score both frozen policies before display and record both picks and the eligible inventory. Where the picks differ, randomize between them equally and hold the neighboring slots constant. Count all eligible impressions to measure how often this trigger fires. With stable eligibility and no spillovers, multiply the click-rate difference on triggered impressions by their share to estimate the full-traffic effect. Check assignment balance and inventory. Account for repeat shoppers in assignment and inference. Set the minimum worthwhile gain, sample size and stopping rule before collecting outcomes. This trial is a proposal. [Triggered experiment analysis](https://www.microsoft.com/en-us/research/articles/patterns-of-trustworthy-experimentation-post-experiment-stage/)

The measured outcome is a click on the historical left slot. The calculation assumes the 34 catalog items were available and that neighboring recommendations do not change the left-slot response. Inventory per impression and purchases are unavailable. Data from ZOZO Research’s Open Bandit Dataset v1.0, filtered to the men’s Uniform Random campaign and aggregated for this analysis. [Data release](https://research.zozo.com/data.html) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
