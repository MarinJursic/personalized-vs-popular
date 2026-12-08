# Does an exact shortcut reduce scoring cost?

The general storefront raised a serving question. Nearly every context has no prior clicks, yet a dense ranker scores every item for every impression. For a frozen model, all-zero inputs always select the same item. Cache that one decision and run the original dense scoring function only on rows with a positive affinity. This changes neither the learned objective nor the available features.

## Benchmark specified before timing

Compare NumPy's vectorized dense argmax (the original inference path) against the zero-history shortcut. Include detection and gathering nonzero rows in the shortcut timer. Cache the one default once per fitted model. Score every held-out row in original file order for each of the three locally fitted browsing models. Test two batch sizes, 256 and 4,096. Warm each implementation once, then time eight paired passes with alternating order. Report the median of the eight paired ratios, individual durations and exact recommendation equality. Keep input parsing, training and disk reads outside both timers. Log runtime versions, CPU and thread settings. Use one numerical-library thread. Time the entire pass using a monotonic clock. No tuning to a measured batch size or machine.

The benchmark measures batched CPU rank selection over resident dense arrays. Live request latency also includes feature retrieval, transport and concurrency. The correctness argument requires nonnegative affinities and the same catalog and tie-breaking as fitting. Empty arrays, all-zero histories, mixed histories and competing tied candidates must preserve the dense result.

## Measured result

On an Apple M5 Pro with NumPy 1.26.4 and Python 3.9.6, both paths returned identical item IDs on all 394,370 held-out impressions. Times below are medians for an entire campaign pass. Speedup is the median paired ratio, which can differ from the ratio of the two medians.

| Storefront | Batch size | Dense, ms | Shortcut, ms | Paired speedup |
|---|---:|---:|---:|---:|
| Men | 256 | 7.77 | 3.20 | 2.43× |
| Men | 4,096 | 5.79 | 0.94 | 6.33× |
| Women | 256 | 20.06 | 7.20 | 2.80× |
| Women | 4,096 | 16.34 | 2.64 | 6.25× |
| General | 256 | 53.43 | 12.47 | 4.29× |
| General | 4,096 | 46.09 | 4.80 | 9.52× |

Run `make benchmark` for fresh timing on your own machine. It writes ignored `.data/local-inference-run.json`. The [reference run](docs/inference-run.json) records all 96 timed passes and a digest per result vector. The full evaluation verifies the digest against choices from the unrounded training coefficients. With dense histories or a small catalog, scanning and gathering can outweigh the arithmetic saved. The measured speedups apply to these arrays and this machine.
