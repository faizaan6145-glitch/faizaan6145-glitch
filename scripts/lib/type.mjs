// Outlined display type. github.com cannot load custom fonts for SVG-in-<img>, so type is drawn as plain vector paths
// from scripts/lib/glyphs.json (built by scripts/extract-glyphs.mjs from Anton, Courier Prime and DM Serif Display, SIL OFL 1.1).
// Zero dependencies, deterministic, no randomness. All sizes are in px; `track` is in 1/1000 em (like Illustrator / Figma).
//
//   FONTS                          ["anton", "type", "typeBold", "serif", "serifItalic", "hand"]
//                                  "hand" = Covered By Your Grace (marker/ballpoint marginalia) from glyphs-hand.json; see extract-hand.mjs.
//                                  It has no kerning and no % -> <- glyphs (check with has()). Use it for notes, never for body copy.
//   has(font, text)                -> boolean, true when every character has a glyph (arrows exist only in anton: -> <- ; nothing has NE arrow)
//   metrics(font, size)            -> { cap, x, ascent, descent }  px; cap/x = cap and x height, ascent/descent are both positive
//   measure(font, text, opts)      -> advance width in px (kerning and tracking included, no tracking after the last glyph)
//   textPath(font, text, opts)     -> ONE <path .../> string, baseline at y, coordinates baked in (no transforms); "" if nothing to draw
//   textLines(font, lines, opts)   -> one <path> per line, joined with "\n"; line i has baseline y + i * lineHeight * size
//   wrap(font, text, maxWidth, o)  -> string[] (greedy word wrap; "\n" forces a break; a word wider than maxWidth stays whole)
//   bbox(font, text, opts)         -> { x, y, w, h } ink box (exact curve extremes, not advance box) in SVG coordinates (y down)
//
//   opts: { x = 0, y = 0, size = 100, track = 0, anchor = "start" | "middle" | "end", kern = true,
//           fill (omit it and no fill attribute is written, so a parent <g fill> decides), attrs = "" (raw extra attributes),
//           prec = 2 (decimals in the path data), missing = "throw" | "skip" }
//   textLines also takes lineHeight = 1.1 (a multiple of size). wrap/measure take { size, track, kern }.
//   Anchors position the advance box (what measure() returns); use bbox() when you need the ink edges.
//
// Characters in every font: A-Z a-z 0-9, space, . , : ; ! ? ' " ‘ ’ “ ” - – — / \ & ( ) [ ] # @ % + = * _ · • § © ° × … | < > ~ ^ $
//   plus → ← in anton only. Nothing has ↗. Any other character throws (or is dropped with missing: "skip"); a no-break space draws as a space.
// Kerning: anton has its 22 pairs (AV AT LT WA To ...), courier prime has none (monospace, the fonts carry no kerning data), the two
//   dm serif styles have the visible pairs only (letter pairs >= 1.8% em, punctuation pairs >= 4.5%, symbols >= 9%; see extract-glyphs.mjs).
import { readFileSync, existsSync } from "node:fs";

const DATA = JSON.parse(readFileSync(new URL("./glyphs.json", import.meta.url), "utf8"));
// The handwriting face lives in its own file so the five display faces stay inside their size budget.
const HAND = new URL("./glyphs-hand.json", import.meta.url);
if (existsSync(HAND)) Object.assign(DATA, JSON.parse(readFileSync(HAND, "utf8")));
export const FONTS = Object.keys(DATA);

const r2 = (n) => Math.round(n * 100) / 100;
const q = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const hex = (ch) => "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0");
const norm = (ch) => (ch === "\u00a0" ? " " : ch); // a non-breaking space draws as a space (wrap() still never breaks at it)

function fontOf(key) {
  const f = DATA[key];
  if (!f) throw new Error(`type.mjs: unknown font "${key}" (available: ${FONTS.join(", ")})`);
  return f;
}

export function has(font, text) {
  const f = fontOf(font);
  for (const ch of String(text)) if (!f.glyphs[norm(ch)]) return false;
  return true;
}

export function metrics(font, size) {
  const f = fontOf(font), k = size / f.upm;
  return { cap: r2(f.capHeight * k), x: r2(f.xHeight * k), ascent: r2(f.ascent * k), descent: r2(f.descent * k) };
}

// -- layout ------------------------------------------------------------------------------------------------------------
// Pen positions for each glyph, in px relative to the start of the line, plus the total advance width.
function layout(key, text, { size = 100, track = 0, kern = true, missing = "throw" } = {}) {
  const f = fontOf(key), k = size / f.upm, tr = (track / 1000) * size, items = [];
  let pen = 0, prev = null;
  for (let ch of String(text)) {
    ch = norm(ch);
    const g = f.glyphs[ch];
    if (!g) {
      if (missing === "skip") continue;
      throw new Error(`type.mjs: font "${key}" has no glyph for ${JSON.stringify(ch)} (${hex(ch)})${ch === "\n" ? "; use textLines() or wrap() for several lines" : ""}`);
    }
    if (prev !== null) { pen += tr; if (kern) pen += (f.kern[prev + ch] ?? 0) * k; }
    items.push({ g, x: pen });
    pen += g.w * k;
    prev = ch;
  }
  return { f, k, items, width: pen };
}

function startX(x, width, anchor) {
  if (anchor === "start") return x;
  if (anchor === "middle") return x - width / 2;
  if (anchor === "end") return x - width;
  throw new Error(`type.mjs: anchor must be "start", "middle" or "end", got ${JSON.stringify(anchor)}`);
}

export function measure(font, text, opts = {}) {
  return r2(layout(font, text, opts).width);
}

// -- glyph decoding ----------------------------------------------------------------------------------------------------
// glyphs.json paths are: M x y / m dx dy (contour start), h v l q t (relative), Z. Integer font units, y up.
// decode() -> contours [{ sx, sy, segs: [[x, y] | [cx, cy, x, y]] }] in absolute font units (t expanded to a real control point).
const decoded = new WeakMap();
function decode(g) {
  let out = decoded.get(g);
  if (out) return out;
  out = [];
  let c = null, x = 0, y = 0, sx = 0, sy = 0, qx = null, qy = null;
  for (const m of (g.d || "").matchAll(/([MmHhVvLlQqTtZz])([^MmHhVvLlQqTtZz]*)/g)) {
    const op = m[1], n = (m[2].match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    if (op === "M" || op === "m") { x = (op === "m" ? x : 0) + n[0]; y = (op === "m" ? y : 0) + n[1]; sx = x; sy = y; c = { sx, sy, segs: [] }; out.push(c); qx = null; }
    else if (op === "h") { for (const d of n) { x += d; c.segs.push([x, y]); } qx = null; }
    else if (op === "v") { for (const d of n) { y += d; c.segs.push([x, y]); } qx = null; }
    else if (op === "l") { for (let i = 0; i < n.length; i += 2) { x += n[i]; y += n[i + 1]; c.segs.push([x, y]); } qx = null; }
    else if (op === "q") { for (let i = 0; i < n.length; i += 4) { const cx = x + n[i], cy = y + n[i + 1]; x += n[i + 2]; y += n[i + 3]; c.segs.push([cx, cy, x, y]); qx = cx; qy = cy; } }
    else if (op === "t") { for (let i = 0; i < n.length; i += 2) { const cx = qx === null ? x : 2 * x - qx, cy = qx === null ? y : 2 * y - qy; x += n[i]; y += n[i + 1]; c.segs.push([cx, cy, x, y]); qx = cx; qy = cy; } }
    else { x = sx; y = sy; qx = null; } // Z
  }
  decoded.set(g, out);
  return out;
}

// Exact ink bounds of a glyph in font units: end points plus the point of each quadratic where x' or y' is zero.
const boundsOf = new WeakMap();
const extremum = (p0, p1, p2) => { const den = p0 - 2 * p1 + p2; return den ? (p0 - p1) / den : -1; }; // t where d/dt of a quadratic is 0
function bounds(g) {
  let b = boundsOf.get(g);
  if (b) return b;
  b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (x, y) => { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); };
  for (const c of decode(g)) {
    let px = c.sx, py = c.sy;
    add(px, py);
    for (const s of c.segs) {
      if (s.length === 4) {
        for (const t of [extremum(px, s[0], s[2]), extremum(py, s[1], s[3])]) {
          if (t > 0 && t < 1) { const u = 1 - t; add(u * u * px + 2 * u * t * s[0] + t * t * s[2], u * u * py + 2 * u * t * s[1] + t * t * s[3]); }
        }
      }
      px = s[s.length - 2]; py = s[s.length - 1];
      add(px, py);
    }
  }
  if (b.x0 === Infinity) b = null;
  boundsOf.set(g, b);
  return b;
}

// -- output ------------------------------------------------------------------------------------------------------------
// integer i counts units of 10^-prec; print without trailing zeros and without a leading zero (".5", "-.25")
function num(i, prec) {
  if (i === 0) return "0";
  const s = String(Math.abs(i)).padStart(prec + 1, "0");
  const ip = s.slice(0, s.length - prec).replace(/^0$/, ""), fp = prec ? s.slice(s.length - prec).replace(/0+$/, "") : "";
  return (i < 0 ? "-" : "") + ip + (fp ? "." + fp : "");
}

// All glyphs of one line -> one compact path string in px: M (absolute) for the first contour, m (relative to the previous contour's
// start) for the rest, then h v l q t relative, Z. Absolute positions are rounded first and deltas taken from the rounded values,
// so rounding never accumulates. A q becomes t when it is a smooth continuation within one output unit (0.01 px at prec 2).
function pathData(items, x0, y, k, prec) {
  const S = 10 ** prec, tol = prec >= 2 ? 1 : 0;
  let out = "", prev = "", first = true, psx = 0, psy = 0;
  const put = (op, ...v) => {
    const rep = op === prev && "hvlqt".includes(op);
    if (!rep) out += op;
    v.forEach((n, i) => { const s = num(n, prec); out += (i === 0 && !rep) || s[0] === "-" ? s : " " + s; });
    prev = op;
  };
  for (const { g, x: gx } of items) {
    const ox = x0 + gx;
    for (const c of decode(g)) {
      const X = (v) => Math.round((ox + v * k) * S), Y = (v) => Math.round((y - v * k) * S);
      const sx = X(c.sx), sy = Y(c.sy);
      if (first) { put("M", sx, sy); first = false; } else put("m", sx - psx, sy - psy);
      let cx = sx, cy = sy, fx = c.sx, fy = c.sy, ex = null, ey = null; // current point (units), its font coords, effective control of the last q/t
      for (const s of c.segs) {
        if (s.length === 2) {
          const nx = X(s[0]), ny = Y(s[1]);
          if (s[1] === fy) put("h", nx - cx); else if (s[0] === fx) put("v", ny - cy); else put("l", nx - cx, ny - cy);
          cx = nx; cy = ny; ex = null;
        } else {
          const qx = X(s[0]), qy = Y(s[1]), nx = X(s[2]), ny = Y(s[3]);
          const rx = 2 * cx - ex, ry = 2 * cy - ey;
          if (ex !== null && Math.abs(rx - qx) <= tol && Math.abs(ry - qy) <= tol) { put("t", nx - cx, ny - cy); ex = rx; ey = ry; }
          else { put("q", qx - cx, qy - cy, nx - cx, ny - cy); ex = qx; ey = qy; }
          cx = nx; cy = ny;
        }
        fx = s[s.length - 2]; fy = s[s.length - 1];
      }
      put("Z");
      psx = sx; psy = sy;
    }
  }
  return out;
}

export function textPath(font, text, opts = {}) {
  const { x = 0, y = 0, size = 100, anchor = "start", fill, attrs = "", prec = 2 } = opts;
  const { k, items, width } = layout(font, text, opts);
  const d = pathData(items, startX(x, width, anchor), y, k, prec);
  if (!d) return "";
  return `<path d="${d}"${fill === undefined ? "" : ` fill="${q(fill)}"`}${attrs.trim() ? " " + attrs.trim() : ""}/>`;
}

export function textLines(font, lines, opts = {}) {
  const { y = 0, size = 100, lineHeight = 1.1 } = opts;
  const list = typeof lines === "string" ? lines.split("\n") : lines;
  return list.map((line, i) => textPath(font, line, { ...opts, size, y: y + i * lineHeight * size })).filter(Boolean).join("\n");
}

export function wrap(font, text, maxWidth, opts = {}) {
  const lines = [];
  for (const para of String(text).split("\n")) {
    let cur = "";
    for (const word of para.split(/ +/).filter(Boolean)) {
      const cand = cur ? cur + " " + word : word;
      if (!cur || layout(font, cand, opts).width <= maxWidth) cur = cand;
      else { lines.push(cur); cur = word; }
    }
    lines.push(cur);
  }
  return /\S/.test(String(text)) ? lines : [];
}

export function bbox(font, text, opts = {}) {
  const { x = 0, y = 0, anchor = "start" } = opts;
  const { k, items, width } = layout(font, text, opts), x0 = startX(x, width, anchor);
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const { g, x: gx } of items) {
    const e = bounds(g);
    if (!e) continue;
    l = Math.min(l, x0 + gx + e.x0 * k); r = Math.max(r, x0 + gx + e.x1 * k);
    t = Math.min(t, y - e.y1 * k); b = Math.max(b, y - e.y0 * k);
  }
  return l === Infinity ? { x: r2(x0), y: r2(y), w: 0, h: 0 } : { x: r2(l), y: r2(t), w: r2(r - l), h: r2(b - t) };
}
