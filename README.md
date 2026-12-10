# Personalized vs. popular

A clothing store has room to recommend one item. Should everyone see the same popular item, or should the store choose one based on what each shopper browsed? This explorer compares both rules using clicks from a real ZOZOTOWN experiment.

[![Two illustrated product picks in the fullscreen explorer. An ivory jacket stays on the left while the browsing model selects a rust backpack on the right.](docs/readme-explorer.jpg)](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.3.0/explorer.html)

[Download the offline explorer](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.3.0/explorer.html) · [Download the trial gate](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.3.0/trial-gate.html) · [Release v1.3.0](https://github.com/MarinJursic/personalized-vs-popular/releases/tag/v1.3.0)

The trial gate asks whether a proposed change is worth testing. Given how rarely the two rules disagreed on the men’s storefront, an assumed increase from 1% to 3% on changed displays would yield about **0.023 extra clicks per 1,000 overall**. At the example target of 0.1, the gate recommends keeping the current item.

## Try it

Open the downloaded explorer in a browser. Choose the backpack, sneaker, or cap along the bottom to change the browsing history. The left pick stays fixed. The right pick follows the model. The slashed circle clears history. Use the top-right controls to show labels or enter fullscreen. Open **Study results** with the info button to see the click estimates and all 34 ranks.

In the trial gate, choose a ZOZOTOWN storefront or import paired picks from your own store. Set a traffic budget and the smallest gain worth pursuing. **Read test results** uses assigned shopper and click counts from a completed A/B test to assess whether the evidence supports switching. [Trial gate guide](ROLLOUT_GATE.md)

## What the results show

I would keep the popular item on the men’s storefront. ZOZOTOWN randomly displayed items in November 2019. I evaluated the leftmost recommendation slot on the last three days. The table shows estimated clicks per 1,000 displays.

| How the item was picked | Clicks per 1,000 | 95% interval |
|---|---:|---:|
| Pick an item at random | 5.50 | 4.35 to 6.59 |
| Always show item 23 (highest training click rate) | 6.88 | 2.00 to 12.31 |
| Score all 34 items using the shopper’s browsing history | 6.88 | 2.00 to 12.31 |

The model changed **73 of 64,214** picks. On those 73 displays, the store showed the model’s pick twice and the popular pick nine times. None of those eleven displays got a click. The main estimate was **0.00 extra clicks per 1,000**. A self-normalized estimate gave **+0.033** extra clicks per 1,000, with a 95% interval from **−0.004 to +0.100**. There’s too little evidence to switch.

A separate model learned a rule for each browsing-history group on the women’s storefront. Across 1,125,891 held-out displays from a different logging policy, the difference compared with one shared rule was **−0.003 clicks per 1,000** (95% interval **−0.031 to +0.019**). Both a small gain and a small loss fit the data. [Policy-learning study](POLICY_LEARNING.md)

## How it works

~~~text
ZOZOTOWN randomized first-position displays
  |-- Nov 24–26  --> fit the fixed and browsing rules
  |-- Nov 27     --> choose model settings
  '-- Nov 28–30  --> compare the frozen rules on held-out displays

Frozen rules --> compare their picks --> count how often the picks differ
Logged item + recorded display probability + click --> estimate click rates
~~~

The products illustrate anonymous item IDs. The example changes the model’s ranking. The held-out display records supply the click estimates. [Full study, equations and results](PRIMARY_STUDY.md) · [Protocol recorded before scoring](PROTOCOL.md)

## Run locally

Use Python 3 and Make. After starting the server, open [the explorer](http://localhost:8000) or [the trial gate](http://localhost:8000/gate.html).

~~~sh
make serve
~~~

Run `make verify-all` to refit the models and check the interface. Full verification requires Python 3.9–3.12, Node 20+, npm, Chrome, curl and about 5.5 GB for the original inputs. Make installs NumPy. [Reproduction and verification commands](PRIMARY_STUDY.md#reproduce-and-verify)

## Sources

- **ZOZOTOWN experiment.** ZOZO Research released randomized recommendations with clicks and recorded display probabilities under CC BY 4.0. [Data description](https://research.zozo.com/data.html) · [Saito et al., Open Bandit Dataset and Pipeline](https://arxiv.org/abs/2008.07146)
- **Policy evaluation.** The follow-up analysis uses doubly robust estimation to combine click predictions with corrections from the recorded outcomes. [Dudík et al., Doubly Robust Policy Evaluation and Learning](https://arxiv.org/abs/1103.4601)
- **A/B test design.** The trial gate uses the share of shoppers whose item would change to plan the test. [Microsoft Research on triggered analysis](https://www.microsoft.com/en-us/research/articles/patterns-of-trustworthy-experimentation-post-experiment-stage/)

The measured outcome was a click on one slot at one retailer. Development and analysis used Codex. [Dataset credits and rights](NOTICE.md) · [Code license](LICENSE) · [Citation](CITATION.cff)
