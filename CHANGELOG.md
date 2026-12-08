# Changelog

## v1.0.0 · December 8, 2026

First tagged research release. The primary decision remains to keep the fixed first recommendation on the historical men's storefront.

- The original study estimates three recommendation rules on randomized traffic and traces which logged displays support the comparison. Two storefront replications, sharp missing-outcome bounds and a deployed uniform reference extend that analysis.
- Direct policy learning adds chronological doubly robust training scores, an exact KL-regularized simplex solution, history-blind and fixed-item comparisons, and separate evaluation on 1,125,891 previously unused women's first-position impressions.
- The [math note](POLICY_LEARNING.md) derives the optimizer and the DR bias identity. Known-answer enumeration, finite differences and a controlled simulation check the derivations.
- The release includes the offline dashboard, decision and research PDFs, learned-policy export, source package and SHA-256 checksums. The [verification workflow](.github/workflows/verify.yml) tests the software and runs full recomputation on version tags.

[Primary protocol](PROTOCOL.md) · [Storefront replication protocol](REPLICATION_PROTOCOL.md) · [Direct policy-learning protocol](POLICY_PROTOCOL.md)
