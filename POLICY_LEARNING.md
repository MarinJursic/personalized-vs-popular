# Does learning the policy directly make browsing history more useful?

The original model tries to predict each item's clicks. This study instead learns the probabilities of displaying the items to maximize estimated click value. It asks whether learning a different distribution for each history group improves on fitting one distribution for everyone. On previously unused women's Thompson-sampling traffic, the estimated difference was **−0.003 clicks per 1,000**, with a paired 95% block interval of **−0.031 to +0.019**.

[Design frozen before fitting](https://github.com/MarinJursic/personalized-vs-popular/tree/df499e73de15ff9aed8a263cd9e799bf0f97abea) · [Measured policy tables, validation paths and estimates](dashboard/data/policy-study.json) · [Mathematical brief (PDF)](docs/policy-learning.pdf)

## From a single displayed item to a vector of training scores

Each impression records context $X$, displayed item $A$, its probability $e(A|X)$ and a binary click $R$. Write $q(x,a)=E[R|X=x,A=a]$. A stochastic policy $p(a|x)$ has value $V(p)=E_X[\sum_a p(a|X)q(X,a)]$ under consistency, positive support and comparable responses to surrounding items. The paper describes the logged position probabilities and limitations of evaluating one item at a time. [ZOZO study](https://arxiv.org/abs/2008.07146)

For each candidate, form a doubly robust training score with an earlier click regression $m$ and logging probabilities $b$.

$$
\Gamma_a=m(X,a)+\frac{\mathbf{1}\{A=a\}}{b(a|X)}[R-m(X,a)].
$$

Condition on $X$ and on fitted nuisance functions independent of this assignment. The expected residual correction is $(e/b)(q-m)$, so

$$
E[\Gamma_a|X]-q(X,a)=\left(1-\frac{e(a|X)}{b(a|X)}\right)\left(m(X,a)-q(X,a)\right).
$$

Either correct component makes the bias term vanish under the assumptions. Small logging probabilities can still make the residual extremely variable. A realized action score can lie outside [0,1]. It is an estimating score, while the fitted logistic predictions remain probabilities. [Dudík, Langford and Li](https://arxiv.org/abs/1103.4601)

For each storefront, the nuisance fit on November 24 scores November 25. The fit on November 24–25 scores November 26. The policy sees averages of these forward predictions and corrections. Derive a group from the number of items with positive pre-impression affinity (0, 1 or 2+). Let $s_g$ be the vector of mean action scores in group $g$. A pooled policy uses the same rows and one common score vector. The independently selected temperatures allow both the input grouping and regularization strength to affect the main contrast.

## A unique optimum on the probability simplex

Let $u$ be the uniform catalog distribution and $a_0$ the item with highest training click rate. Use the full-support anchor $h=0.9\delta_{a_0}+0.1u$. At positive temperature $t$, maximize the following objective separately for each group.

$$
J_g(p)=p^\top s_g-t\,D_{\rm KL}(p\Vert h),\qquad p_a\ge0,\quad \sum_a p_a=1.
$$

The derivative with a multiplier for the sum constraint is $s_{ga}-t(1+\log(p_a/h_a))-\lambda$. Setting it to zero and normalizing gives

$$
p^*_{ga}=\frac{h_a\exp(s_{ga}/t)}{Z_g},\qquad
Z_g=\sum_b h_b\exp(s_{gb}/t).
$$

Substitute $\log(p_a^*/h_a)=s_{ga}/t-\log Z_g$ into the objective. This yields an exact certificate for any candidate distribution $p$:

$$
J_g(p^*)-J_g(p)=t\,D_{\rm KL}(p\Vert p^*).
$$

The gap is nonnegative and vanishes only at the optimum. The optimal value is $F(s)=t\log Z$, whose gradient is the policy itself. The Hessian is $(\operatorname{diag}(p^*)-p^*p^{*\top})/t$. This categorical covariance is positive semidefinite and annihilates the all-ones vector. A common shift of all scores leaves the recommendation unchanged. For small $t$, small score differences can lead to concentrated policies. The implementation subtracts the largest score before exponentiation. An independent simplex grid checks the optimum, and central differences check both derivatives. This is a finite-action application of established relative-entropy regularization. [Relative Entropy Policy Search](https://publications.ri.cmu.edu/relative-entropy-policy-search)

Each learner chooses among $t=0.0025, 0.01, 0.04$ and the infinite-temperature anchor. Selection maximizes validation DR value on November 27, breaking exact ties toward the anchor or larger temperature. A single nuisance fit on November 24–26 scores both validation and test. Neither learner refits after selection. The published paths give all four validation scores. The downloadable policy tables retain 11 significant digits, including small positive action probabilities. Reproduction checks counts, labels and selections exactly. Different numerical libraries can round a fitted floating-point value differently. Table entries must agree within a relative tolerance of 2 × 10⁻¹⁰, with zero absolute tolerance. For summary floats the tolerance is the larger of 1.01 × 10⁻⁸ absolute and 10⁻¹² relative. The check reports every numerical difference. The estimates condition on the trained policies and three test days. They include no correction for multiple campaign comparisons.

## What the logs show

All differences below are contextual minus pooled in estimated clicks per 1,000, using DR. Both policies use the same test observations, reward predictions and 18 four-hour UTC blocks. Each of 10,000 bootstrap draws resamples the same blocks for both policies with its own denominators. Absolute IPS, SNIPS, DR, maximum weight, weight mass and Kish ESS are in the export.

| Storefront and logging policy | Test impressions | Selected temperature, contextual / pooled | Difference | Paired 95% interval |
|---|---:|---|---:|---:|
| Men · uniform | 64,214 | 0.01 / 0.01 | −0.085 | −0.159 to −0.006 |
| Women · uniform | 125,310 | 0.04 / anchor | +0.010 | −0.025 to +0.077 |
| General · uniform | 204,846 | anchor / 0.0025 | −0.174 | −0.320 to −0.030 |
| Women · Thompson sampling | 1,125,891 | frozen from women · uniform | −0.003 | −0.031 to +0.019 |

The three uniform-log cohorts were already studied before this extension. The fourth row uses a previously unopened file, the same dates, the same platform and the women's policies fitted on uniform traffic. It recorded all 46 catalog actions. The contextual policy's effective sample size was **6,940** and its maximum importance weight was **3,071**. Different traffic, repeated shoppers, slate composition and uncertain inventory limit transfer. A million logged impressions still leave the sign of this particular difference unresolved. The contextual-minus-global DR intervals also include zero in every cohort.

**A follow-up check isolates regularization.** After scoring the frozen comparison, we also evaluated the pooled scores at the contextual policy's selected temperature. On the general storefront both then returned the anchor on every impression. The difference became exactly zero, because the two probability tables were identical. The original −0.174 contrast there measures selection of different regularization strengths. The matched-temperature difference on the separate women's log was −0.009 (−0.034 to +0.011). This diagnostic was added after the main contrasts and did not change them.

![Paired off-policy gains on four traffic slices and bias under constructed nuisance-model errors](docs/policy-study.png)

## Does the algebra predict the error we see?

A separate constructed population has two contexts, three actions, nonuniform exposure and a target with true value **0.0944 clicks per impression**. Enumerating its 12 context/action/reward outcomes gives the exact expectation and variance of the DR score. We then drew 4,096 independent multinomial samples of 2,000 observations each, seed 20261208. The code fixes the target and both candidate nuisance models before sampling. The Monte Carlo standard error of a mean bias is its analytic sampling SD divided by 64.

| Reward model / logging model | Exact bias | Simulated bias | Exact SD | Simulated SD |
|---|---:|---:|---:|---:|
| Correct / correct | 0 | +0.000044 | 0.02069 | 0.02071 |
| Correct / uniform approximation | 0 | +0.000017 | 0.00368 | 0.00368 |
| Constant / correct | 0 | +0.000105 | 0.02112 | 0.02113 |
| Constant / uniform approximation | −0.039553 | −0.039523 | 0.00372 | 0.00371 |

The last row appears precise while its bias exceeds ten sampling standard deviations. This benchmark tests the product-bias identity under controlled independent assignments. The observed ZOZO analysis always uses the publisher's recorded action probabilities. [Calibration code](explorer/score_calibration.py) · [Estimator and optimizer tests](tests/test_policy_study.py)

## Reproduction and scope

Run `make learn` to refit the policies, stream the additional 2.91 GB pinned `bts/women/women.csv` in bounded batches and rebuild the offline dashboard. Run `make verify-all` to reproduce the project from the full release. The common item pool, absent per-impression inventory mask and possible neighboring-item effects remain assumptions. The women's additional log has 7,765,497 position records across the week. The evaluation uses left-position displays from November 28–30 UTC. Input hashes, retained counts and action support are in the [export](dashboard/data/policy-study.json). ZOZO Research conducted the experiment and released the data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Pinned files](https://huggingface.co/datasets/zozonext/open-bandit/tree/90a1283aecd19026caf15a0840af1176a41f6a76/bts/women)

The optional figure script uses Matplotlib 3.9.4. With it installed, run `python scripts/policy_figure.py` from the checkout to render the chart, two-page PDF and repository preview from the committed aggregate export.
