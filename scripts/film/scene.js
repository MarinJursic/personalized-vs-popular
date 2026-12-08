// The clothing is illustrative. The number of comparable displays and
// their clicks come from the versioned evaluation passed by the recorder.
const ctx = document.querySelector("canvas").getContext("2d");
const products = new Image();
products.src = "products.webp";
const ready = products.decode();
const W = 1280,
  H = 720;
const paper = "#f6f2e9",
  ink = "#2d3837",
  rust = "#a84a26";
const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const between = (from, to, p) => from + (to - from) * p;

function panel(x, y, w, h, r, fill, stroke, weight = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
}
function circle(x, y, r, fill, stroke, weight = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = weight;
    ctx.stroke();
  }
}
function line(points, color, width = 4) {
  ctx.beginPath();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function local(x, y, scale, fn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  fn();
  ctx.restore();
}
function product(kind, x, y, size) {
  const tile = products.naturalWidth / 2;
  ctx.drawImage(
    products,
    kind === "shirt" ? 0 : tile,
    0,
    tile,
    products.naturalHeight,
    x - size / 2,
    y - size / 2,
    size,
    size,
  );
}
function eye(x, y, scale) {
  local(x, y, scale, () => {
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.quadraticCurveTo(0, -24, 22, 0);
    ctx.quadraticCurveTo(0, 24, -22, 0);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    circle(0, 0, 5, ink);
  });
}
function pointer(x, y, scale) {
  local(x, y, scale, () => {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(3, 47);
    ctx.lineTo(14, 35);
    ctx.lineTo(25, 55);
    ctx.lineTo(34, 50);
    ctx.lineTo(23, 31);
    ctx.lineTo(41, 28);
    ctx.closePath();
    ctx.fillStyle = ink;
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();
  });
}
function tick(x, y, scale) {
  local(x, y, scale, () => {
    circle(0, 0, 21, "#31584c", "#fbf8f0", 3);
    line(
      [
        [-9, 0],
        [-2, 7],
        [10, -8],
      ],
      "#fff",
      3.7,
    );
  });
}
function person(x, y, s, variant) {
  const colors = [
    ["#b66c45", "#49392e", "#657665"],
    ["#e2af8d", "#51413a", "#9b6b5b"],
    ["#8b5943", "#342d2a", "#6d7f91"],
  ];
  const [skin, hair, shirt] = colors[variant];
  local(x, y, s, () => {
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.moveTo(-58, 56);
    ctx.quadraticCurveTo(-55, 18, -20, 13);
    ctx.lineTo(20, 13);
    ctx.quadraticCurveTo(55, 18, 58, 56);
    ctx.quadraticCurveTo(0, 74, -58, 56);
    ctx.fill();
    panel(-10, 1, 20, 24, 7, skin);
    circle(0, -20, 26, skin);
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, -23, 27, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(20, -19, 16, -24);
    ctx.quadraticCurveTo(4, -27, -4, -34);
    ctx.quadraticCurveTo(-15, -18, -26, -15);
    ctx.fill();
    if (variant === 0)
      for (const [a, b] of [
        [-19, -39],
        [-8, -46],
        [6, -46],
        [18, -40],
      ])
        circle(a, b, 10, hair);
    circle(-9, -18, 1.8, ink);
    circle(10, -18, 1.8, ink);
    ctx.beginPath();
    ctx.moveTo(-5, -6);
    ctx.quadraticCurveTo(0, -2, 5, -6);
    ctx.strokeStyle = "#714c3b";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
}
function crowd(x, y, s) {
  local(x, y, s, () => {
    person(-78, -6, 0.86, 1);
    person(78, -6, 0.86, 2);
    person(0, 6, 1.08, 0);
  });
}
function awning(x, y, w, unit) {
  const stripes = 9,
    dx = w / stripes;
  for (let i = 0; i < stripes; i++) {
    const l = x + i * dx;
    ctx.fillStyle = i % 2 ? "#e6d9c6" : "#b96e4e";
    ctx.beginPath();
    ctx.moveTo(l + 2, y);
    ctx.lineTo(l + dx + 2, y);
    ctx.lineTo(l + dx, y + unit * 0.56);
    ctx.quadraticCurveTo(l + dx * 0.5, y + unit, l, y + unit * 0.56);
    ctx.closePath();
    ctx.fill();
  }
}
function windowFrame(x, y, w, h) {
  panel(x + 4, y + 9, w, h, 16, "#ddd7c9");
  panel(x, y, w, h, 16, "#fffcf5", "#666c5f", 2);
  awning(x + 6, y + 5, w - 12, Math.min(43, h * 0.14));
}
function singleWindow(kind, x, y, w, h, checked = false) {
  windowFrame(x - w / 2, y - h / 2, w, h);
  product(kind, x, y + 12, Math.min(w - 32, h - 36));
  if (checked) tick(x + w / 2 - 9, y + h / 2 - 8, 1.1);
}
function arrow(x, y, w, progress) {
  const end = x + w * ease(progress);
  line(
    [
      [x, y],
      [end, y],
    ],
    "#5b6257",
    5,
  );
  if (progress > 0.05)
    line(
      [
        [end - 13, y - 12],
        [end, y],
        [end - 13, y + 12],
      ],
      "#5b6257",
      5,
    );
}
function browse(t) {
  const shopX = 174,
    shopY = 79,
    shopW = 932,
    shopH = 555;
  windowFrame(shopX, shopY, shopW, shopH);
  const cardY = 164,
    cardH = 416,
    cardW = 365;
  const sel = ease((t - 0.6) / 1.1);
  panel(245, cardY, cardW, cardH, 12, "#e8ebeb");
  panel(669, cardY, cardW, cardH, 12, "#f1e4d7", sel > 0.62 ? rust : null, 4);
  product("shirt", 428, 374, 343);
  product("pack", 851, 374, 339 + sel * 9);
  const endX = 905,
    endY = 451;
  pointer(between(1065, endX, sel), between(621, endY, sel), 1.08);
  const ripple = ease((t - 1.6) / 0.55);
  if (ripple > 0 && ripple < 1) {
    ctx.globalAlpha = 1 - ripple;
    circle(endX, endY, 8 + ripple * 45, null, rust, 4);
    ctx.globalAlpha = 1;
  }
  if (t > 1.75) {
    panel(800, 535, 102, 37, 18, "#fffcf5", "#c58568");
    eye(851, 554, 0.77);
  }
}
function policyRow(y, kind, progress, selected = false) {
  const personal = kind === "pack";
  if (personal) {
    person(297, y + 7, 1.05, 0);
    panel(404, y - 74, 133, 145, 16, "#f0e2d4", "#d0beb0");
    product("pack", 470, y - 7, 114);
    panel(443, y + 46, 55, 28, 14, "#fffaf0", "#c5ab95");
    eye(470, y + 60, 0.57);
  } else crowd(372, y, 1.1);
  arrow(571, y, 120, progress);
  ctx.save();
  ctx.globalAlpha = 0.16 + 0.84 * ease(progress);
  singleWindow(kind, 877, y, 290, 233, selected);
  ctx.restore();
}
function comparison(t, at) {
  const reveal = ease((t - at.personal) / 0.64);
  const top = between(357, 195, reveal);
  policyRow(top, "shirt", ease((t - at.popular + 0.05) / 0.64));
  if (reveal > 0) {
    ctx.save();
    ctx.globalAlpha = reveal;
    policyRow(
      between(640, 515, reveal),
      "pack",
      ease((t - at.personal - 0.15) / 0.85),
    );
    ctx.restore();
  }
}
function question(t) {
  const y = 347;
  singleWindow("shirt", 416, y, 310, 296);
  singleWindow("pack", 864, y, 310, 296);
  pointer(
    between(525, 733, ease(t / 1.45)),
    512 - Math.sin(ease(t / 1.45) * Math.PI) * 22,
    0.94,
  );
}
function hanger(x, y, s) {
  local(x, y, s, () => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, -12, 6, Math.PI, 2 * Math.PI + 0.7);
    ctx.lineTo(0, -2);
    ctx.lineTo(25, 12);
    ctx.quadraticCurveTo(29, 17, 22, 17);
    ctx.lineTo(-22, 17);
    ctx.quadraticCurveTo(-29, 17, -24, 12);
    ctx.lineTo(0, -2);
    ctx.stroke();
  });
}
function impression(x, y, scale) {
  local(x, y, scale, () => {
    panel(-37, -67, 74, 134, 12, "#fffdfa", "#575e55", 2);
    panel(-31, -49, 62, 81, 4, "#e5e8df");
    hanger(0, -7, 0.88);
    line(
      [
        [-24, 44],
        [14, 44],
      ],
      "#a0a795",
      3,
    );
    line(
      [
        [-24, 53],
        [1, 53],
      ],
      "#c6cabc",
      3,
    );
    line(
      [
        [-9, -58],
        [9, -58],
      ],
      "#929a8b",
      3,
    );
  });
}
function evidence(t, at, n, clicks) {
  // Start with two identical storefront slots to show agreement. When the
  // narration turns to disagreement, reveal one phone for each actual match.
  if (t < at.support + 1.6) {
    for (const x of [431, 849]) {
      windowFrame(x - 118, 216, 236, 230);
      hanger(x, 342, 2.4);
    }
    line(
      [
        [614, 325],
        [665, 325],
      ],
      ink,
      8,
    );
    line(
      [
        [614, 348],
        [665, 348],
      ],
      ink,
      8,
    );
    return;
  }
  const elapsed = t - at.support - 1.6;
  for (let i = 0; i < n; i++) {
    const appear = ease((elapsed - i * 0.09) / 0.34);
    if (!appear) continue;
    const cols = 6,
      row = Math.floor(i / cols),
      rowCount = Math.min(cols, n - row * cols);
    const x = 542 + ((i % cols) - (rowCount - 1) / 2) * 119;
    const y = 273 + row * 179 + 12 * (1 - appear);
    ctx.save();
    ctx.globalAlpha = appear;
    impression(x, y, 1.08);
    ctx.restore();
  }
  const show = ease((t - at.clicks + 0.02) / 0.4);
  if (show && clicks === 0) {
    ctx.save();
    ctx.globalAlpha = show;
    circle(1080, 356, 68, "#fcf8ef", "#ae573d", 5);
    pointer(1056, 324, 1.08);
    line(
      [
        [1034, 402],
        [1126, 310],
      ],
      "#fcf8ef",
      12,
    );
    line(
      [
        [1034, 402],
        [1126, 310],
      ],
      "#ae573d",
      6,
    );
    ctx.restore();
  }
}
function decision(t) {
  crowd(371, 355, 1.18);
  arrow(577, 355, 116, 1);
  singleWindow("shirt", 888, 355, 355, 322);
  local(1055, 505, ease((t + 0.1) / 0.4) * 1.58, () => tick(0, 0, 1));
}
function draw(t, at, result) {
  const bg = ctx.createRadialGradient(640, 322, 38, 640, 322, 800);
  bg.addColorStop(0, "#fffcf6");
  bg.addColorStop(1, paper);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  if (t < at.popular) browse(t);
  else if (t < at.question) comparison(t, at);
  else if (t < at.support) question(t - at.question);
  else if (t < at.decision)
    evidence(
      t,
      at,
      result.first_matches + result.second_matches,
      result.first_clicks + result.second_clicks,
    );
  else decision(t - at.decision);
}
