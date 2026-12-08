# Decision brief for the first recommendation

**Current decision.** Keep the training-selected fixed item for the men's storefront. The same choice appeared under both rules on 64,141 of 64,214 held-out impressions. Of the 73 differences, historical randomization actually showed the browsing choice twice and the fixed choice nine times. All 11 went unclicked.

## Decide whether a trial is worth the traffic

At the historical reach of 73/64,214, one million comparable impressions would contain about 1,137 changed choices. Equal allocation would give about 568 exposures per arm. To deliver a specified gain across all first-slot impressions, the absolute click-rate increase on changed choices must equal the overall gain per impression divided by reach.

| Illustrative minimum gain per 1,000 overall | Required increase on changed choices |
|---:|---:|
| 0.05 | 4.40 percentage points |
| 0.10 | 8.80 percentage points |
| 0.25 | 21.99 percentage points |
| 1.50 | Above the 1.14-per-1,000 binary ceiling at this reach |

These are scenarios. The retailer would supply the smallest worthwhile gain, using the cost of serving and maintaining the model and the value it places on a first-slot click. The interactive explorer accepts a different target. A rollout decision involving purchases needs a separately measured purchase outcome.

## Proposed experiment

1. **Measure reach in shadow first.** For each shopper's first eligible impression in the study, record both frozen policies' picks, the catalog and inventory version, and which two neighboring items would be shown. Exclude a comparison before assignment if either pick is unavailable or conflicts with those neighboring items. Tabulate exclusions and count all eligible shoppers, including agreements. The historical estimate is impression-based. Use the newly measured first-impression reach to size this design.
2. **Randomize the disagreements.** On the first eligible impression, before display, allocate shoppers whose two picks differ 1:1 between the browsing and fixed pick. Keep neighbors, layout and attribution window identical. Record allocated and displayed item separately, exposure completion and the binary click outcome. Use a stable experiment ID and one row per eligible shopper. Count assignment failures in the assigned arm.
3. **Set the analysis in advance.** The primary metric is the assigned-arm difference in clicked first impressions among triggered shoppers. Multiply by their share among all eligible first impressions for the overall effect. Use shopper-level uncertainty jointly for trigger share and both arm means. Predefine randomization-balance and delivery checks, maximum tolerated latency and click harm, exclusion rules, test duration and the decision owner. Power the triggered comparison using a blinded baseline and the owner's worthwhile difference. The historical 11 matching displays cannot supply a stable baseline.
4. **Decide.** Advance only if the predeclared lower confidence bound exceeds the worthwhile overall gain with guardrails met. Retain the fixed rule if the upper bound falls below that threshold. Otherwise retain the current rule while labeling the decision unresolved. Publish the traffic denominator, both intervals, failures and the decision regardless of sign.

The trial would estimate a first-eligible-impression effect. Long-run repeat visits, inventory shifts and changing browsing histories need a separate persistent-assignment experiment. The available data cover one platform in November 2019. [ZOZO release](https://research.zozo.com/data.html) · [Microsoft Research on triggered analysis and dilution](https://www.microsoft.com/en-us/research/articles/patterns-of-trustworthy-experimentation-post-experiment-stage/)
