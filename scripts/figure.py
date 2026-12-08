"""Generate the research figure. Optional dependency: matplotlib==3.9.4."""
import json
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / "dashboard/data/replications.json").read_text())
ink, accent, gray = "#25332b", "#28604e", "#626963"
plt.rcParams.update({"font.family":"DejaVu Sans", "font.size":9, "text.color":ink,
                     "axes.labelcolor":ink, "xtick.color":gray, "ytick.color":ink,
                     "axes.spines.top":False, "axes.spines.right":False})
fig, (field, controlled) = plt.subplots(1, 2, figsize=(9.3,3.8))
fig.subplots_adjust(left=.095, right=.985, bottom=.26, top=.82, wspace=.48)
for ax in (field, controlled):
    ax.spines["left"].set_visible(False)
    ax.spines["bottom"].set_color("#aeb6af")
    ax.tick_params(length=0, pad=5)
    ax.set_axisbelow(True)
field.set_title("Held-out storefront results", loc="left", fontweight="bold", fontsize=12, pad=16)
field.axvline(0,color="#858d86",linestyle="--",linewidth=1)
for y, key in enumerate(("all","women","men")):
    row = data["campaigns"][key]["comparisons"]["global"]
    low, high = row["ips_ci"]
    field.hlines(y,low,high,color=accent,lw=2.2)
    field.vlines([low,high],y-.065,y+.065,color=accent,lw=1.5)
    field.plot(row["ips"],y,"o",ms=6,color=accent)
field.set(yticks=[0,1,2], yticklabels=["General","Women","Men"],ylim=(-.45,2.4),
          xlim=(-4.3,13.2), xticks=[-4,0,4,8,12])
field.set_xlabel("Extra clicks per 1,000 impressions",labelpad=9)
controlled.set_title("Controlled assignment example", loc="left", fontweight="bold", fontsize=12,pad=16)
d = data["calibration"]
x = np.arange(d["opportunities"]+1)
prob = (1-1/d["items"])**x
controlled.plot(x,100*prob,color=accent,lw=2.4)
controlled.fill_between(x,0,100*prob,color=accent,alpha=.065)
point = d["scenarios"][2]
total = point["model_only_successes"] + point["fixed_only_successes"]
p = 100*point["probability_zero_observed"]
controlled.plot(total,p,"o",color=accent,ms=6)
controlled.annotate(f"4 possible clicks\nNone seen in {p:.1f}% of runs",xy=(total,p),
                    xytext=(20,94),ha="left",va="top",fontsize=8.5,
                    arrowprops={"arrowstyle":"-","color":gray})
controlled.set(xlim=(0,73),ylim=(0,102),xticks=[0,20,40,60,73],yticks=[0,25,50,75,100],
               yticklabels=["0%","25%","50%","75%","100%"])
controlled.set_xlabel("Potential successes on distinct disagreements",labelpad=9)
controlled.grid(axis="y",color="#e2e7e2",lw=.6)
fig.text(.01,.045,"The field estimates use paired four-hour block intervals. The men’s interval collapses to zero.\nThe curve gives the probability that independent uniform assignment reveals none of the potential successes.",fontsize=8,color=gray)
fig.savefig(ROOT / "docs/support-study.png",dpi=180,facecolor="white",metadata={"Title":"Support and uncertainty in first-slot policy comparisons"})
