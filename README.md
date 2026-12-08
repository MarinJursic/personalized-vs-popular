# Personalized vs. popular

Would showing a shopper an item based on their browsing history get more clicks than showing everyone the same popular item?

**I would keep the popular item on the men’s storefront.** The model changed 73 of 64,214 picks. On those 73 displays, ZOZO showed the model’s pick twice and the popular pick nine times. None of those eleven displays got a click. There’s too little evidence to switch.

[![A browsing input moves a different item into first place. The folded chart opens to show each item’s change in rank.](docs/showcase.webp)](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.1.0/showcase.mp4)

[Download the interactive explorer](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.1.0/explorer.html) · [Download the 10-second MP4](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.1.0/showcase.mp4)

## What the experiment showed

ZOZOTOWN randomly displayed items in November 2019. I used the leftmost recommendation slot and held out the last three days. These are estimated clicks per 1,000 displays on the men’s storefront.

| How the item was picked | Clicks per 1,000 | 95% interval |
|---|---:|---:|
| Pick an item at random | 5.50 | 4.35 to 6.59 |
| Always show item 23 (highest training click rate) | 6.88 | 2.00 to 12.31 |
| Score all 34 items using the shopper’s browsing history | 6.88 | 2.00 to 12.31 |

The estimated difference was **0.00 extra clicks per 1,000**. All 13 matched clicks came from displays where the rules agreed. Adjusting for how often each item appeared gave **+0.033** extra clicks per 1,000, with a 95% interval from **−0.004 to +0.100**.

On the women’s storefront, I tested a separate model that learned a rule for each browsing-history group. Across 1,125,891 held-out displays from a different logging policy, its estimated gain over one shared rule was **−0.003 clicks per 1,000** (95% interval **−0.031 to +0.019**). Both a small gain and a small loss fit the data. [Policy-learning study](POLICY_LEARNING.md)

## How it works

```text
Randomized displays with a recorded chance of showing each item
  |
  +-- Nov 24–26  Train a fixed rule and a browsing model
  +-- Nov 27     Choose the model settings
  +-- Nov 28–30  Compare both picks on the same held-out displays
                    |
                    +-- Recorded chance + observed click -> estimated clicks
                    +-- Fitted model + browsing history  -> ranked items
```

In **Driver and Effect Explorer**, each strand is one anonymous item. Choose a browsing history to change the ranking, then unfold the chart to follow the new first pick. The examples show model predictions. The table above measures the decision across all held-out displays.

## Run locally

Run `make serve` and open [localhost:8000](http://localhost:8000). Python 3 and Make are enough to explore the results. The downloadable HTML also opens offline.

Run `make verify-all` to refit the models and check the interface. It needs Python 3.9–3.12, NumPy (installed by Make), Node 20+, npm, Chrome, curl and about 5.5 GB for the original inputs. [Full study and reproduction details](PRIMARY_STUDY.md) · [Release v1.1.0](https://github.com/MarinJursic/personalized-vs-popular/releases/tag/v1.1.0)

## Sources

ZOZO Research ran the original experiment. I used the Open Bandit Dataset under CC BY 4.0 and worked with OpenAI Codex on the implementation, tests, analysis and writing. The outcome was a click on one slot at one retailer.

- [ZOZO Research’s dataset description](https://research.zozo.com/data.html)
- [Saito et al., *Open Bandit Dataset and Pipeline*](https://arxiv.org/abs/2008.07146)
- [Dudík et al., *Doubly Robust Policy Evaluation and Learning*](https://arxiv.org/abs/1103.4601)
- [Code license](LICENSE) · [Data attribution](NOTICE.md)
