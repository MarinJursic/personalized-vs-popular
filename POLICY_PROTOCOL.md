# Secondary policy-learning protocol

Recorded after the previous results on the three Uniform Random storefronts and before training this learner or opening the women's Thompson-sampling log. The original men's decision remains primary. The three random-log tests are retrospective development benchmarks. The separate women's logger is an untouched evaluation of a fixed policy on different traffic during the same dates.

## Training and model selection

Within each campaign use the existing half-open UTC dates, catalog and left slot. Fit a click regression with the original browsing features and fixed L2 penalty 100 on day one to predict day two, then on days one and two to predict day three. These forward-only predictions and the known propensities produce one doubly robust action-value vector per training example on days two and three. Average the vectors within three predefined groups of pre-impression history: zero, one, or at least two positively scored items. Also fit a pooled, history-blind policy from the same vectors. A group absent from training uses the pooled scores.

Use the original highest-training-CTR item from all three training days. Put 90% of the anchor policy's mass on that item and spread the remaining 10% uniformly across the entire catalog. Maximize the group mean estimated reward minus temperature times KL divergence to that anchor. Consider temperatures 0.0025, 0.01 and 0.04 in click-probability units, plus the anchor itself (infinite temperature). Both learned policies choose their own temperature by largest validation DR value, using a common reward regression fitted on all three training days. Exact ties favor the larger temperature. No test outcome enters model selection, nuisance fitting, preprocessing, or the anchor. Publish the entire validation path and selected policy tables.

## Evaluation

Compare the selected contextual policy with global fixed, the selected pooled ablation, the previously frozen logistic ranker, uniform and the anchor. Use a common training-only nuisance model for all test policies. Primary secondary-study contrast: contextual minus pooled by DR, in clicks per 1,000. Report each policy's IPS, SNIPS, DR, Kish ESS and maximum weight, plus paired DR/IPS/SNIPS contrasts against pooled and global. Jointly resample 18 four-hour blocks 10,000 times with seed 20261208. Publish the realized mean KL and the change in action distribution by group. No clipping, no retuning on a low-support slice, and no pooling across campaigns.

For the previously unused women's Thompson-sampling log use the same test dates and position, pinned source bytes, catalog and recorded action probabilities. Reuse the women's policies fitted and selected entirely on Uniform Random traffic. Report the same outcomes and support diagnostics. Treat this as a second logged-policy estimate, with the original availability and neighboring-slot assumptions. It is not a live test of the learned policy. Record any invalid logging values or unsupported actions explicitly.

## Mathematical checks

Derive the simplex optimum, its exact objective-gap identity, and the conditional expectation of the DR score. Test the optimizer against an independent simplex grid, the analytic log-partition gradient against finite differences, and the contrast estimator against a fully enumerated nonuniform logging design. Test isolation of the chronological training folds and stability at extreme scores. Include a known-answer setting in which context changes the optimal policy. Constructed rewards are confined to tests.

[ZOZO data release](https://research.zozo.com/data.html) · [Dudík, Langford and Li](https://arxiv.org/abs/1103.4601) · [Peters, Mülling and Altun](https://publications.ri.cmu.edu/relative-entropy-policy-search)
