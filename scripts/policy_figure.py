"""Rebuild the direct policy-learning figure, mathematical brief and repository preview."""

import json
import textwrap
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.backends.backend_pdf import PdfPages

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs"
DATA = json.loads((ROOT / "dashboard/data/policy-study.json").read_text())
INK, GREEN, MUTED = "#182c24", "#266a51", "#52655a"
ROWS = [
    *(v["evaluation"] for v in DATA["campaigns"].values()),
    DATA["separate_women"]["evaluation"],
]
LABELS = ["Men · uniform", "Women · uniform", "General · uniform", "Women · Thompson"]
plt.rcParams.update(
    {
        "font.family": "DejaVu Sans",
        "font.size": 9,
        "pdf.fonttype": 42,
        "axes.spines.top": False,
        "axes.spines.right": False,
        "text.color": INK,
    }
)


def contrasts(ax):
    ax.axvline(0, color="#849487", ls="--", lw=1)
    for y, row in enumerate(ROWS):
        r = row["contextual_minus"]["pooled"]["dr"]
        lo, hi = r["ci"]
        ax.hlines(y, lo, hi, color=GREEN, lw=2)
        ax.vlines([lo, hi], y - 0.075, y + 0.075, color=GREEN, lw=1)
        ax.scatter(r["difference"], y, color=GREEN, s=28, zorder=3)
    ax.set(
        yticks=range(4),
        yticklabels=LABELS,
        ylim=(3.45, -0.5),
        xlim=(-0.35, 0.105),
        xticks=[-0.3, -0.2, -0.1, 0, 0.1],
        xlabel="Extra clicks per 1,000 impressions",
    )
    ax.set_title("History-aware minus pooled", loc="left", fontweight="bold", pad=12)


def biases(ax):
    rows = DATA["constructed_calibration"]["rows"]
    for i, r in enumerate(rows):
        ax.plot(
            1000 * r["analytic_bias"],
            i,
            "|",
            ms=16,
            color=INK,
            mew=2.1,
            label="Analytic" if i == 0 else None,
        )
        ax.errorbar(
            1000 * r["monte_carlo_bias"],
            i + 0.10,
            xerr=1960 * r["bias_monte_carlo_se"],
            fmt="o",
            capsize=3,
            ms=4,
            color=GREEN,
            label="Simulated mean ± 1.96 MCSE" if i == 0 else None,
        )
    ax.set(
        yticks=range(4),
        yticklabels=["Both correct", "Reward correct", "Logger correct", "Both wrong"],
        ylim=(3.6, -0.6),
        xlim=(-44, 7),
        xlabel="Bias in clicks per 1,000",
    )
    ax.set_title("Known-answer calibration", loc="left", fontweight="bold", pad=12)
    ax.legend(loc="center left", frameon=False, fontsize=7.0)


def polish(ax):
    ax.spines["left"].set_visible(False)
    ax.spines["bottom"].set_color("#aab7ad")
    ax.tick_params(length=0, pad=4)


def page(pdf, title, kicker):
    fig = plt.figure(figsize=(8.27, 11.69), facecolor="white")
    fig.text(
        0.085,
        0.948,
        "Driver and Effect Explorer   /   Research methods   /   v1.0.0",
        fontsize=10,
        color=MUTED,
    )
    fig.text(0.085, 0.890, title, fontsize=24, fontfamily="DejaVu Serif", va="top")
    fig.text(0.085, 0.830, kicker, fontsize=10, color=MUTED, va="top")
    return fig


def body(fig, y, heading, content, width=91):
    fig.text(0.085, y, heading, fontsize=13.0, fontweight="bold", color=GREEN, va="top")
    fig.text(
        0.085,
        y - 0.032,
        textwrap.fill(content, width),
        fontsize=10.4,
        linespacing=1.48,
        va="top",
    )


def footer(fig, num):
    fig.text(
        0.085,
        0.054,
        "Marin Jursic · December 2026     Data from ZOZO Research, Open Bandit Dataset v1.0 (CC BY 4.0).",
        fontsize=8,
        color=MUTED,
    )
    fig.text(0.91, 0.054, str(num), fontsize=8, color=MUTED)


def main():
    fig, axes = plt.subplots(1, 2, figsize=(10.8, 3.8))
    fig.subplots_adjust(left=0.146, right=0.98, top=0.81, bottom=0.24, wspace=0.61)
    contrasts(axes[0])
    biases(axes[1])
    for ax in axes:
        polish(ax)
    fig.text(
        0.02,
        0.035,
        "Left panel uses paired four-hour block intervals. Right panel uses constructed rewards with a known policy value.",
        fontsize=8.5,
        color=MUTED,
    )
    fig.savefig(OUT / "policy-study.png", dpi=170)
    plt.close(fig)
    with PdfPages(
        OUT / "policy-learning.pdf",
        metadata={
            "Title": "Learning a first-slot recommendation policy",
            "Author": "Marin Jursic",
        },
    ) as pdf:
        fig = page(
            pdf,
            "Learning a first-slot policy",
            "Method and numerical checks · November 2019 ZOZOTOWN logs",
        )
        body(
            fig,
            0.763,
            "1. Estimate rewards for every candidate",
            "Only the displayed item has an observed click. Fit a logistic reward model on earlier days and add a correction for the displayed action using its recorded probability. Conditional bias factors as the product of two nuisance errors.",
        )
        fig.text(
            0.10,
            0.625,
            r"$\Gamma_a=m(X,a)+\mathbf{1}\{A=a\}(R-m(X,a))/b(a\mid X)$",
            fontsize=15,
        )
        fig.text(
            0.10, 0.575, r"$E[\Gamma_a\mid X]-q_a=(1-e_a/b_a)(m_a-q_a)$", fontsize=15
        )
        body(
            fig,
            0.505,
            "2. Learn a distribution within each history group",
            "Average the corrected scores within zero, one and two-or-more previously clicked items. Choose a distribution which earns reward while paying a KL penalty for departing from a full-support anchor concentrated on the training-selected fixed item.",
        )
        fig.text(
            0.10,
            0.363,
            r"$J(p)=p^\top s-t\,D_{\rm KL}(p\Vert h),\qquad p_a^*=h_a e^{s_a/t}/Z$",
            fontsize=15,
        )
        fig.text(
            0.10, 0.309, r"$J(p^*)-J(p)=t\,D_{\rm KL}(p\Vert p^*)\geq 0$", fontsize=15
        )
        body(
            fig,
            0.245,
            "3. Check what the solution guarantees",
            "The objective-gap identity certifies the optimum of the fitted scores. The measured value still depends on support, estimation error and the traffic mix. Tests compare against a simplex grid and finite differences of the log-partition gradient and Hessian.",
        )
        footer(fig, 1)
        pdf.savefig(fig)
        plt.close(fig)

        fig = page(
            pdf,
            "What the held-out logs show",
            "History-aware versus independently tuned pooled policy · estimated clicks per 1,000",
        )
        ax = fig.add_axes([0.29, 0.565, 0.59, 0.19])
        contrasts(ax)
        polish(ax)
        body(
            fig,
            0.48,
            "A separate logger supplied 1,125,891 impressions",
            "The frozen women’s policies differed by −0.003 clicks per 1,000. The paired 95% block interval ran from −0.031 to +0.019. The contextual policy’s weighted effective sample size was 6,940. It was never deployed in this study.",
        )
        body(
            fig,
            0.338,
            "A difference can come from regularization alone",
            "On the general storefront the history-aware selector chose the anchor, while the pooled selector chose temperature 0.0025. The estimated difference was −0.174. Matching the two temperatures in a follow-up check gave identical probability tables.",
        )
        body(
            fig,
            0.198,
            "Reproduce the comparison",
            "Run make learn to fit and score the policies, or make verify-all to check the release. The source package includes every validation candidate, learned probability table, overlap diagnostic, estimator contrast and the constructed bias calibration.",
        )
        footer(fig, 2)
        pdf.savefig(fig)
        plt.close(fig)

    fig = plt.figure(figsize=(12.8, 6.4), facecolor="#f5f4ed")
    fig.text(0.055, 0.872, "ZOZOTOWN  /  OPEN BANDIT DATASET", color=GREEN, fontsize=13)
    fig.text(
        0.055,
        0.73,
        "Driver and Effect Explorer",
        fontsize=37,
        fontfamily="DejaVu Serif",
        color=INK,
    )
    fig.text(
        0.055,
        0.58,
        "Should browsing history choose\nthe first recommendation?",
        fontsize=25,
        linespacing=1.15,
    )
    fig.text(0.055, 0.255, "394,370", fontsize=37, color=GREEN)
    fig.text(0.055, 0.185, "held-out uniform-log impressions", fontsize=15, color=MUTED)
    ax = fig.add_axes([0.625, 0.245, 0.324, 0.34], facecolor="#f5f4ed")
    contrasts(ax)
    polish(ax)
    ax.tick_params(labelsize=8)
    ax.title.set_fontsize(12)
    fig.text(
        0.055,
        0.071,
        "Marin Jursic   ·   Independent research   ·   v1.0.0",
        fontsize=12,
        color=MUTED,
    )
    fig.savefig(OUT / "repository-preview.png", dpi=100)
    plt.close(fig)


if __name__ == "__main__":
    main()
