"""Finite-context potential-outcome bounds and a separate controlled coverage benchmark."""
from functools import lru_cache
from math import comb, fsum


def compatible_bounds(n, counts):
    """Sharp extrema over all completions of the missing two binary outcomes."""
    d = counts["impressions"]
    a, b = counts["first_matches"], counts["second_matches"]
    x, y = counts["first_clicks"], counts["second_clicks"]
    if not (0 <= x <= a and 0 <= y <= b and a+b <= d <= n and n > 0):
        raise ValueError("Invalid disagreement counts")
    return [1000*(x-y-(d-b))/n, 1000*(x-y+(d-a))/n]


@lru_cache(maxsize=None)
def thinning(n, p):
    """Probability of each observed success count for n fixed potential successes."""
    return tuple(comb(n, k)*p**k*(1-p)**(n-k) for k in range(n+1))


@lru_cache(maxsize=None)
def count_interval(observed, opportunities, p, alpha=0.05):
    # Four one-sided tails across two counts. Bonferroni needs no between-arm independence.
    compatible = []
    for possible in range(observed, opportunities+1):
        pmf = thinning(possible, p)
        if min(fsum(pmf[:observed+1]), fsum(pmf[observed:])) >= alpha/4:
            compatible.append(possible)
    # An extreme upper-tail count can reject even M = opportunities. Closing
    # the interval at that boundary enlarges the inverted set conservatively.
    if not compatible:
        return (opportunities, opportunities)
    return (min(compatible), max(compatible))


def calibration():
    opportunities, p = 73, 1/34
    rows = []
    for a, b in [(0, 0), (1, 0), (3, 1), (10, 2), (25, 10), (40, 25)]:
        covered, widths = [], []
        for i, pi in enumerate(thinning(a, p)):
            lo_a, hi_a = count_interval(i, opportunities, p)
            for j, pj in enumerate(thinning(b, p)):
                lo_b, hi_b = count_interval(j, opportunities, p)
                widths.append(pi*pj*(hi_a-lo_b - (lo_a-hi_b)))
                if lo_a-hi_b <= a-b <= hi_a-lo_b:
                    covered.append(pi*pj)
        zero = (1-p)**(a+b)
        rows.append({"model_only_successes": a, "fixed_only_successes": b,
                     "true_click_difference": a-b, "probability_zero_observed": zero,
                     "resampling_coverage_upper_bound": 1-zero if a != b else None,
                     "mean_inverted_interval_width_clicks": fsum(widths),
                     "inverted_count_interval_coverage": fsum(covered)})
    return {"kind": "Exact enumeration under a controlled assignment model",
            "opportunities": opportunities, "items": 34, "scenarios": rows}
