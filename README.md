# Personalized vs. popular

A clothing store has room to recommend one item. Should everyone see the same popular item, or should the store choose one based on what each shopper browsed?

## Use it to decide what to ship

The **Recommendation Trial Gate** checks whether a proposed change is worth testing with the traffic you have. Start with one of three real ZOZOTOWN examples or import pairs of picks from your own store. After a randomized test, enter the assigned shoppers and clicks to get a decision on whether the improvement is large enough to switch.

[Download the trial gate and open it in your browser](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.2.0/trial-gate.html) · [See the measured examples and the math](ROLLOUT_GATE.md)

For example, the two rules disagreed on 73 of 64,214 historical men’s displays. If the new rule raised clicks from 1% to 3% on those disagreements, the store would gain about **0.023 clicks per 1,000 overall**. At a hypothetical target of **0.1 per 1,000**, the tool says to keep the current item. Both click rates and the target are planning inputs.

## See the shopping example

Imagine you just looked at an orange backpack. One rule still recommends the popular blue shirt to everyone. The other uses your browsing history and recommends the backpack to you.

[![A shopper opens an orange backpack. The everyone-gets-the-same-item rule recommends a blue shirt. The browsing rule recommends the backpack.](docs/showcase.webp)](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.2.0/showcase.mp4)

[Download the 29-second film with sound](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.2.0/showcase.mp4) · [Try the explorer offline](https://github.com/MarinJursic/personalized-vs-popular/releases/download/v1.2.0/explorer.html)

The clothes illustrate two anonymous products. To try the same example in the explorer, choose **None**, then **Item 27** under browsing history. The popular pick stays at 23. The personalized pick changes from 23 to 27.

<details>
<summary>Read the narration</summary>

Imagine you just looked at this backpack. What should the shop show you next? If everyone gets the popular item, you see this blue shirt. If the shop uses what you browsed, you see the orange backpack instead. Would that earn more clicks? These products are examples. We checked real clicks from a clothing store. The two rules usually agreed. When they differed, shoppers saw one of their picks only eleven times. None of those eleven got a click. That's too little evidence to switch. We'd keep the popular item for now.

</details>

I trained a model to pick from 34 items and checked its choices against clicks from a real ZOZOTOWN experiment. A retailer could use this approach to decide whether to test personalization with shoppers.

**I would keep the popular item on the men’s storefront.** The model changed 73 of 64,214 picks. On those 73 displays, the store showed the model’s pick twice and the popular pick nine times. None of those eleven displays got a click. There’s too little evidence to switch.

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

Run `make serve` and open [the trial gate](http://localhost:8000/gate.html) or [the recommendation explorer](http://localhost:8000). Python 3 and Make are enough to explore the results. The downloadable HTML also opens offline.

Run `make verify-all` to refit the models and check the interface. It needs Python 3.9–3.12, NumPy (installed by Make), Node 20+, npm, Chrome, curl and about 5.5 GB for the original inputs. [Full study and reproduction details](PRIMARY_STUDY.md) · [Release v1.2.0](https://github.com/MarinJursic/personalized-vs-popular/releases/tag/v1.2.0)

## Sources

ZOZO Research ran the original experiment. I used the Open Bandit Dataset under CC BY 4.0 and worked with OpenAI Codex on the implementation, tests, analysis and writing. The outcome was a click on one slot at one retailer.

- [ZOZO Research’s dataset description](https://research.zozo.com/data.html)
- [Saito et al., *Open Bandit Dataset and Pipeline*](https://arxiv.org/abs/2008.07146)
- [Dudík et al., *Doubly Robust Policy Evaluation and Learning*](https://arxiv.org/abs/1103.4601)
- [Code license](LICENSE) · [Data attribution](NOTICE.md)
