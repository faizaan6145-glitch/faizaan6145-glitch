// assets/case/stack.svg (860 wide) and assets/case/stack-m.svg (430 wide): "What I work with" as a case board. Nineteen logos
// silk-screened in ONE ink per sheet (black on paper and kraft, cream on the black card: the ink follows the stock), names typed in
// Courier, four groups on four different papers joined by a red string.   node scripts/case/stack.mjs [out.svg] [out-m.svg]
//
// Bytes: the typed names reuse one outlined glyph per character through <use> (a 30 character line outlined costs ~10 KB, the
// whole board's text costs ~20 KB this way). The logos are the paths of assets/tech/*.svg and assets/ui/chip-*.svg with the
// navy tile dropped, rounded to 1 decimal and recoloured; nothing is invented.
//
// Hand-made on purpose (each one is a decision, not a roll of the dice):
//   * every logo is centred and sized on its INK box (pathBox), not on the 256 tile, so gaps and weights read even;
//   * three deliberate print accidents: Python double-struck, Next.js a heavy impression, Vercel crooked with an ink fleck;
//   * the string is wrapped round the folder's pin, one span is taut, one hangs slack, one pin sits off the edge of a tag;
//   * one light vector for everything: paper (2, 5), pin (2.6, 6), tape (1, 2.5), string (.8, 2).
// Names are NOT inside the roughening filter (it can soften type in Safari / iOS); only the logos are.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK } from "../lib/tokens.mjs";
import { makeRnd, range, jitter } from "../lib/rng.mjs";
import { poly, rad } from "../lib/geom.mjs";
import { paperBg, grainDefs, sheetOutline } from "../lib/paper.mjs";
import { ring } from "../lib/coffee.mjs";
import { textPath, measure } from "../lib/type.mjs";
import { inkFilter, brush } from "../lib/hand.mjs";

const root = (p) => new URL(`../../${p}`, import.meta.url);
const read = (p) => readFileSync(root(p), "utf8");

// ── the copy (exactly as in the README) ───────────────────────────────────────────────────────────────────────────────
export const GROUPS = [
  { key: "lang", label: "LANGUAGES", items: ["Python", "JavaScript", "TypeScript", "HTML", "CSS"] },
  { key: "front", label: "FRONTEND AND 3D", items: ["React", "Next.js", "Astro", "Tailwind CSS", "Vite", "three.js"] },
  { key: "back", label: "BACKEND AND AI", items: ["FastAPI", "LangChain", "Gemini"] },
  { key: "emb", label: "EMBEDDED AND PLATFORMS", items: ["ESP32", "MPU6050", "Git", "GitHub", "Vercel"] },
];

// ── number and path compaction (1 decimal, no leading zero, no spaces before a minus) ─────────────────────────────────
const num = (n) => { const v = Math.round(n * 10) / 10; return (Object.is(v, -0) || v === 0 ? "0" : String(v)).replace(/^(-?)0\./, "$1."); };
export function compact(d) {
  const toks = [];
  d.replace(/([MmLlHhVvCcSsQqTtAaZz])|(-?\d*\.?\d+(?:e[-+]?\d+)?)/g, (m, c, n) => { toks.push(c || num(parseFloat(n))); return ""; });
  let s = "", prev = "";
  for (const t of toks) {
    if (/[A-Za-z]/.test(t)) { s += t; prev = ""; continue; }
    if (prev && t[0] !== "-" && !(t[0] === "." && prev.includes("."))) s += " ";
    s += t; prev = t;
  }
  return s;
}

// ── ink boxes: the exact extent of a path (curves and arcs sampled), so each logo can be centred on its ink ───────────
function arcPts(x1, y1, rx, ry, phiDeg, fa, fs, x2, y2) {
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (!rx || !ry) return [[x2, y2]];
  const phi = (phiDeg * Math.PI) / 180, cp = Math.cos(phi), sp = Math.sin(phi), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy, lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const n = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, dn = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  const co = (fa === fs ? -1 : 1) * Math.sqrt(Math.max(0, n / dn)), cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
  const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const th1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dth = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dth > 0) dth -= 2 * Math.PI; else if (fs && dth < 0) dth += 2 * Math.PI;
  const out = [];
  for (let k = 1; k <= 24; k++) { const th = th1 + (dth * k) / 24, ex = rx * Math.cos(th), ey = ry * Math.sin(th); out.push([cp * ex - sp * ey + cx, sp * ex + cp * ey + cy]); }
  return out;
}
export function pathBox(d) {
  const t = d.match(/[MmLlHhVvCcSsQqTtAaZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  let i = 0, c = "", x = 0, y = 0, sx = 0, sy = 0, qx = 0, qy = 0, pc = "", x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const add = (X, Y) => { if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; };
  const nx = () => parseFloat(t[i++]);
  const cub = (ax, ay, bx, by, cx, cy, dx, dy) => { for (let k = 1; k <= 20; k++) { const u = k / 20, v = 1 - u; add(v * v * v * ax + 3 * v * v * u * bx + 3 * v * u * u * cx + u * u * u * dx, v * v * v * ay + 3 * v * v * u * by + 3 * v * u * u * cy + u * u * u * dy); } };
  const quad = (ax, ay, bx, by, cx, cy) => { for (let k = 1; k <= 16; k++) { const u = k / 16, v = 1 - u; add(v * v * ax + 2 * v * u * bx + u * u * cx, v * v * ay + 2 * v * u * by + u * u * cy); } };
  while (i < t.length) {
    if (/^[A-Za-z]$/.test(t[i])) c = t[i++];
    const rel = c === c.toLowerCase(), C = c.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === "Z") { x = sx; y = sy; pc = "Z"; continue; }
    if (C === "M") { x = ox + nx(); y = oy + nx(); sx = x; sy = y; add(x, y); c = rel ? "l" : "L"; pc = "M"; continue; }
    if (C === "L") { x = ox + nx(); y = oy + nx(); add(x, y); }
    else if (C === "H") { x = ox + nx(); add(x, y); }
    else if (C === "V") { y = oy + nx(); add(x, y); }
    else if (C === "C") { const a = ox + nx(), b = oy + nx(), c2 = ox + nx(), d2 = oy + nx(), e = ox + nx(), f = oy + nx(); cub(x, y, a, b, c2, d2, e, f); qx = c2; qy = d2; x = e; y = f; }
    else if (C === "S") { const sm = pc === "C" || pc === "S", a = sm ? 2 * x - qx : x, b = sm ? 2 * y - qy : y, c2 = ox + nx(), d2 = oy + nx(), e = ox + nx(), f = oy + nx(); cub(x, y, a, b, c2, d2, e, f); qx = c2; qy = d2; x = e; y = f; }
    else if (C === "Q") { const a = ox + nx(), b = oy + nx(), e = ox + nx(), f = oy + nx(); quad(x, y, a, b, e, f); qx = a; qy = b; x = e; y = f; }
    else if (C === "T") { const sm = pc === "Q" || pc === "T", a = sm ? 2 * x - qx : x, b = sm ? 2 * y - qy : y, e = ox + nx(), f = oy + nx(); quad(x, y, a, b, e, f); qx = a; qy = b; x = e; y = f; }
    else if (C === "A") { const rx = nx(), ry = nx(), ph = nx(), fa = nx(), fs = nx(), e = ox + nx(), f = oy + nx(); arcPts(x, y, rx, ry, ph, fa, fs, e, f).forEach((p) => add(p[0], p[1])); x = e; y = f; }
    else break;
    pc = C;
  }
  return [x0, y0, x1, y1];
}

// ── logos ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Every source is a 256 unit tile: logo paths on a coloured rect. We keep the paths, drop the tile, and print each one in an ink tone:
// 1 = full ink, 2 = half ink (the second colour of a two-colour logo), 3 = three quarters (HTML5 / CSS3 halves).
// fit = the longest side of the logo's INK box in px, for a 48 px cell. Solid slabs (JS, TS, the discs) run a few px smaller than
// open marks so the printed weight of the column evens out. lw = the pen width in px for logos drawn as lines.
const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const shapes = (file) => [...read(file).matchAll(/<(path|rect|circle)\b([^>]*?)\/?>/g)].map((m) => ({ tag: m[1], ...attrs(m[2]) }));
const TONE = { 1: 1, 2: 0.5, 3: 0.72 };

const LOGO = {
  Python: { src: "assets/tech/py.svg", fill: [[0, 1], [1, 2]], fit: 48 },
  JavaScript: { src: "assets/tech/js.svg", tile: true, fit: 43 },
  TypeScript: { src: "assets/tech/ts.svg", tile: true, fit: 43 },
  HTML: { src: "assets/tech/html.svg", fill: [[0, 1, "R"], [1, 3], [2, 3]], fit: 50 },
  CSS: { src: "assets/tech/css.svg", fill: [[0, 3], [1, 3], [2, 3], [3, 1]], fit: 50 },
  React: { src: "assets/tech/react.svg", fill: [[0, 1]], stroke: [[1, 1], [2, 1], [3, 1]], lw: 3.3, fit: 50 },
  "Next.js": { src: "assets/tech/nextjs.svg", fill: [[0, 1]], fit: 46 },
  Astro: { src: "assets/tech/astro.svg", fill: [[0, 1], [1, 2]], fit: 52 },
  "Tailwind CSS": { src: "assets/tech/tailwind.svg", fill: [[0, 1]], fit: 52 },
  Vite: { src: "assets/tech/vite.svg", fill: [[0, 2], [1, 1]], fit: 48 },
  "three.js": { src: "assets/tech/threejs.svg", stroke: [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1]], lw: 2.8, fit: 48 },
  FastAPI: { src: "assets/tech/fastapi.svg", fill: [[0, 1]], fit: 46 },
  Git: { src: "assets/tech/git.svg", fill: [[0, 1]], fit: 48 },
  GitHub: { src: "assets/tech/github.svg", fill: [[0, 1]], fit: 48 },
  Vercel: { src: "assets/tech/vercel.svg", fill: [[0, 1]], fit: 46 },
  // no logo of their own: the little drawings from the README chips, blown up to stamp weight
  ESP32: { src: "assets/ui/chip-esp32.svg", chip: true, stroke: true, lw: 3.3, fit: 47 },
  MPU6050: { src: "assets/ui/chip-mpu6050.svg", chip: true, stroke: true, lw: 3.3, fit: 43 },
  LangChain: { src: "assets/ui/chip-langchain.svg", chip: true, stroke: true, lw: 3.3, fit: 46 },
  Gemini: { src: "assets/ui/chip-gemini.svg", chip: true, fit: 46 },
};

const logoCache = {};
function loadLogo(name) {
  if (logoCache[name]) return logoCache[name];
  const r = LOGO[name], all = shapes(r.src), paths = all.filter((s) => s.tag === "path");
  const fill = [], stroke = [];
  let box;
  const unite = (b, a) => (b ? [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[2]), Math.max(b[3], a[3])] : a);
  if (r.tile) {
    // a printed square with the letters knocked out (even-odd), like the real JS / TS mark
    fill.push({ d: "M0 0H256V256H0Z" + paths.map((p) => compact(p.d)).join(""), t: 1, fr: "evenodd" });
    box = [0, 0, 256, 256];
  } else if (r.chip) {
    // the chip art lives in a <g translate(25 24)>: everything except the tile rect and the label
    const list = paths.map((p) => ({ el: `<path d="${compact(p.d)}"/>`, box: pathBox(p.d) }))
      .concat(all.filter((s) => s.tag === "rect" && !s.width.match(/^\d{3}/)).map((s) => ({ el: `<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" rx="${s.rx}"/>`, box: [+s.x, +s.y, +s.x + +s.width, +s.y + +s.height] })));
    (r.stroke ? stroke : fill).push(...list.map((l) => ({ ...l, t: 1 })));
    list.forEach((l) => { box = unite(box, l.box); });
  } else {
    for (const [i, t, clip] of r.fill || []) { fill.push({ d: compact(paths[i].d), t, clip, fr: paths[i]["fill-rule"] }); box = unite(box, pathBox(paths[i].d)); }
    for (const [i, t] of r.stroke || []) { stroke.push({ d: compact(paths[i].d), t }); box = unite(box, pathBox(paths[i].d)); }
  }
  return (logoCache[name] = { r, fill, stroke, box, bw: box[2] - box[0], bh: box[3] - box[1], bc: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2] });
}

// One logo centred on (cx, cy): its INK box is scaled to r.fit px (for a 48 px cell) and centred. ink = colour; rot / dx / dy = how
// the stamp landed; skew = a crooked impression (degrees).
export function logo(name, { cx, cy, size = 48, ink, rot = 0, dx = 0, dy = 0, op = 1, skew = 0 }) {
  const L = loadLogo(name), r = L.r, lw = r.lw || 0, hasLine = L.stroke.length > 0;
  const s = ((size / 48) * r.fit - (hasLine ? lw : 0)) / Math.max(L.bw, L.bh), sw = hasLine ? +(lw / s).toFixed(2) : 0;
  const tf = `translate(${f1(cx + dx)} ${f1(cy + dy)})${rot ? ` rotate(${rot})` : ""}${skew ? ` skewX(${skew})` : ""} scale(${+s.toFixed(4)}) translate(${num(-L.bc[0])} ${num(-L.bc[1])})`;
  const f = L.fill.map((p) => (p.el ? p.el.replace(/^<(\w+)/, `<$1`) : `<path${p.t !== 1 ? ` fill-opacity="${TONE[p.t]}"` : ""}${p.fr ? ` fill-rule="${p.fr}"` : ""}${p.clip ? ' clip-path="url(#sb-half)"' : ""} d="${p.d}"/>`)).join("");
  const l = L.stroke.map((p) => (p.el ? p.el : `<path${p.t !== 1 ? ` stroke-opacity="${TONE[p.t]}"` : ""} d="${p.d}"/>`)).join("");
  return `<g transform="${tf}"${op < 1 ? ` opacity="${op}"` : ""}>${f ? `<g fill="${ink}">${f}</g>` : ""}${l ? `<g fill="none" stroke="${ink}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${l}</g>` : ""}</g>`;
}

// Deliberate print accidents (see the header). Everything else only jitters a little.
const EVENT = { Python: "double", "Next.js": "heavy", Vercel: "skew" };

// ── typed text through <use>: one outlined glyph per character, placed like typewriter keys ────────────────────────────
const FACE = "typeBold", GS = 24;                     // every glyph is outlined once at 24 px and scaled when a label is bigger
const ADV = measure(FACE, "MM", { size: GS }) - measure(FACE, "M", { size: GS });
const glyphs = new Map();                             // char -> d
const gid = (ch) => `sbg${ch.codePointAt(0).toString(36)}`;
function glyph(ch) {
  if (!glyphs.has(ch)) glyphs.set(ch, /\bd="([^"]*)"/.exec(textPath(FACE, ch, { x: 0, y: 0, size: GS, prec: 1 }))[1]);
  return gid(ch);
}
export const typedDefs = () => [...glyphs.keys()].sort().map((ch) => `<path id="${gid(ch)}" d="${glyphs.get(ch)}"/>`).join("");
export const typedWidth = (text, size = GS, track = 0) => { const n = [...text].length; return n * ADV * size / GS + (n - 1) * track / 1000 * size; };

// (x, y) = left end of the baseline. Each key lands a hair off the line; `faint` strikes (at most that many, never side by side)
// come out lighter, like a ribbon running dry: names get one, labels none. `under` prints the same line again in a second colour,
// a hair off-register (the red under the black labels). A touch of ink gain (.3 px) stands in for the roughening filter.
export function typed(text, { x = 0, y = 0, size = GS, track = 0, fill = INK.black, seed = text, wob = 0.45, anchor = "start", faint = 1, under = "", ud = null }) {
  const rnd = makeRnd("typed:" + seed), k = size / GS, step = ADV + (track / 1000) * GS, w = typedWidth(text, size, track);
  const x0 = anchor === "middle" ? x - w / 2 : anchor === "end" ? x - w : x;
  let out = "", i = 0, nFaint = 0, lastFaint = -9;
  for (const ch of text) {
    if (ch !== " ") {
      const id = glyph(ch), dy = wob ? jitter(rnd, wob) : 0, dx = wob ? jitter(rnd, wob * 0.5) : 0, roll = rnd();
      const isFaint = nFaint < faint && roll < 0.05 && i - lastFaint > 1 && i > 0;
      if (isFaint) { nFaint++; lastFaint = i; }
      out += `<use href="#${id}" x="${num(i * step + dx)}"${dy ? ` y="${num(dy)}"` : ""}${isFaint ? ' opacity=".84"' : ""}/>`;
    }
    i++;
  }
  const g = (px, py, col, gain) => `<g transform="translate(${f1(px)} ${f1(py)})${k !== 1 ? ` scale(${+k.toFixed(4)})` : ""}" fill="${col}"${gain ? ` stroke="${col}" stroke-width=".3" stroke-linejoin="round"` : ""}>${out}</g>`;
  const u = ud || (under ? [0.9 + jitter(makeRnd("ud:" + seed), 0.35), 0.8 + jitter(makeRnd("ue:" + seed), 0.35)] : [0, 0]);   // each slip lands its own hair off
  return (under ? g(x0 + u[0], y + u[1], under, false) : "") + g(x0, y, fill, true);
}

export const LOGO_DEFS = `<clipPath id="sb-half"><rect x="128" y="0" width="128" height="256"/></clipPath>`;

// ── a ballpoint note: the one handwritten thing on the board ──────────────────────────────────────────────────────────
// Written letter by letter, so no two letters are the same stamp: each glyph gets its own small turn and drift (as in the hero's
// "exhibit A"). A hair of stroke stands in for the pen pressing in. (x, y) = left end of the baseline; rot = how the hand leans.
function penNote(text, { x, y, size, rot = 0, seed, fill = INK.blue, gain = 0.7 }) {
  const rnd = makeRnd("pen:" + seed);
  let out = "";
  [...text].forEach((ch, i) => {
    if (ch === " ") return;
    const gx = x + measure("hand", text.slice(0, i), { size }), gy = y + jitter(rnd, 0.9), a = jitter(rnd, 2.4);
    out += textPath("hand", ch, { x: gx, y: gy, size, fill, prec: 1, attrs: `transform="rotate(${f1(a)} ${f1(gx)} ${f1(gy)})"` });
  });
  return `<g transform="rotate(${rot} ${f1(x)} ${f1(y)})" stroke="${fill}" stroke-width="${gain}" stroke-linejoin="round">${out}</g>`;
}

// ── one light for the whole board: paper (2, 5), tape (1, 2.5), pin (2.6, 6), string (.8, 2) ───────────────────────────
function shadowF(id, { dx = 2, dy = 5, blur = 4, alpha = 0.6 } = {}) {
  return `<filter id="${id}" x="-15%" y="-25%" width="130%" height="160%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${blur}"/><feOffset dx="${dx}" dy="${dy}" result="o"/><feFlood flood-color="#000" flood-opacity="${alpha}"/><feComposite in2="o" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}
const TAPE = "#d9cd9d";
// masking tape: translucent strip, serrated ends, a couple of length-wise streaks
function tapeP({ x, y, w = 72, h = 22, rot = -6, seed = "tape", fill = TAPE, opacity = 0.8, inner = "" }) {
  const rnd = makeRnd("tape:" + seed), n = Math.round(h / 3.2), pts = [], hw = w / 2, hh = h / 2;
  for (let i = 0; i <= n; i++) pts.push([-hw + (i % 2 ? 2.4 : 0) + jitter(rnd, 0.5), -hh + (h * i) / n]);
  for (let i = n; i >= 0; i--) pts.push([hw - (i % 2 ? 2.4 : 0) + jitter(rnd, 0.5), -hh + (h * i) / n]);
  const d = poly(pts), streaks = [0.28, 0.62].map((t, i) => `M${f1(-hw + 6)} ${f1(-hh + h * t)}H${f1(hw - 6 - i * 4)}`).join("");
  // `inner` is drawn in the tape's own frame (origin at its centre), so a label typed on the tape is as crooked as the tape
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot})"><path d="${d}" transform="translate(1 2.5)" fill="#000" opacity=".16"/><path d="${d}" fill="${fill}" fill-opacity="${opacity}"/><path d="${streaks}" stroke="#fff" stroke-opacity=".28" stroke-width="1.2"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/>${inner}</g>`;
}
// push-pin seen from above: the shadow falls the same way as every other shadow on the board
function pinP({ x, y, r = 7.5, color = INK.red, edge = INK.redDeep, hl = 0 }) {
  return `<g transform="translate(${f1(x)} ${f1(y)})"><ellipse cx="${f1(r * 0.35)}" cy="${f1(r * 0.8)}" rx="${f1(r * 1.15)}" ry="${f1(r * 0.62)}" fill="#000" opacity=".3"/><circle r="${r}" fill="${color}" stroke="${edge}" stroke-width="1.3"/><path transform="rotate(${hl})" d="M${f1(-r * 0.55)} ${f1(-r * 0.1)}A${f1(r * 0.6)} ${f1(r * 0.6)} 0 0 1 ${f1(r * 0.05)} ${f1(-r * 0.6)}" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="${f1(r * 0.2)}" stroke-linecap="round"/></g>`;
}
// the cut end of the string, left hanging a few px past its pin (ang = which way it points, in degrees; curl = how much it bends)
function tailP([x, y], { ang = 200, len = 15, curl = 5, w = 1.7, seed = "t" }) {
  const a = rad(ang), nx = -Math.sin(a), ny = Math.cos(a), ex = Math.cos(a) * len, ey = Math.sin(a) * len;
  const d = `M${f1(x)} ${f1(y)}Q${f1(x + ex * 0.55 + nx * curl)} ${f1(y + ey * 0.55 + ny * curl)} ${f1(x + ex)} ${f1(y + ey)}`;
  return `<path d="${d}" transform="translate(.8 2)" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="${w}"/><path d="${d}" fill="none" stroke="${INK.red}" stroke-width="${w}" stroke-linecap="round"/>`;
}
// a loop of string round the shaft, just under the head: it peeks out below the head where a span changes direction
function wrapP({ x, y, ang = 20, r = 7.5 }) {
  return `<g transform="translate(${f1(x + 1.2)} ${f1(y + 4.2)}) rotate(${ang})"><ellipse rx="${f1(r + 1.2)}" ry="${f1(r * 0.6)}" fill="none" stroke="#000" stroke-opacity=".32" stroke-width="2.2" transform="translate(.8 1.6)"/><ellipse rx="${f1(r + 1.2)}" ry="${f1(r * 0.6)}" fill="none" stroke="${INK.red}" stroke-width="1.9"/></g>`;
}
// a string between two pins: `bow` = how far the middle hangs below the straight line (px). ~2 = taut, 8 = easy, 20+ = slack.
// side = -1 lets a slack string fall the other way (away from a card edge it would otherwise lie along).
function stringP([x1, y1], [x2, y2], { bow = 8, w = 1.7, seed = "s", side = 1 }) {
  const rnd = makeRnd("sbs:" + seed), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
  let nx = -dy / len, ny = dx / len;
  if (ny < 0 || (Math.abs(ny) < 0.05 && nx < 0)) { nx = -nx; ny = -ny; }                    // gravity: the bow hangs down
  nx *= side; ny *= side;
  const h = bow / 0.75, a = range(rnd, 0.85, 1.15), b = range(rnd, 0.85, 1.15), lean = range(rnd, 0.26, 0.34);
  const d = `M${f1(x1)} ${f1(y1)}C${f1(x1 + dx * lean + nx * h * a)} ${f1(y1 + dy * lean + ny * h * a)} ${f1(x1 + dx * (1 - lean) + nx * h * b)} ${f1(y1 + dy * (1 - lean) + ny * h * b)} ${f1(x2)} ${f1(y2)}`;
  return `<path d="${d}" transform="translate(.8 2)" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="${w}"/><path d="${d}" fill="none" stroke="${INK.red}" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" transform="translate(-.3 -.5)" fill="none" stroke="#f08a8e" stroke-opacity=".35" stroke-width=".6"/>`;
}

// ── papers: flat colour, a few slow patches, aged edges, and ONE shared grain tile (the desk's) printed over ink and paper ─
const STOCK = {
  card: { fill: INK.paperHi, hi: "#fbf7ee", lo: INK.paperLo },        // index card
  list: { fill: INK.paper, hi: INK.paperHi, lo: INK.paperLo },        // a page torn from a pad
  kraft: { fill: INK.kraft, hi: "#dcbf8a", lo: INK.kraftLo },         // manila folder
  coal: { fill: "#2c2723", hi: "#3d362f", lo: "#15110e" },            // black card stock
  tag: { fill: "#f6f0e4", hi: "#fffaf0", lo: INK.paperLo },           // typed label
};
const stockDefs = () => Object.entries(STOCK).filter(([k]) => k !== "tag").map(([k, s]) => `<radialGradient id="sb-${k}-lt"><stop offset="0" stop-color="${s.hi}" stop-opacity=".9"/><stop offset="1" stop-color="${s.hi}" stop-opacity="0"/></radialGradient><radialGradient id="sb-${k}-dk"><stop offset="0" stop-color="${s.lo}" stop-opacity=".95"/><stop offset="1" stop-color="${s.lo}" stop-opacity="0"/></radialGradient><radialGradient id="sb-${k}-vg" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="${s.lo}" stop-opacity="0"/><stop offset="1" stop-color="${s.lo}" stop-opacity=".45"/></radialGradient>`).join("");

// `inner` is drawn on the paper under the grain, so the ink gets paper tooth too
function paperFill(stock, w, h, seed, clipId, inner = "", { mot = 0.55 } = {}) {
  const s = STOCK[stock], rnd = makeRnd("pf:" + seed);
  let m = "";
  for (let i = 0, n = 3 + Math.round((w * h) / 70000); i < n; i++) {
    const light = i % 2 === 0;
    m += `<ellipse cx="${f1(rnd() * w)}" cy="${f1(rnd() * h)}" rx="${f1(range(rnd, 0.2, 0.45) * w)}" ry="${f1(range(rnd, 0.25, 0.7) * h)}" fill="url(#sb-${stock}-${light ? "lt" : "dk"})" opacity="${+((light ? 0.3 : 0.28) * mot / 0.55).toFixed(2)}"/>`;
  }
  return `<g clip-path="url(#${clipId})"><rect width="${f1(w)}" height="${f1(h)}" fill="${s.fill}"/>${m}<rect width="${f1(w)}" height="${f1(h)}" fill="url(#sb-${stock}-vg)"/>${inner}<rect width="${f1(w)}" height="${f1(h)}" fill="url(#sbd-grain)"/></g>`;
}

// a typed label on a paper tag: the tag stock, a hair of grain, the label in black over a red that did not register, one piece of tape
function labelStrip(V, text, { x, y, rot, h = 32, padL = 20, padR = 20, tapeAt = "right", seed }) {
  const size = V.label, lw = typedWidth(text, size, V.ltrack), sw = lw + padL + padR, base = h / 2 + size * 0.29;
  const tp = tapeAt === "right" ? tapeP({ x: sw - 12, y: h - 3, w: 38, h: 16, rot: -28, seed: seed + "t", opacity: 0.85 })
    : tapeAt === "left" ? tapeP({ x: 5, y: 3, w: 38, h: 16, rot: 33, seed: seed + "t", opacity: 0.85 }) : "";
  const svg = `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot} ${f1(sw / 2)} ${f1(h / 2)})"><g filter="url(#sb-sh3)"><rect width="${f1(sw)}" height="${h}" fill="${STOCK.tag.fill}"/></g><rect width="${f1(sw)}" height="${h}" fill="url(#sbd-grain)"/>${typed(text, { x: padL, y: base, size, track: V.ltrack, fill: INK.black, faint: 0, under: INK.red, seed: "lbl" + seed })}${tp}</g>`;
  // a point in the strip's own frame -> the frame it was placed in
  const a = rad(rot), pt = (px, py) => { const ex = px - sw / 2, ey = py - h / 2; return [x + sw / 2 + ex * Math.cos(a) - ey * Math.sin(a), y + h / 2 + ex * Math.sin(a) + ey * Math.cos(a)]; };
  return { svg, w: sw, h, pt };
}

// ── a printed row of the list: logo, then the name typed beside it ────────────────────────────────────────────────────
// A variant fixes everything that repeats: logo cell, gap, row pitch, paddings (all on the 8 / 16 / 24 / 48 scale) and which long
// name wraps onto two lines.
const DESK = { w: 860, icon: 48, gap: 8, pitch: 56, label: 28, ltrack: 0, wrap: {}, L: { pad: 16 }, F: { pad: 24, gap: 48 }, B: { padL: 40, padR: 24 }, E: { pad: 24, gap: 16, text0: -14, tpad: 38 } };
const PHONE = { w: 430, icon: 48, gap: 8, pitch: 56, label: 24, ltrack: 20, wrap: { "Tailwind CSS": ["Tailwind", "CSS"] }, L: { pad: 16 }, F: { pad: 16, gap: 16, bottom: 24 }, B: { padL: 40, padR: 24 }, E: { pad: 24, gap: 16, text0: 24, lpad: 34, tpad: 22 } };
const BLACK = INK.black, CREAM = INK.paper;

const lines = (V, n) => V.wrap[n] || [n];
const nameW = (V, n) => Math.max(...lines(V, n).map((t) => typedWidth(t)));
const cellW = (V, n) => V.icon + V.gap + nameW(V, n);
// column-major: the list reads down, then continues in the next column
function grid(V, items, ncols, colGap) {
  const rows = Math.ceil(items.length / ncols), cells = [];
  let x = 0;
  for (let c = 0; c < ncols; c++) {
    const col = items.slice(c * rows, (c + 1) * rows);
    if (!col.length) continue;
    col.forEach((n, r) => cells.push({ n, x, r }));
    x += Math.max(...col.map((n) => cellW(V, n))) + colGap;
  }
  return { cells, rows, w: x - colGap, col1: Math.max(...cells.filter((c) => c.x === 0).map((c) => cellW(V, c.n))) };
}
// returns the logos (to sit inside the roughening filter) and the typed names (outside it)
function rows(V, g, x0, y0, ink) {
  let logos = "", heavy = "", names = "", fleck = "";
  for (const { n, x, r } of g.cells) {
    const rnd = makeRnd("item:" + n), cy = y0 + r * V.pitch + V.pitch / 2, cx = x0 + x + V.icon / 2, ls = lines(V, n), ev = EVENT[n];
    const tx = x0 + x + V.icon + V.gap, base = ls.length === 1 ? [cy + 7] : [cy - 6, cy + 20];
    const o = { cx, cy, size: V.icon, ink, rot: +jitter(rnd, 1.6).toFixed(1), dx: +jitter(rnd, 0.8).toFixed(1), dy: +jitter(rnd, 0.8).toFixed(1), op: +range(rnd, 0.92, 1).toFixed(2) };
    if (ev === "double") logos += logo(n, { ...o, dx: o.dx - 1.6, dy: o.dy + 1.2, op: 0.35 }) + logo(n, o);          // struck twice, a hair apart
    else if (ev === "heavy") heavy += logo(n, { ...o, op: 1 });                                                       // pressed hard: more ink, fewer gaps
    else if (ev === "skew") { logos += logo(n, { ...o, rot: 3.2, skew: -5, op: 1 }); fleck += `<path d="M${f1(cx + 17)} ${f1(cy + 13)}c2.4-.9 4.6.4 4.2 2.6-.4 2.2-3.2 2.6-4.4 1-.8-1.2-.6-2.9.2-3.6zM${f1(cx + 24)} ${f1(cy + 9.5)}a1.2 1.1 0 1 1-.1 0z" fill="${ink}"/>`; }
    else logos += logo(n, o);
    names += ls.map((t, i) => typed(t, { x: tx, y: base[i], fill: ink, seed: n + i })).join("");
  }
  return { logos: `<g mask="url(#sb-km)">${logos}</g>${heavy ? `<g mask="url(#sb-kh)">${heavy}</g>` : ""}${fleck}`, names };
}
const inkLayer = (R) => `<g filter="url(#sb-ink)">${R.logos}</g>${R.names}`;

// Place an object (local coords, w x h) on the desk; gp() maps a local point to the desk for pins and string. `layer` picks what is
// drawn: the object itself ("body") or the tape that went on over the string ("over").
const place = (o, x, y, rot, layer = "body") => `<g transform="translate(${f1(x)} ${f1(y)})${rot ? ` rotate(${rot} ${f1(o.w / 2)} ${f1(o.h / 2)})` : ""}">${o[layer]}</g>`;
const gp = (o, x, y, rot, lx, ly) => { const a = rad(rot), dx = lx - o.w / 2, dy = ly - o.h / 2; return [x + o.w / 2 + dx * Math.cos(a) - dy * Math.sin(a), y + o.h / 2 + dx * Math.sin(a) + dy * Math.cos(a)]; };
const ruleLines = (w, ys, color, x0 = 8) => `<path d="${ys.map((y) => `M${x0} ${f1(y)}H${f1(w - x0)}`).join("")}" stroke="${color}" stroke-width="1" fill="none"/>`;

// ── the four groups ───────────────────────────────────────────────────────────────────────────────────────────────────

// LANGUAGES: two index cards, a typed tag taped across the first. The second is tucked against the first and set lower so its
// rows continue the first card's rows. No string touches this sheet (the one red string is the VOLTGUARD claim, see boardDesk).
function languages(V) {
  const { pad } = V.L, head = 40, top2 = 20, tail = 16;
  const [g1, g2] = [grid(V, ["Python", "JavaScript", "TypeScript"], 1, 0), grid(V, ["HTML", "CSS"], 1, 0)];
  const w1 = pad + g1.w + 32, h1 = head + 3 * V.pitch + tail, w2 = pad * 2 + g2.w, h2 = top2 + 2 * V.pitch + (V.L.tail2 ?? 12), dx = w1 - 16, dy = head - top2, r2 = 2.2;
  const strip = labelStrip(V, GROUPS[0].label, { x: V.L.sx ?? -10, y: -10, rot: -1.7, padL: 34, tapeAt: "left", seed: "l" });
  const clip = `<clipPath id="sb-l1"><rect width="${f1(w1)}" height="${h1}"/></clipPath><clipPath id="sb-l2"><rect width="${f1(w2)}" height="${h2}"/></clipPath>`;
  const card1 = paperFill("card", w1, h1, "lang1", "sb-l1", `${ruleLines(w1, [0, 1, 2].map((r) => head + (r + 1) * V.pitch), INK.paperLo)}<path d="M0 ${head - 6}H${f1(w1)}" stroke="${INK.red}" stroke-width="1.8" opacity=".9"/>${inkLayer(rows(V, g1, pad, head, BLACK))}`);
  const card2 = paperFill("card", w2, h2, "lang2", "sb-l2", `${ruleLines(w2, [0, 1].map((r) => top2 + (r + 1) * V.pitch), INK.paperLo)}<path d="M0 ${top2 - 6}H${f1(w2)}" stroke="${INK.red}" stroke-width="1.8" opacity=".9"/>${inkLayer(rows(V, g2, pad, top2, BLACK))}`);
  const body = `<g filter="url(#sb-sh)">${card1}</g><g transform="translate(${f1(dx)} ${dy}) rotate(${r2} ${f1(w2 / 2)} ${f1(h2 / 2)})"><g filter="url(#sb-sh2)">${card2}</g></g>${strip.svg}`;
  // a point in card 2's own frame -> this object's frame
  const c2 = (lx, ly) => { const a = rad(r2), ex = lx - w2 / 2, ey = ly - h2 / 2; return [dx + w2 / 2 + ex * Math.cos(a) - ey * Math.sin(a), dy + h2 / 2 + ex * Math.sin(a) + ey * Math.cos(a)]; };
  return { w: dx + w2, h: Math.max(h1, dy + h2), defs: clip, body, w1, h1, w2, h2, c2, head };
}

// FRONTEND AND 3D: a manila folder opened flat, the label on a sticker on its tab, a crease between the two pages
function frontend(V) {
  const { pad, gap } = V.F, g = grid(V, GROUPS[1].items, 2, gap), tabH = 40, lbl = GROUPS[1].label, lw = typedWidth(lbl, V.label, V.ltrack), tabW = lw + 40;
  // `lift` = extra bare paper above the first row, where the pen note is written
  const r0 = tabH + 12 + (V.F.lift ?? 0), w = pad * 2 + g.w, top = tabH, h = r0 + g.rows * V.pitch + (V.F.bottom ?? 12), seam = pad + g.col1 + gap / 2;
  const d = `M0 ${top}H16V0H${f1(16 + tabW)}V${top}H${f1(w)}V${f1(h)}H0Z`;
  const clip = `<clipPath id="sb-fc"><path d="${d}"/></clipPath>`;
  const crease = `<path d="M${f1(seam)} ${top}V${f1(h)}" stroke="${INK.kraftLo}" stroke-width="1.6" opacity=".6"/><path d="M${f1(seam + 2)} ${top}V${f1(h)}" stroke="#e6cf9f" stroke-width="1.4" opacity=".55"/>`;
  const edge = `<path d="M0 ${top}H16V0H${f1(16 + tabW)}V${top}" fill="none" stroke="${INK.kraftLo}" stroke-width="1.3" opacity=".7"/>`;
  const sticker = `<g filter="url(#sb-sh3)"><rect x="24" y="5" width="${f1(tabW - 16)}" height="30" fill="${STOCK.tag.fill}"/></g><rect x="24" y="5" width="${f1(tabW - 16)}" height="30" fill="url(#sbd-grain)"/>${typed(lbl, { x: 24 + (tabW - 16 - lw) / 2, y: 5 + 15 + V.label * 0.29, size: V.label, track: V.ltrack, fill: BLACK, faint: 0, under: INK.red, seed: "lblf" })}`;
  const note = V.F.note ? penNote(V.F.note.text, { ...V.F.note, seed: "voltguard" }) : "";
  const ink = `${crease}${edge}${inkLayer(rows(V, g, pad, r0, BLACK))}${note}`;
  // the tape across the top-right corner
  const tp = V.F.tape || { x: w - 26, y: top + 12, w: 54, h: 22, rot: 38 };
  const body = `<g filter="url(#sb-sh)">${paperFill("kraft", w, h, "front", "sb-fc", ink)}</g>${sticker}${tapeP({ ...tp, seed: "f-tape" })}`;
  // anchors for the string, in the folder's own frame: the centre line of row r, where a name ends, where the second page starts
  return { w, h, defs: clip, body, top, seam, tabEnd: 16 + tabW, rowC: (r) => r0 + r * V.pitch + V.pitch / 2, nameEnd: (n) => pad + V.icon + V.gap + nameW(V, n), col2x: pad + g.col1 + gap };
}

// BACKEND AND AI: a torn sheet of black card stock, cream ink, the label on a tag taped across its top edge
function backend(V) {
  const { padL, padR } = V.B, g = grid(V, GROUPS[2].items, 1, 0), lbl = GROUPS[2].label, head = 32, tail = 8;
  const w = padL + g.w + padR, h = head + g.rows * V.pitch + tail;
  const o = sheetOutline({ x: 0, y: 0, w, h, tear: { bottom: true, left: true }, amp: 3.6, step: 7, seed: "back" });
  const clip = `<clipPath id="sb-bc"><path d="${poly(o.inner)}"/></clipPath>`;
  // the tag is wider than the card and hangs over its left edge; its left end has room for a pin ahead of the first letter
  const sw0 = typedWidth(lbl, V.label, V.ltrack) + 30 + 18, sx = (w - sw0) / 2 + 2;
  const strip = labelStrip(V, lbl, { x: sx, y: -12, rot: -1.4, padL: 30, padR: 18, tapeAt: "right", seed: "b" });
  const body = `<g filter="url(#sb-sh)"><path d="${poly(o.outer)}" fill="${INK.paperHi}"/>${paperFill("coal", w, h, "back", "sb-bc", inkLayer(rows(V, g, padL, head, CREAM)))}</g>${strip.svg}`;
  return { w, h, defs: clip, body, strip, head };
}

// EMBEDDED AND PLATFORMS: a list on a page from a pad, the label typed on a strip of masking tape that holds it to the desk
function embedded(V) {
  const { pad, gap } = V.E, g = grid(V, GROUPS[3].items, 2, gap), lbl = GROUPS[3].label, size = V.label, lw = typedWidth(lbl, size, V.ltrack), head = 36, tail = 12;
  const w = pad * 2 + g.w, h = head + g.rows * V.pitch + tail;
  const clip = `<clipPath id="sb-ec"><rect width="${f1(w)}" height="${h}"/></clipPath>`;
  // the mug was set down where the page ends, lifted, and set down again a hair to the side: it cuts across a rule and off the edge
  const rings = `${ring({ cx: w - 64, cy: h - 6, r: 38, seed: "cup", w: 3.4, op: 0.62, tint: 0.08 })}${ring({ cx: w - 71, cy: h - 14, r: 35, seed: "cup2", w: 2.6, op: 0.46, tint: 0.04 })}`;
  const ink = `${ruleLines(w, [0, 1, 2].map((r) => head + (r + 1) * V.pitch), INK.paperLo)}${rings}${inkLayer(rows(V, g, pad, head, BLACK))}`;
  // the tape runs on past the last letter so a pin can hold its right end; it hangs over the page on the left
  // The tape was put on a little crooked (trot), and the label was typed on the tape, so it is crooked with it.
  const t0 = V.E.text0, tl = t0 - (V.E.lpad ?? 22), tr = t0 + lw + (V.E.tpad ?? 44), tw = tr - tl, tcx = (tl + tr) / 2, trot = V.E.trot ?? -0.8;
  const label = typed(lbl, { x: t0 - tcx, y: size * 0.29, size, track: V.ltrack, fill: BLACK, faint: 0, under: INK.red, seed: "lble" });
  const ty = V.E.ty ?? 4, tp = tapeP({ x: tcx, y: ty, w: tw, h: 36, rot: trot, seed: "emb-label", opacity: 0.9, inner: label });
  // the tape is its own layer ("over"): the string that comes down onto this sheet was strung first and the tape went on over it
  const body = `<g filter="url(#sb-sh)">${paperFill("list", w, h, "emb", "sb-ec", ink)}</g>`;
  // a pin in the left margin, level with row r (dy = how far above or below the row's centre line)
  return { w, h, defs: clip, body, over: tp, head, margin: (r, dy = 0) => [pad / 2, head + r * V.pitch + V.pitch / 2 + dy] };
}

// ── the board ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function dressed(V, H, at, O, pinsSvg, strings) {
  const desk = paperBg({ id: "sbd", w: V.w, h: H, fill: "#161311", hi: "#2b2622", lo: "#080706", mottle: 0.9, vignette: 0.95, seed: "stack-desk" });
  const km = (id, a) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="-30" y="-30" width="600" height="360"><rect x="-30" y="-30" width="600" height="360" fill="#fff"/><rect x="-30" y="-30" width="600" height="360" fill="url(#sbk-grain)"${a < 1 ? ` opacity="${a}"` : ""}/></mask>`;
  const knock = `${grainDefs("sbk", { seed: "stack-ink", size: 72, dark: 0.45, light: 0 })}${km("sb-km", 1)}${km("sb-kh", 0.5)}`;
  const defs = `${desk.defs}${knock}${stockDefs()}${shadowF("sb-sh", { dx: 2, dy: 5, blur: 4, alpha: 0.6 })}${shadowF("sb-sh2", { dx: 1, dy: 2.5, blur: 2.5, alpha: 0.3 })}${shadowF("sb-sh3", { dx: 1.5, dy: 3, blur: 2, alpha: 0.42 })}${inkFilter("sb-ink", { scale: 1.2, freq: 0.8, box: [-30, -30, 600, 360] })}${LOGO_DEFS}${O.L.defs}${O.F.defs}${O.B.defs}${O.E.defs}`;
  // order: desk, the four sheets, the string, then any tape that holds a sheet down over the string, then the pins
  const over = ["F", "B", "L", "E"].filter((k) => O[k].over).map((k) => place(O[k], ...at[k], "over")).join("\n");
  const body = `${desk.body}\n${["F", "B", "L", "E"].map((k) => place(O[k], ...at[k])).join("\n")}\n${strings}${over ? `\n${over}\n` : ""}${pinsSvg}`;
  return { W: V.w, H, defs, body };
}

// The red string is a claim: VOLTGUARD, the flagship case, is built from these four things that are on this board. It runs through
// React and three.js on the folder and ESP32 and MPU6050 on the list, nothing else, and the pen note says so.
const NOTE = "VOLTGUARD";

function boardDesk() {
  const V = { ...DESK, F: { ...DESK.F, lift: 12, note: { text: NOTE, x: 78, y: 72, size: 28, rot: -3, gain: 1 } }, E: { ...DESK.E, trot: -2, ty: 8, tpad: 16 } }, W = V.w;
  const O = { L: languages(V), F: frontend(V), B: backend(V), E: embedded(V) };
  // heights 244 / 208 / 224 / 216 and widths 481 / 250 / 378 / 363: no two objects share a footprint
  const at = { F: [W - 48 - O.F.w, 16, 0.7], B: [48, 32, -1.2] };
  at.L = [48, 282, -1.2];
  at.E = [449, 292, 1.2];
  const H = Math.round(Math.max(at.L[1] + O.L.h, at.E[1] + O.E.h) + 24);
  // React -> three.js down the fold of the folder (the lane between its two pages), then out of its foot onto the list: under the
  // tape, to ESP32 and on to MPU6050 in the left margin.
  const F = (lx, ly) => gp(O.F, ...at.F, lx, ly), E = (r, dy) => gp(O.E, ...at.E, ...O.E.margin(r, dy));
  const R = F(O.F.nameEnd("React") + 26, O.F.rowC(0) + 2), T = F(O.F.seam + 1, O.F.rowC(2) + 2), E1 = E(0, -14), M = E(1, -8);
  const strings = [stringP(R, T, { bow: 3, w: 1.7, seed: "v1" }), stringP(T, E1, { bow: 7, w: 1.7, seed: "v2" }), stringP(E1, M, { bow: 1.5, w: 1.6, seed: "v3" }), tailP(M, { ang: 96, len: 15, curl: -4, w: 1.6 })].join("");
  const pins = wrapP({ x: T[0], y: T[1], ang: 18, r: 8 }) + wrapP({ x: E1[0], y: E1[1], ang: -12 }) + [pinP({ x: R[0], y: R[1], r: 7.5, hl: 10 }), pinP({ x: T[0], y: T[1], r: 8, hl: -25 }), pinP({ x: E1[0], y: E1[1], r: 7.5, hl: 25 }), pinP({ x: M[0], y: M[1], r: 7, hl: -8 })].join("");
  if (process.env.STACK_DEBUG) console.log({ at, H, R, T, E1, M, sizes: Object.fromEntries(Object.entries(O).map(([k, o]) => [k, [f1(o.w), f1(o.h)]])) });
  return dressed(V, H, at, O, pins, strings);
}

function boardPhone() {
  const fw = 384;                                       // the folder's width on a phone (a wider fold lane); its corner tape sits 14 px in from the right edge
  const V = { ...PHONE, L: { ...PHONE.L, tail2: 28, sx: -3 }, F: { ...PHONE.F, gap: 24, lift: 36, tape: { x: fw - 14, y: 48, w: 52, h: 22, rot: 25 }, note: { text: NOTE, x: 206, y: 80, size: 28, rot: -3, gain: 1 } }, E: { ...PHONE.E, trot: -1.6, tpad: 16 } };
  const W = V.w, O = { L: languages(V), F: frontend(V), B: backend(V), E: embedded(V) };
  const gap = 32, at = { L: [28, 24, -1.2] };
  at.F = [W - 24 - O.F.w, at.L[1] + O.L.h + gap, 0.8];
  at.B = [W - 24 - O.B.w, at.F[1] + O.F.h + gap + 4, -1.1];
  at.E = [28, at.B[1] + O.B.h + gap + 8, 1.2];
  const H = Math.round(at.E[1] + O.E.h + 24);
  // The fold lane on a phone is too narrow for a pin beside React: the string starts in the bare strip above React, runs along it to
  // the lane, drops down the fold to three.js, leaves the folder's foot for a pin in the bare desk (BACKEND sits to the right of the
  // string's way down), then runs down the left side of the board, under the tape, to ESP32 and MPU6050.
  const F = (lx, ly) => gp(O.F, ...at.F, lx, ly), E = (r, dy) => gp(O.E, ...at.E, ...O.E.margin(r, dy));
  const R = F(O.F.nameEnd("React") - 34, 66), H1 = F(O.F.seam, 58), T = F(O.F.seam - 4, O.F.rowC(2) + 2);
  const E1 = E(0, -14), M = E(1, -8), H0 = [112, at.F[1] + O.F.h + 24];
  const strings = [stringP(R, H1, { bow: 3, w: 1.7, seed: "w1" }), stringP(H1, T, { bow: 2, w: 1.6, seed: "w2" }), stringP(T, H0, { bow: 5, w: 1.6, seed: "w3" }), stringP(H0, E1, { bow: 4, w: 1.7, seed: "w4" }), stringP(E1, M, { bow: 1.5, w: 1.6, seed: "w5" }), tailP(M, { ang: 96, len: 15, curl: -4, w: 1.6 }), tailP(R, { ang: 186, len: 13, curl: 4, w: 1.7 })].join("");
  const pins = wrapP({ x: H1[0], y: H1[1], ang: 12, r: 8 }) + wrapP({ x: T[0], y: T[1], ang: 18, r: 8 }) + wrapP({ x: H0[0], y: H0[1], ang: -14 }) + [pinP({ x: R[0], y: R[1], r: 7.5, hl: 10 }), pinP({ x: H1[0], y: H1[1], r: 8, hl: 35 }), pinP({ x: T[0], y: T[1], r: 8, hl: -25 }), pinP({ x: H0[0], y: H0[1], r: 7.5, hl: 30 }), pinP({ x: E1[0], y: E1[1], r: 7.5, hl: 25 }), pinP({ x: M[0], y: M[1], r: 7, hl: -8 })].join("");
  if (process.env.STACK_DEBUG) console.log({ at, H, R, H1, T, H0, E1, M, sizes: Object.fromEntries(Object.entries(O).map(([k, o]) => [k, [f1(o.w), f1(o.h)]])) });
  return dressed(V, H, at, O, pins, strings);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const OUT = process.argv[2] || "assets/case/stack.svg", OUT_M = process.argv[3] || (process.argv[2] ? process.argv[2].replace(/\.svg$/i, "-m.svg") : "assets/case/stack-m.svg");
  const title = "What I work with: languages, frontend and 3D, backend and AI, embedded and platforms, printed on index cards, a manila folder, a torn sheet and a taped list.";
  const desc = GROUPS.map((g) => `${g.label}: ${g.items.join(", ")}.`).join(" ");
  for (const [file, b] of [[OUT, boardDesk()], [OUT_M, boardPhone()]]) writeSvg(file, svgDoc({ w: b.W, h: b.H, title, desc, defs: b.defs + typedDefs(), body: b.body }));
}
