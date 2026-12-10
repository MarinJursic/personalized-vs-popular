"use strict";

const element = (id) => document.getElementById(id);
const presets = [...document.querySelectorAll("[data-item]")];
const canvas = element("ranks");
const ctx = canvas.getContext("2d");
const quiet = matchMedia("(prefers-reduced-motion: reduce)");
const affinity = new Map([
  [27, 1],
  [2, 2],
  [6, 1],
]);
const tau = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const idLabel = (id) => String(id).padStart(2, "0");
const illustrations = { 23: "jacket", 27: "backpack", 2: "sneaker", 6: "cap" };

function showPick(id, animate) {
  const frame = element("tailored-frame");
  frame.setAttribute("aria-label", `Personalized recommendation, item ${id}. Illustrated with a ${illustrations[id]}.`);
  const object = element("tailored-object");
  object.querySelector(".leaving")?.remove();
  const previous = object.firstElementChild;
  if (Number(previous.dataset.product) === id) return;
  const image = document.createElement("i");
  image.className = "object-picture";
  image.dataset.product = id;
  if (!animate || quiet.matches) {
    previous.replaceWith(image);
    return;
  }
  previous.className = "object-picture leaving";
  previous.addEventListener("animationend", () => previous.remove(), { once: true });
  previous.addEventListener("animationcancel", () => previous.remove(), { once: true });
  image.classList.add("entering");
  object.append(image);
}


// These are the same item offsets, shared log-affinity term and history
// interactions used by ClickModel.scores. Break exact ties by item ID.
function rankItems(coefficients, count, browsed) {
  const hasHistory = browsed !== null;
  const scores = Array.from({ length: count }, (_, id) => {
    const own = id === browsed ? affinity.get(id) : 0;
    return (
      coefficients[0] +
      coefficients[1 + id] +
      coefficients[count + 1] * Math.log1p(own) +
      (hasHistory ? coefficients[count + 2 + id] : 0)
    );
  });
  const order = scores
    .map((_, id) => id)
    .sort((a, b) => scores[b] - scores[a] || a - b);
  const ranks = new Array(count);
  order.forEach((id, rank) => (ranks[id] = rank));
  return { ranks, winner: order[0] };
}

function mark(x, y, id, radius, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, radius * 0.27);
  ctx.beginPath();
  if (id === 27) {
    ctx.moveTo(0, -radius);
    ctx.lineTo(radius, radius * 0.8);
    ctx.lineTo(-radius, radius * 0.8);
  } else if (id === 2 || id === 6) {
    if (id === 6) ctx.rotate(Math.PI / 4);
    ctx.rect(-radius * 0.72, -radius * 0.72, radius * 1.44, radius * 1.44);
  } else {
    ctx.arc(0, 0, radius * 0.78, 0, tau);
    ctx.stroke();
    ctx.restore();
    return;
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// One longitudinal thread per catalog item. Only the two edge positions
// encode ranks. The fold and stitch marks give the threads a readable surface.
function drawField(base, ranks, fixed, winner, progress, fold) {
  const { width: w, height: h } = canvas.getBoundingClientRect();
  if (!w || !h) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  if (
    canvas.width !== Math.round(w * scale) ||
    canvas.height !== Math.round(h * scale)
  ) {
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const n = base.length,
    inset = w > 600 ? w * 0.045 : 12;
  const usable = w - 2 * inset;
  const steps = w > 600 ? 112 : 72;
  const point = (id, t, offset = 0) => {
    const s = t * t * (3 - 2 * t);
    const q = ((mix(base[id], ranks[id], s) + offset) / (n - 1)) * 2 - 1;
    const bell = Math.sin(Math.PI * t);
    const twist = fold * 2.85 * Math.pow(bell, 1.32);
    const cross = q * mix(0.37, 0.265, fold);
    const arch =
      0.47 +
      fold * (0.075 * Math.cos(Math.PI * t) + 0.115 * Math.sin(tau * t) * bell);
    return [
      inset + usable * (t + 0.14 * q * Math.sin(twist) * bell),
      h *
        (arch +
          cross * Math.cos(twist) +
          0.1 * Math.sin(twist) * (1 - q * q) -
          0.045 * bell * Math.sin(tau * q + 2.2 * t) * Math.sin(twist)),
    ];
  };
  const path = (points) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };
  // Fine transverse stitches stop before the rankings cross at either edge.
  const sorted = base.map((_, id) => id).sort((a, b) => base[a] - base[b]);
  for (let j = 1; j < steps; j++) {
    const t = j / steps;
    const shimmer = Math.sin(Math.PI * t);
    ctx.lineWidth = 0.55;
    ctx.strokeStyle =
      "rgba(77,81,73," + (0.03 + fold * (0.06 + 0.24 * shimmer)) + ")";
    path(sorted.map((id) => point(id, t)));
  }
  const along = (id, offset) =>
    Array.from({ length: steps + 1 }, (_, j) => point(id, j / steps, offset));
  for (const id of sorted) {
    ctx.strokeStyle = "rgba(57,62,54,.60)";
    ctx.lineWidth = w > 600 ? 1.05 : 0.72;
    path(along(id, 0));
    ctx.strokeStyle = "rgba(103,108,95,.26)";
    ctx.lineWidth = 0.6;
    path(along(id, 0.12));
    for (const t of [0, 1]) {
      const [x, y] = point(id, t);
      ctx.fillStyle = "#92968a";
      ctx.fillRect(x - 1.2, y - 0.65, 2.4, 1.3);
    }
  }
  const accent = "#ad4323";
  const trace = (id, color, width) => {
    const pts = along(id, 0);
    ctx.strokeStyle = "#f7f6f1";
    ctx.lineWidth = width + 2.3;
    path(pts);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    path(pts);
  };
  trace(fixed, "#30372d", w > 600 ? 2 : 1.6);
  trace(winner, accent, w > 600 ? 3.2 : 2.2);
  for (const [id, t, color] of [
    [fixed, 0, "#30372d"],
    [winner, 1, accent],
  ]) {
    const [x, y] = point(id, t);
    ctx.fillStyle = "#f7f6f1";
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, tau);
    ctx.fill();
    mark(x, y, id, w > 600 ? 7 : 5, color);
  }
  if (progress < 1 && !quiet.matches) {
    const [x, y] = point(winner, progress);
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, tau);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.strokeStyle = "#f7f6f1";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

async function start() {
  const seed = element("rank-data");
  const data = seed
    ? JSON.parse(seed.textContent)
    : await (async () => {
        const response = await fetch("data/results.json");
        if (!response.ok) throw new Error("Missing results");
        return response.json();
      })();
  const count = data.source.catalog_size;
  const coefficients = data.models.browsing.coefficients;
  const baseline = rankItems(coefficients, count, null);
  const fixed = data.global_item;
  let ranks = [...baseline.ranks],
    winner = baseline.winner,
    frame = 0;
  let previous = [...ranks],
    next = [...ranks],
    startTime = 0;
  let fold = 1,
    foldStart = 0,
    foldFrom = 1,
    foldTo = 1;
  let drag = null;
  const unfold = element("unfold");
  function paint(now) {
    const progress = quiet.matches
      ? 1
      : Math.min(1, Math.max(0, (now - startTime) / 1150));
    const ease = progress * progress * (3 - 2 * progress);
    ranks = previous.map((rank, id) => mix(rank, next[id], ease));
    const move = quiet.matches
      ? 1
      : Math.min(1, Math.max(0, (now - foldStart) / 650));
    fold = mix(foldFrom, foldTo, move * move * (3 - 2 * move));
    drawField(baseline.ranks, ranks, fixed, winner, progress, fold);
    if (progress < 1 || move < 1) frame = requestAnimationFrame(paint);
  }
  function setFold(value, animate) {
    foldFrom = animate ? fold : value;
    foldTo = value;
    foldStart = animate ? performance.now() : 0;
    unfold.textContent = value < 0.5 ? "Fold chart" : "Unfold chart";
    unfold.setAttribute("aria-pressed", String(value < 0.5));
    cancelAnimationFrame(frame);
    paint(performance.now());
  }
  unfold.addEventListener("click", () => setFold(foldTo < 0.5 ? 1 : 0, true));
  canvas.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { x: event.clientX, fold, id: event.pointerId };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const distance = (event.clientX - drag.x) / (canvas.clientWidth * 0.6);
    setFold(Math.min(1, Math.max(0, drag.fold - distance)), false);
  });
  canvas.addEventListener("lostpointercapture", () => {
    drag = null;
  });
  function choose(button) {
    const id =
      button.dataset.item === "none" ? null : Number(button.dataset.item);
    const result = rankItems(coefficients, count, id);
    cancelAnimationFrame(frame);
    previous = [...ranks];
    next = result.ranks;
    winner = result.winner;
    presets.forEach((b) =>
      b.setAttribute("aria-pressed", String(b === button)),
    );
    element("winner").textContent = idLabel(winner);
    showPick(winner, true);
    element("live").textContent =
      (id === null ? "No history." : "Browsed item " + id + ".") +
      " Popular pick " +
      fixed +
      ". Personalized pick " +
      winner +
      ".";
    startTime = performance.now();
    paint(startTime);
  }
  presets.forEach((b) => b.addEventListener("click", () => choose(b)));
  element("history").addEventListener("keydown", event => {
    const index = presets.indexOf(event.target);
    if (index < 0 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    const target = presets[(index + step + presets.length) % presets.length];
    target.focus();
    choose(target);
  });

  element("popular").textContent = idLabel(fixed);
  const popular = element("popular-frame");
  popular.querySelector(".object-picture").dataset.product = fixed;
  popular.setAttribute("aria-label", `Popular recommendation, item ${fixed}. Illustrated with a ${illustrations[fixed]}.`);
  const deltas = data.comparisons.global;
  element("decision-copy").textContent =
    "The model changed " +
    deltas.impressions +
    " of " +
    data.splits.test.n.toLocaleString("en-US") +
    " picks. On those changes, the experiment showed either chosen item only " +
    (deltas.first_matches + deltas.second_matches) +
    " times. None received a click.";
  // One mark per disagreement, grouped by the item actually displayed.
  const groups = [
    ["model", deltas.first_matches],
    ["fixed", deltas.second_matches],
    ["other", deltas.impressions - deltas.first_matches - deltas.second_matches],
  ];
  for (const [kind, size] of groups) {
    for (let i = 0; i < size; i++) {
      const dot = document.createElement("i");
      dot.className = kind;
      element("support-grid").append(dot);
    }
  }
  element("support-caption").textContent =
    `Each dot is one changed pick. The store showed the model’s item ${groups[0][1]} times (rust), the popular item ${groups[1][1]} times (dark), and another item ${groups[2][1]} times (gray).`;
  for (const [key, label] of [
    ["uniform", "Random"],
    ["global", "Popular"],
    ["browsing", "Personalized"],
  ]) {
    const policy = data.policies[key],
      row = element("rates").insertRow();
    [
      label,
      policy.ips.toFixed(2),
      policy.ips_ci.map((x) => x.toFixed(2)).join("–"),
    ].forEach((value) => (row.insertCell().textContent = value));
  }
  new ResizeObserver(() =>
    drawField(baseline.ranks, ranks, fixed, winner, 1, fold),
  ).observe(canvas);
  choose(presets.find((b) => b.getAttribute("aria-pressed") === "true"));
}

const dialog = element("study");
element("results-button").addEventListener("click", () => dialog.showModal());
element("close").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
  if (e.target !== dialog) return;
  const rect = dialog.getBoundingClientRect();
  if (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  )
    dialog.close();
});
const focusButton = element("focus");
function toggleLabels() {
  const labeled = document.body.classList.toggle("labeled");
  focusButton.setAttribute("aria-pressed", String(labeled));
  focusButton.title = labeled ? "Hide labels" : "Show labels";
}
focusButton.addEventListener("click", toggleLabels);

const fullscreenButton = element("fullscreen");
if (document.fullscreenEnabled) {
  fullscreenButton.hidden = false;
  fullscreenButton.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      element("live").textContent = "The browser kept this page in its current view.";
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const active = Boolean(document.fullscreenElement);
    const label = active ? "Exit fullscreen" : "Enter fullscreen";
    fullscreenButton.setAttribute("aria-label", label);
    fullscreenButton.setAttribute("aria-pressed", String(active));
    fullscreenButton.title = label;
  });
}

const stage = element("viewer");
const comparison = stage.querySelector(".comparison");
const resetCamera = () => {
  comparison.style.removeProperty("--camera-x");
  comparison.style.removeProperty("--camera-y");
};
stage.addEventListener("pointermove", e => {
  if (quiet.matches || e.pointerType !== "mouse") return;
  const { width, height, left, top } = stage.getBoundingClientRect();
  comparison.style.setProperty("--camera-x", `${18 * ((e.clientX - left) / width - 0.5)}px`);
  comparison.style.setProperty("--camera-y", `${12 * ((e.clientY - top) / height - 0.5)}px`);
});
stage.addEventListener("pointerleave", resetCamera);
quiet.addEventListener("change", resetCamera);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !event.defaultPrevented && !dialog.open &&
      document.body.classList.contains("labeled") && !document.fullscreenElement)
    toggleLabels();
});
const evidence = element("offline-evidence");
if (evidence) {
  const link = element("evidence-link");
  const payload = Uint8Array.from(atob(evidence.textContent.trim()), (c) =>
    c.charCodeAt(0),
  );
  link.href = URL.createObjectURL(
    new Blob([payload], { type: "text/html;charset=utf-8" }),
  );
}
start().catch(() => {
  element("live").classList.remove("sr");
  element("live").textContent =
    "The measured results could not be loaded. Reload to try again.";
  presets.forEach((b) => (b.disabled = true));
});
