# Changelog

## v1.3.0 · December 10, 2026

The explorer opens on two illustrated product picks in a fullscreen stage. The browsing-history thumbnails change the fitted model’s pick. The info control opens the study results and the detailed rank chart. The README links a static still to the offline scene.

## v1.2.1 · December 10, 2026

Removes the showcase video and animated preview from the README and release package. The written shopping example links directly to the interactive explorer.

## v1.2.0 · December 9, 2026

Adds an offline recommendation trial gate with local import of paired picks, a traffic and power check, and a readout that turns completed A/B results into a rollout decision. The ZOZOTOWN examples use measured disagreement rates. The planned click rates and the validation simulation use stated assumptions.

## v1.1.2 · December 8, 2026

The README film now follows a shopper who opens an orange backpack. Two illustrated recommendations show what changes when the store uses browsing history. The last scene explains why the historical clicks give too little evidence to switch.

## v1.1.1 · December 8, 2026

The README now follows one shopper through a 28-second narrated walkthrough, with optional English captions and a transcript. The study results include a dot for each of the 73 times the two rules chose different items.

## v1.1.0 · December 8, 2026

The explorer now opens on the ranking of all 34 men's storefront items. Choose a browsing history, unfold the chart and compare the two first picks. The measured study is available from the results button. The README includes the results and a ten-second recording of the interactive view. The research estimates and frozen policies are the same as v1.0.0.

## v1.0.0 · December 8, 2026

First tagged research release. The primary decision remains to keep the fixed first recommendation on the historical men's storefront.

- The original study estimates three recommendation rules on randomized traffic and traces which logged displays support the comparison. Two storefront replications, sharp missing-outcome bounds and a deployed uniform reference extend that analysis.
- Direct policy learning adds chronological doubly robust training scores, an exact KL-regularized simplex solution, history-blind and fixed-item comparisons, and separate evaluation on 1,125,891 previously unused women's first-position impressions.
- The [math note](POLICY_LEARNING.md) derives the optimizer and the DR bias identity. Known-answer enumeration, finite differences and a controlled simulation check the derivations.
- The release includes the offline dashboard, decision and research PDFs, learned-policy export, source package and SHA-256 checksums. The [verification workflow](.github/workflows/verify.yml) tests the software and runs full recomputation on version tags.

[Primary protocol](PROTOCOL.md) · [Storefront replication protocol](REPLICATION_PROTOCOL.md) · [Direct policy-learning protocol](POLICY_PROTOCOL.md)
