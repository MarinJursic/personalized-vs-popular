"""Off-policy values and paired time-block resampling."""
import numpy as np


def weights(target, propensity):
    target, propensity = np.asarray(target), np.asarray(propensity)
    if (not np.isfinite(target).all() or not np.isfinite(propensity).all() or
            (target < 0).any() or (target > 1).any() or (propensity <= 0).any() or (propensity > 1).any()):
        raise ValueError("Invalid target or logging probability")
    return target / propensity


def values(w, click):
    mass = w.sum()
    if mass <= 0:
        raise ValueError("Policy has no support on these observations")
    reward = w @ click
    return {"ips": float(1000*reward/len(w)), "snips": float(1000*reward/mass),
            "matches": int(np.count_nonzero(w)), "matched_clicks": int(click[w > 0].sum()),
            "weight_mass": float(mass), "ess": float(mass**2 / (w @ w))}


def block_multiplicities(n_blocks, repeats, seed):
    rng = np.random.default_rng(seed)
    return rng.multinomial(n_blocks, np.full(n_blocks, 1/n_blocks), size=repeats)


def block_bootstrap(weight_matrix, clicks, block, n_blocks, repeats=10000, seed=20261208):
    """Draw blocks once per replicate. Preserve hour gaps and paired observations."""
    block = np.asarray(block)
    if len(block) != len(clicks) or (block < 0).any() or (block >= n_blocks).any():
        raise ValueError("Invalid block assignment")
    count = np.bincount(block, minlength=n_blocks)
    mass = np.column_stack([np.bincount(block, weights=w, minlength=n_blocks) for w in weight_matrix.T])
    rewards = np.column_stack([np.bincount(block, weights=w*clicks, minlength=n_blocks)
                               for w in weight_matrix.T])
    draws = block_multiplicities(n_blocks, repeats, seed)
    population, support = draws @ count, draws @ mass
    if (population == 0).any() or (support == 0).any():
        raise ValueError("Undefined policy estimate in a block replicate")
    numerator = 1000*(draws @ rewards)
    return {"ips": numerator / population[:, None], "snips": numerator / support}


def interval(draws):
    return [float(v) for v in np.percentile(draws, (2.5, 97.5))]
