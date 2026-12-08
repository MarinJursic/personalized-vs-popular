# Does an exact shortcut reduce scoring cost?

The general storefront raised a serving question. Nearly every context has no prior clicks, yet a dense ranker scores every item for every impression. For a frozen model, all-zero inputs always select the same item. Cache that one decision and run the original dense scoring function only on rows with a positive affinity. This changes neither the learned objective nor the available features.

## Benchmark specified before timing

Compare NumPy's vectorized dense argmax (the original inference path) against the zero-history shortcut. Include detection and gathering nonzero rows in the shortcut timer. Cache the one default once per fitted model. Score every held-out row in original file order for each of the three locally fitted browsing models. Test two batch sizes, 256 and 4,096. Warm each implementation once, then time eight paired passes with alternating order. Report the median of the eight paired ratios, individual durations and exact recommendation equality. Keep input parsing, training and disk reads outside both timers. Log runtime versions, CPU and thread settings. Use one numerical-library thread. Time the entire pass using a monotonic clock. No tuning to a measured batch size or machine.

The benchmark measures batched CPU rank selection over resident dense arrays. Live request latency also includes feature retrieval, transport and concurrency. The correctness argument requires nonnegative affinities and the same catalog and tie-breaking as fitting. Empty arrays, all-zero histories, mixed histories and competing tied candidates must preserve the dense result.
