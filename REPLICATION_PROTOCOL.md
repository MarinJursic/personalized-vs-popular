# Does the same decision hold in two other storefronts?

This extension was designed after the men's result and before examining outcomes from the other two campaigns. The original men's comparison and decision stay in the primary report. These replications test whether the same learning procedure changes choices and earns incremental clicks when fitted locally. The item IDs, fitted coefficients and fixed comparator are local to each storefront.

## Campaign replications

Include both remaining Uniform Random campaigns, women and all (the general storefront), from release 90a1283aecd19026caf15a0840af1176a41f6a76. Use every eligible raw position 1 row. Verify each file, the campaign catalog, affinity alignment and the recorded probability against 1/catalog size. Use every campaign regardless of result. Report failures or deviations. Replicate the original half-open UTC train/validation/test dates, model family, fixed item rule, validation loss and L2 grid, tie handling, IPS, SNIPS and paired 18-block interval with its original seed. Fit models independently within campaigns. Export uniform, global, browsing and ablation values, effective sample sizes, model choices, disagreement counts and matched clicks. Show all three campaigns side by side. These are descriptive replications on the same merchant and week. Do not pool campaigns or declare a winner from the most favorable interval.

Primary replication question: does the browsing policy show a positive incremental IPS interval with at least 20 matching clicks on each side of its disagreements, consistent direction under SNIPS and the 2/8-hour block checks? Also report the reach of the policy (disagreement share), and whether the history ablation explains the changes. A negative or unresolved comparison is informative. Include diagnostic uncertainty even where the predefined evidence rule is unmet.

## What can a zero-click comparison establish?

For each campaign, derive the range of realized differences compatible with the observed binary outcomes on the test impressions, fixing both policies, contexts and neighboring-slot response. On disagreements, a display of one candidate reveals its outcome only. Unobserved candidate outcomes may be zero or one. Agreements cancel exactly. Report the resulting finite-sample identification bounds per 1,000 alongside the sampling intervals. These bounds describe missing potential outcomes on this finite log. They do not predict a future population.

Separately use a controlled assignment benchmark with 73 disagreement contexts, 34 equiprobable items, and fixed binary potential rewards. For the schedules (model-only successes, fixed-only successes) = (0,0), (1,0), (3,1), (10,2), (25,10) and (40,25), use disjoint sets of success contexts, so the two logged success counts are independent binomials. Compute the exact probability that neither success is observed and the resulting upper bound on the coverage of the empirical paired resampling interval for nonzero differences. Compare with coverage of an interval obtained by separately inverting the binomial thinning law for each unknown success count and combining Bonferroni endpoints. Enumerate outcomes under the assignment model. No simulated reward enters the campaign results. State which independence assumptions would be necessary to transport this calibration to a historical log.

## Decision handoff

For the primary campaign, convert a reader-specified minimum worthwhile overall gain (clicks per 1,000) into a required absolute change in click probability among disagreements. Show the observed reach, a binary-outcome ceiling and equal-arm exposure per million comparable impressions. Treat each proposed gain as a scenario. Do not imply that the retailer supplied a target or observed the gain.

[Original protocol](PROTOCOL.md) · [Data release and field definitions](https://huggingface.co/datasets/zozonext/open-bandit) · [ZOZO experiment](https://arxiv.org/abs/2008.07146)
