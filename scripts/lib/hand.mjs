// Hand-drawn marks: what a person does to a case file with a marker or a pen. Zero dependencies.
//
// Every mark is a FILLED outline (never a stroked line), so the weight is uneven like a real pen: it lands light, presses
// in mid-stroke with slow pressure drift, flicks out thin where the pen lifts, and ends are round. The centreline is a
// Catmull-Rom curve with slow wander + a touch of tremor, the outline is simplified (Douglas-Peucker, max 0.13-0.22px
// off) and written as relative path data with 1 decimal. Typical path data: underline/strike/check/cross 0.2-0.3 KB,
// arrow/box/bracket 0.3-0.8 KB, circle 0.8-1.1 KB (1.8 KB for a very big one), highlight 0.15 KB. Hatch (about 0.1 KB per
// line) and wavy marks (about 4 B per px of length) grow with their size. Same seed = same bytes. No glow, no gradients.
//
// Recommended pen widths (PEN): marks around 60-90px headline text w 7 (6-8, 9 only for a poster hit); marks around
// 20-28px body text w 3.4 (3-4; 2.4 reads as ballpoint); hatch lines w 1.8 (1.3-2.2). `rough`: .3 tidy, .5 default, .7+ scrappy.
//
// Common options (last argument of every function):
//   w        nominal pen width in px (each mark has its own default; PEN holds the recommended ones)
//   seed     string|number. Default is derived from the arguments, so marks at different spots already differ
//   fill     colour string (default INK.black)
//   opacity  0..1 (default 1; omitted from the output when 1)
//   rough    0..1 wobble / lopsidedness / pressure drift (default 0.5; 0 = clean ruled stroke, 1 = scrappy)
//   attrs    extra attribute text appended to the element, e.g. 'filter="url(#ink)"' (see inkFilter)
//   blend    CSS mix-blend-mode, e.g. "multiply" (optional; only highlight really wants it)
//
// Marks. Positions are px in the SVG's own coordinates (y down). Each returns ONE <path> (highlight with layers:2: a <g> of two).
//   brush(points, o)                      variable-width stroke through [[x,y],...]; o.smooth=false for a polyline,
//                                         o.taper=[startK,endK] width factors at the ends (default [.6,.28]), o.ramp=[px,px]
//   scrawlCircle(cx, cy, rx, ry, o)       marker loop in one go, lopsided, overshoots its own start and lifts off with a flick.
//                                         o.turns (1..1.15; default 1.08-1.18 by seed), o.tilt (deg), o.gap (px the end lands
//                                         outside(+) / inside(-) the start; default 1.2-2.3 pen widths, capped by the loop size),
//                                         o.dir "cw"|"ccw" (default by seed), o.start (deg, -90 = top). Default w 5
//   scrawlUnderline(x1, x2, y, o)         o.double (quick 2nd pass, shorter, usually back the other way), o.wave (px amplitude),
//                                         o.period (px). Default w 4
//   scrawlArrow(x1, y1, x2, y2, o)        curved shaft + hand-made two-stroke head. o.curve (signed fraction of length, + bows to
//                                         the right of travel), o.head (px barb length). Default w 4
//   scrawlCheck(x, y, size, o)            tick, (x,y) is the CENTRE of a size x size box. Default w = size*.11
//   scrawlCross(x, y, size, o)            X mark, same box convention, two uneven strokes
//   scrawlBox(x, y, w, h, o)              four strokes whose corners overshoot (w,h = box size; the pen width is o.w, default 4)
//   strike(x1, x2, y, o)                  strike-through; o.double for a second quick stroke. Default w 4
//   hatch(x, y, w, h, o)                  pen hatching inside a box: o.density (default 1 = 8px spacing), o.angle (deg, CSS sense,
//                                         default -55 = "/"), o.zigzag (one continuous scribble). Default w 1.5
//   highlight(x, y, w, h, o)              marker bar, ragged slanted ends, translucent. Default fill INK.red at opacity .42 (a washed
//                                         red grease-pencil look that suits the palette). Draw it BEFORE the text, or pass
//                                         blend:"multiply". o.layers 2 adds a second overlapping pass, o.bleed = px past the box
//   bracketL / bracketR (x, y, h, o)      "[" and "]": x is the spine, y the top, h the height, arms point inward. o.depth = arm
//                                         length. Default w 3.5
//   squiggle(x1, x2, y, o)                wavy underline; o.amp, o.period (px). Default w 3
//   scrawlLine(x1, y1, x2, y2, o)         any-angle stroke (connector, pointer, divider); o.bow px. Default w 3.5
//   dot(x, y, r, o)                       hand-inked dot / bullet
//   inkFilter(id, {scale,freq,box})       optional <filter> for the <defs>: roughens edges like ink in paper tooth
//   PEN                                   recommended widths { headline: 7, body: 3.4, fine: 1.8 }
import { INK } from "./tokens.mjs";
import { makeRnd, hashSeed } from "./rng.mjs";

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const mixp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Recommended nominal widths: headline = marks around 60-90px text, body = around 20-28px text, fine = hatch lines / small notes. */
export const PEN = { headline: 7, body: 3.4, fine: 1.8 };

// ---------- plumbing -------------------------------------------------------------------------------------------------

// options + seeded stream. All the "dice" for a mark are rolled up front (R) so overriding one option never reshuffles the rest.
function prep(oo, tag, wDef, ...args) {
  const o = { ...oo, w: oo.w ?? wDef, rough: clamp(oo.rough ?? 0.5, 0, 1) };
  const key = oo.seed != null ? String(oo.seed) : args.map((a) => (typeof a === "number" ? Math.round(a * 10) : String(a))).join(",");
  let h = hashSeed(tag + "|" + key);                       // murmur finaliser: neighbouring seeds ("1","2") must not give neighbouring dice
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  const rnd = makeRnd(h >>> 0);
  rnd(); rnd(); rnd();
  return { o, rnd, R: Array.from({ length: 24 }, rnd) };
}

// smooth 1D value noise, about -1..1, feature size ~wl
function noise(rnd, wl) {
  const v = Array.from({ length: 40 }, () => rnd() * 2 - 1);
  return (s) => { const t = s / wl, i = Math.floor(t); return lerp(v[((i % 40) + 40) % 40], v[(((i + 1) % 40) + 40) % 40], sstep(t - i)); };
}

// centripetal Catmull-Rom through P, returned as a dense polyline
function spline(P, step) {
  const n = P.length;
  const E = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]], ...P, [2 * P[n - 1][0] - P[n - 2][0], 2 * P[n - 1][1] - P[n - 2][1]]];
  const out = [P[0]];
  for (let i = 1; i < n; i++) {
    const p0 = E[i - 1], p1 = E[i], p2 = E[i + 1], p3 = E[i + 2];
    const t1 = Math.sqrt(dist(p0, p1)) || 1e-3, t2 = t1 + (Math.sqrt(dist(p1, p2)) || 1e-3), t3 = t2 + (Math.sqrt(dist(p2, p3)) || 1e-3);
    const m = Math.max(2, Math.ceil(dist(p1, p2) / (step * 0.75)));
    for (let j = 1; j <= m; j++) {
      const t = t1 + ((t2 - t1) * j) / m;
      const A1 = mixp(p0, p1, t / t1), A2 = mixp(p1, p2, (t - t1) / (t2 - t1)), A3 = mixp(p2, p3, (t - t2) / (t3 - t2));
      out.push(mixp(mixp(A1, A2, t / t2), mixp(A2, A3, (t - t1) / (t3 - t1)), (t - t1) / (t2 - t1)));
    }
  }
  return out;
}

// equal arc-length samples
function resample(pts, step) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
  const L = cum[cum.length - 1];
  if (L < 1e-6) return [pts[0], pts[0]];
  const n = Math.max(2, Math.round(L / step) + 1), out = [];
  for (let k = 0, j = 0; k < n; k++) {
    const s = (L * k) / (n - 1);
    while (j < pts.length - 2 && cum[j + 1] < s) j++;
    out.push(mixp(pts[j], pts[j + 1], (s - cum[j]) / (cum[j + 1] - cum[j] || 1)));
  }
  return out;
}

const dense = (P, smooth = true, step = 2) => (P.length < 2 ? P : resample(smooth && P.length > 2 ? spline(P, step) : P, step));

// The pen. Centreline C (dense, roughly even) -> closed outline ring [[x,y],...] whose width follows pressure.
// e: { taper:[k0,k1] end widths as a fraction of w, ramp:[px,px] how long the ends take to reach full width,
//      wob (wander multiplier), wl (wander feature size), nib (0..1: heavier on downstrokes, like a brush pen) }
function outline(C, o, rnd, e = {}) {
  const n = C.length;
  if (n < 2) return null;
  const { w, rough } = o, wob = e.wob ?? 1, nib = e.nib ?? 0;
  const s = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + dist(C[i - 1], C[i]);
  const L = s[n - 1];
  if (L < 0.6) return null;
  const nLo = noise(rnd, e.wl ?? clamp(L / 2.4, 34, 190)), nHi = noise(rnd, 8 + w), nW = noise(rnd, clamp(L / 2.5, 26, 100));
  const nE1 = noise(rnd, 11), nE2 = noise(rnd, 11);
  const aLo = wob * rough * 0.36 * Math.sqrt(L), aHi = wob * rough * (0.5 + 0.06 * w);
  const aW = (e.wn ?? 1) * (0.08 + 0.34 * rough), aE = 0.03 + 0.1 * rough;
  const [k0, k1] = e.taper ?? o.taper ?? [0.6, 0.28];
  const r0 = Math.min(L * 0.4, (e.ramp ?? o.ramp)?.[0] ?? clamp(L * 0.06, 2 * w, 6 * w));
  const r1 = Math.min(L * 0.45, (e.ramp ?? o.ramp)?.[1] ?? clamp(L * 0.13, 3 * w, 11 * w));
  const left = [], right = [], cen = [], hws = [], ang = [];
  for (let i = 0; i < n; i++) {
    const a = C[i > 0 ? i - 1 : 0], b = C[i < n - 1 ? i + 1 : n - 1];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const m = Math.hypot(dx, dy) || 1;
    dx /= m; dy /= m;
    const nx = -dy, ny = dx, si = s[i], d = aLo * nLo(si) + aHi * nHi(si);
    const px = C[i][0] + nx * d, py = C[i][1] + ny * d;
    let k = 1;
    if (si < r0) k = lerp(k0, 1, sstep(si / r0));
    if (L - si < r1) k = Math.min(k, lerp(k1, 1, sstep((L - si) / r1)));
    if (nib) k *= clamp(1 + nib * dy, 0.35, 1.8);
    const half = Math.max(0.3, (w * k * (1 + aW * nW(si))) / 2), hl = half * (1 + aE * nE1(si)), hr = half * (1 + aE * nE2(si));
    left.push([px + nx * hl, py + ny * hl]);
    right.push([px - nx * hr, py - ny * hr]);
    cen.push([px, py]); hws.push(half); ang.push(Math.atan2(ny, nx));
  }
  const M = clamp(Math.round(w * 1.5) + 1, 3, 7), cap = (i, a0) => Array.from({ length: M - 1 }, (_, k) => { const a = a0 - (Math.PI * (k + 1)) / M; return [cen[i][0] + hws[i] * Math.cos(a), cen[i][1] + hws[i] * Math.sin(a)]; });
  return [...left, ...cap(n - 1, ang[n - 1]), ...right.reverse(), ...cap(0, ang[0] - Math.PI)];
}

// Douglas-Peucker on a closed ring
function simplify(P, tol) {
  const n = P.length;
  if (n < 6) return P;
  const keep = new Uint8Array(n);
  let far = 1, fd = 0;
  keep[0] = 1;
  for (let i = 1; i < n; i++) { const d = dist(P[0], P[i]); if (d > fd) { fd = d; far = i; } }
  keep[far] = 1;
  const stack = [[0, far], [far, n]];
  while (stack.length) {
    const [a, b] = stack.pop();
    if (b - a < 2) continue;
    const A = P[a], B = P[b % n], dx = B[0] - A[0], dy = B[1] - A[1], len2 = dx * dx + dy * dy;
    let md = -1, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const p = P[i], t = len2 < 1e-9 ? 0 : clamp(((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / len2, 0, 1);
      const d = Math.hypot(p[0] - A[0] - dx * t, p[1] - A[1] - dy * t);
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return P.filter((_, i) => keep[i]);
}

// integer tenths -> shortest string ("0.5" -> ".5", "-0.5" -> "-.5"); numbers butt together where the syntax allows
const T = (v) => { if (!v) return "0"; const a = Math.abs(v), i = (a / 10) | 0, f = a % 10; return (v < 0 ? "-" : "") + (i || "") + (f ? "." + f : ""); };
function pathData(rings) {
  let d = "";
  for (const r of rings) {
    if (!r || !r.every((q) => Number.isFinite(q[0]) && Number.isFinite(q[1]))) continue;   // degenerate input: draw nothing rather than emit NaN
    const P = [];
    for (const [x, y] of r) { const X = Math.round(x * 10), Y = Math.round(y * 10), q = P[P.length - 1]; if (!q || q[0] !== X || q[1] !== Y) P.push([X, Y]); }
    if (P.length > 1 && P[0][0] === P[P.length - 1][0] && P[0][1] === P[P.length - 1][1]) P.pop();
    if (P.length < 3) continue;
    d += `M${T(P[0][0])} ${T(P[0][1])}l`;
    let prev = "";
    for (let i = 1; i < P.length; i++) {
      for (const v of [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]]) {
        const t = T(v);
        d += !prev || t[0] === "-" || (t[0] === "." && prev.includes(".")) ? t : " " + t;
        prev = t;
      }
    }
    d += "z";
  }
  return d;
}

const tolOf = (w) => clamp(0.09 + 0.02 * w, 0.13, 0.22);   // max deviation (px) allowed when thinning the outline: invisible at 1x, 2x and most of 4x
function emit(rings, o) {
  const d = pathData(rings.map((r) => r && simplify(r, o.tol ?? tolOf(o.w))));
  if (!d) return "";
  const op = o.opacity != null && o.opacity < 1 ? ` opacity="${+o.opacity.toFixed(2)}"` : "";
  return `<path d="${d}" fill="${o.fill ?? INK.black}"${op}${o.blend ? ` style="mix-blend-mode:${o.blend}"` : ""}${o.attrs ? " " + o.attrs : ""}/>`;
}

// A near-straight stroke from A to B: slope drift, bow, a landing at the start, a flick (or droop) at the end, optional wave.
// r = at least 7 dice. Returns a dense centreline.
function straight(ax, ay, bx, by, r, o, e = {}) {
  const L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, s2 = Math.max(o.rough * 2, 0.2);
  const slope = (r[0] - (e.slopeBias ?? 0.5)) * 0.03 * s2 * Math.min(L, 500), bow = (r[1] - 0.5) * 0.04 * s2 * Math.min(L, 420);
  const wk = Math.min(o.w, 5.5);                                           // a pen lift flicks a few px whatever the pen: do not scale it with fat pens
  const fl = clamp((r[2] - 0.35) * (e.flick ?? 3.2) * wk * s2, -0.08 * L, 0.12 * L), fd = clamp(L * 0.07, 6, 26);
  const lead = clamp((r[6] - 0.5) * 0.9 * wk * s2, -0.04 * L, 0.04 * L), ld = clamp(L * 0.05, 5, 18);
  const N = Math.max(3, Math.round(L / 2.5)), P = [];
  let ph = r[3] * TAU;
  const nA = noise(makeRnd(Math.floor(r[4] * 4e9)), 75), nF = noise(makeRnd(Math.floor(r[5] * 4e9)), 60);
  for (let i = 0; i <= N; i++) {
    const t = i / N, s = L * t;
    let off = slope * (t - 0.5) + bow * 4 * t * (1 - t) - fl * sstep((s - (L - fd)) / fd) + lead * (1 - sstep(s / ld));
    if (e.wave) {
      if (i) ph += (TAU * (L / N)) / (e.period * (1 + 0.2 * nF(s)));
      off += e.wave * (1 + 0.3 * nA(s)) * (Math.sin(ph) + 0.09 * Math.sin(2 * ph + r[6] * TAU)) * sstep(s / 10) * sstep((L - s) / 10 + 0.2);
    }
    P.push([ax + ux * s + nx * off, ay + uy * s + ny * off]);
  }
  return P;
}

// ---------- the generic brush ------------------------------------------------------------------------------------------

/** Variable-width stroke through [[x,y],...]. Opts: w (4), taper [startK,endK], ramp [px,px], smooth (true), plus the common ones. */
export function brush(points, oo = {}) {
  const { o, rnd } = prep(oo, "brush", 4, points.flat());
  if (points.length === 1) return dot(points[0][0], points[0][1], o.w / 2, oo);
  return emit([outline(dense(points, oo.smooth !== false), o, rnd)], o);
}

/** Any-angle stroke from A to B with a slight bow, slope drift and an end flick. o.bow = extra bow in px (+ sags to the right of travel). */
export function scrawlLine(x1, y1, x2, y2, oo = {}) {
  const { o, rnd, R } = prep(oo, "line", 3.5, x1, y1, x2, y2);
  const C = straight(x1, y1, x2, y2, R, o, { flick: 2 });
  if (oo.bow) { const L = Math.hypot(x2 - x1, y2 - y1) || 1; C.forEach((p, i) => { const t = i / (C.length - 1), k = 4 * t * (1 - t) * oo.bow; p[0] += (-(y2 - y1) / L) * k; p[1] += ((x2 - x1) / L) * k; }); }
  return emit([outline(C, o, rnd)], o);
}

/** Hand-inked dot / bullet: slightly lopsided, a hair heavier on one side. r is the nominal radius. */
export function dot(x, y, r, oo = {}) {
  const { o, rnd, R } = prep(oo, "dot", r * 2, x, y, r);
  const n = noise(rnd, 3), tl = (R[0] - 0.5) * 0.6, sq = 1 + (R[1] - 0.5) * 0.3 * Math.max(o.rough * 2, 0.2), P = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU, k = 1 + 0.12 * o.rough * 2 * n(i * 3.1 + R[2] * 40) + 0.08 * Math.cos(a - R[3] * TAU);
    P.push([x + Math.cos(a) * r * k * sq * Math.cos(tl) - Math.sin(a) * r * k / sq * Math.sin(tl), y + Math.cos(a) * r * k * sq * Math.sin(tl) + Math.sin(a) * r * k / sq * Math.cos(tl)]);
  }
  return emit([P], o);
}

// ---------- circles, underlines, arrows ----------------------------------------------------------------------------------

/**
 * Marker loop in one go. Never a clean ellipse: a squarish, lumpy oval whose lumps do not repeat on the second lap, drawn as a
 * slow spiral so the end lands beside the start (o.gap), a short lead-in hook at the start and a flick as the pen lifts.
 */
export function scrawlCircle(cx, cy, rx, ry, oo = {}) {
  rx = Math.max(Math.abs(rx), 0.5); ry = Math.max(Math.abs(ry), 0.5);
  const { o, rnd, R } = prep(oo, "circle", 5, cx, cy, rx, ry);
  const { w, rough } = o, s2 = Math.max(rough * 2, 0.25);
  const dir = o.dir === "cw" || o.dir === 1 ? 1 : o.dir === "ccw" || o.dir === -1 ? -1 : R[0] < 0.5 ? -1 : 1;
  const th0 = (o.start ?? -200 + R[1] * 190) * RAD;                       // starts anywhere on the upper half
  const tilt = (o.tilt ?? -3 + (R[2] - 0.5) * 9 * s2) * RAD;
  const turns = o.turns ?? 1.08 + R[3] * 0.1;
  const rm = (rx + ry) / 2, mn = Math.min(rx, ry), cap = (v, k) => clamp(v, -k * mn, k * mn);   // random defaults never exceed a fraction of the loop
  const gap = o.gap ?? cap((R[4] < 0.5 ? -1 : 1) * (1.2 + R[5] * 1.1) * w * s2, 0.3);
  const sqF = clamp(0.25 + 0.6 * (Math.max(rx, ry) / Math.min(rx, ry) - 1), 0.25, 1);   // round loops stay round, long ones get squarer
  const nSup = 2 + R[6] * 0.7 * s2 * sqF;                                  // >2: a bit squarer, like a loop round a word
  const A = [(0.4 + R[7]) * 0.07, (0.4 + R[9]) * 0.05, (0.4 + R[11]) * 0.03, (0.3 + R[14]) * 0.02].map((a) => a * s2), Ph = [R[8], R[10], R[12], R[15]].map((p) => p * TAU);
  const flick = cap((R[13] - 0.4) * 3 * w * s2, 0.25), lead = cap((R[16] - 0.5) * 2.2 * w * s2, 0.16), nz = noise(rnd, 0.2);
  const N = Math.ceil((turns * TAU * Math.max(rx, ry)) / 2) + 20, ct = Math.cos(tilt), st = Math.sin(tilt), C = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, th = th0 + dir * TAU * turns * t, c = Math.cos(th), sn = Math.sin(th);
    let lump = 0;
    for (let k = 0; k < 4; k++) lump += A[k] * Math.cos((k + 1) * th - Ph[k]);
    const rho = (1 + (gap / rm) * (t - 0.5)) * (1 + lump + 0.035 * s2 * nz(t)) + (flick / rm) * sstep((t - 0.86) / 0.14) + (lead / rm) * (1 - sstep(t / 0.06));
    const X = rx * Math.sign(c) * Math.abs(c) ** (2 / nSup) * rho, Y = ry * Math.sign(sn) * Math.abs(sn) ** (2 / nSup) * rho;
    C.push([cx + X * ct - Y * st, cy + X * st + Y * ct]);
  }
  return emit([outline(resample(C, 2.2), o, rnd, { wob: 0.55, nib: 0.16, taper: o.taper ?? [0.6, 0.2] })], o);
}

function ulMark(tag, wDef, oo, x1, x2, y, eBase) {
  const { o, rnd, R } = prep(oo, tag, wDef, x1, x2, y);
  const { w, rough } = o, L = Math.abs(x2 - x1), dir = x2 >= x1 ? 1 : -1, s2 = Math.max(rough * 2, 0.2);
  const wave = o.wave ?? eBase.wave, period = o.period ?? Math.max(16, w * 6.5 + 6);
  const e = { ...eBase, wave, period }, nib = wave ? 0.3 : 0;
  const rings = [outline(straight(x1, y, x2, y, R, o, e), o, rnd, { wob: 0.8, nib })];
  if (o.double) {
    const a = L * (0.03 + R[8] * 0.07), b = L * (0.02 + R[9] * 0.07), back = R[10] < 0.7;
    const yy = y + w * (1.5 + R[11] * 1.0) + 1.5, r2 = [R[12], R[13], R[14], R[15], R[16], R[17], R[18]];
    const [xa, xb] = back ? [x2 - dir * b, x1 + dir * a] : [x1 + dir * a, x2 - dir * b];
    rings.push(outline(straight(xa, yy + (R[19] - 0.5) * 2 * s2, xb, yy + (R[20] - 0.5) * 3 * s2, r2, o, e), o, rnd, { wob: 0.8, taper: [0.5, 0.2], nib }));
  }
  return emit(rings, o);
}

/** Underline. o.double adds a quick second pass (shorter, usually back the other way); o.wave (px) turns it wobbly. Default w 4. */
export const scrawlUnderline = (x1, x2, y, oo = {}) => ulMark("ul", 4, oo, x1, x2, y, {});
/** Strike-through at height y: a faster, flatter slash that tends to rise to the right. o.double adds a second pass. Default w 4. */
export const strike = (x1, x2, y, oo = {}) => ulMark("strike", 4, oo, x1, x2, y, { slopeBias: 0.72, flick: 2.2 });
/** Wavy underline. o.amp (px, default from w), o.period (px, default from w). Default w 3. */
export const squiggle = (x1, x2, y, oo = {}) => ulMark("sq", 3, { ...oo, wave: oo.amp ?? Math.max(3, (oo.w ?? 3) * 1.1 + 1.2) }, x1, x2, y, { flick: 1 });

/** Curved shaft + hand-made two-stroke head. o.curve signed fraction of length (+ bows right of travel), o.head barb length px. Default w 4. */
export function scrawlArrow(x1, y1, x2, y2, oo = {}) {
  const { o, rnd, R } = prep(oo, "arrow", 4, x1, y1, x2, y2);
  const { w, rough } = o, s2 = Math.max(rough * 2, 0.2), L = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, nx = -uy, ny = ux;
  const curve = o.curve ?? (R[0] < 0.5 ? -1 : 1) * (0.07 + R[1] * 0.13);
  const cx = (x1 + x2) / 2 + nx * 2 * curve * L, cy = (y1 + y2) / 2 + ny * 2 * curve * L;
  const N = Math.max(8, Math.round(L / 2.5)), C = [];
  for (let i = 0; i <= N; i++) { const t = i / N, a = (1 - t) ** 2, b = 2 * (1 - t) * t, c = t * t; C.push([a * x1 + b * cx + c * x2, a * y1 + b * cy + c * y2]); }
  const rings = [outline(C, o, rnd, { wob: 0.6, taper: [0.55, 0.85] })];
  const tx = x2 - cx, ty = y2 - cy, tl = Math.hypot(tx, ty) || 1, ex = tx / tl, ey = ty / tl;           // tip tangent
  const head = o.head ?? clamp(5.2 * w + 0.07 * L, 11, Math.max(11, L * 0.42));
  const barb = (sign, k) => {
    const al = (25 + R[2 + k] * 14 + 4 * s2) * RAD * sign, len = head * (0.82 + R[4 + k] * 0.32);
    const dx = -(ex * Math.cos(al) - ey * Math.sin(al)), dy = -(ex * Math.sin(al) + ey * Math.cos(al));  // back along the shaft, turned out
    const sx = x2 + ex * (R[6 + k] * 1.4 - 0.3) * w * 0.5 + (R[8 + k] - 0.5) * w * 0.7, sy = y2 + ey * (R[6 + k] * 1.4 - 0.3) * w * 0.5 + (R[10 + k] - 0.5) * w * 0.7;
    const bulge = len * 0.07 * (R[12 + k] - 0.35) * 2 * s2 * -sign;
    const ex1 = sx + dx * len, ey1 = sy + dy * len;
    const mid = [(sx + ex1) / 2 - dy * bulge, (sy + ey1) / 2 + dx * bulge];
    return outline(dense([[sx, sy], mid, [ex1, ey1]]), o, rnd, { wob: 0.3, taper: [0.95, 0.3], ramp: [len * 0.1, len * 0.55] });
  };
  rings.push(barb(1, 0), barb(-1, 1));
  return emit(rings, o);
}

// ---------- ticks, crosses, boxes ---------------------------------------------------------------------------------------

/** Tick. (x,y) is the centre of a size x size box. Short stroke down, long flick up, vertex round and heavy. Default w = size*0.11. */
export function scrawlCheck(x, y, size, oo = {}) {
  const { o, rnd, R } = prep({ ...oo, w: oo.w ?? clamp(size * 0.11, 2.4, 9) }, "check", 4, x, y, size);
  const s2 = Math.max(o.rough * 2, 0.2), j = (k) => (R[k] - 0.5) * 0.09 * s2, P = (u, v) => [x + u * size, y + v * size];
  const A = [-0.48 + j(0), 0.0 + j(1)], V = [-0.17 + j(2), 0.43 + j(3)], B = [0.5 + j(4), -0.52 + j(5)];
  const bow = (0.035 + R[6] * 0.05) * (R[7] < 0.85 ? 1 : -1) * s2, M = mixp(V, B, 0.5);
  const pts = [A, [(A[0] + V[0]) / 2 - 0.02, (A[1] + V[1]) / 2 + 0.03], [V[0] - 0.05, V[1] - 0.07], V, [V[0] + 0.07, V[1] - 0.1], [M[0] + bow, M[1] + bow * 0.7], B].map(([u, v]) => P(u, v));
  return emit([outline(dense(pts), o, rnd, { wob: 0.4, taper: [0.6, 0.18], ramp: [size * 0.1, size * 0.4] })], o);
}

/** X mark. (x,y) is the centre of a size x size box. Two uneven strokes: different angles, lengths and weights, crossing off-centre. */
export function scrawlCross(x, y, size, oo = {}) {
  const { o, rnd, R } = prep({ ...oo, w: oo.w ?? clamp(size * 0.11, 2.4, 9) }, "cross", 4, x, y, size);
  const s2 = Math.max(o.rough * 2, 0.2), j = (k, a) => (R[k] - 0.5) * 2 * a * s2;
  const stroke = (cu, cv, deg, len, bow, flip, wk, k) => {
    const a = (deg + (flip ? 180 : 0)) * RAD, dx = (Math.cos(a) * len) / 2, dy = (Math.sin(a) * len) / 2;
    const pts = [[cu - dx, cv - dy], [cu - Math.sin(a) * bow, cv + Math.cos(a) * bow], [cu + dx, cv + dy]].map(([u, v]) => [x + u * size, y + v * size]);
    return outline(dense(pts), { ...o, w: o.w * wk }, rnd, { wob: 0.4, taper: [0.55 + R[k] * 0.2, 0.2 + R[k + 1] * 0.15] });
  };
  const c2u = j(3, 0.07), c2v = j(4, 0.07);
  return emit([
    stroke(j(0, 0.04), j(1, 0.04), 45 + j(2, 9), 1.28 + j(5, 0.12), j(6, 0.06), R[12] < 0.3, 1, 14),
    stroke(c2u, c2v, -45 + j(7, 9), 1.22 + j(8, 0.14), j(9, 0.06), R[13] < 0.45, 0.84 + R[10] * 0.2, 16),
  ], o);
}

/** Hand-ruled rectangle: four separate strokes, each overshooting (or stopping short of) its corner. (w,h) is the box; pen width is o.w (default 4). */
export function scrawlBox(x, y, bw, bh, oo = {}) {
  const { o, rnd } = prep(oo, "box", 4, x, y, bw, bh);
  const s2 = Math.max(o.rough * 2, 0.25), m = Math.min(bw, bh), cj = (2.6 + m * 0.035) * s2, j = (a) => (rnd() - 0.5) * 2 * a;
  const K = [[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh]].map(([a, b]) => [a + j(cj), b + j(cj)]), rings = [];
  for (let k = 0; k < 4; k++) {
    const a = K[k], b = K[(k + 1) % 4], len = dist(a, b), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, g = 0.4 + s2 * 0.6;
    const pre = (rnd() * 6.5 - 2) * g, ov = (rnd() * 9 - 1) * g * (k === 3 ? 1.2 : 1), bow = j(len * 0.016 * s2 + 0.6);
    const p0 = [a[0] - ux * pre + j(1.2 * s2), a[1] - uy * pre + j(1.2 * s2)], p1 = [b[0] + ux * ov + j(1.2 * s2), b[1] + uy * ov + j(1.2 * s2)];
    const mid = [(p0[0] + p1[0]) / 2 - uy * bow, (p0[1] + p1[1]) / 2 + ux * bow];
    rings.push(outline(dense([p0, mid, p1]), { ...o, w: o.w * (0.85 + rnd() * 0.3) }, rnd, { wob: 0.5, taper: [0.62, 0.38] }));
  }
  return emit(rings, o);
}

// ---------- hatching, highlighter, brackets ---------------------------------------------------------------------------

/** Pen hatching inside a box. o.density (1 = 8px apart), o.angle (deg, CSS sense, default -55 = "/"), o.zigzag (one scribble), default w 1.5. */
export function hatch(x, y, bw, bh, oo = {}) {
  const { o, rnd } = prep(oo, "hatch", 1.5, x, y, bw, bh);
  const s2 = Math.max(o.rough * 2, 0.2), sp = 8 / (o.density ?? 1), a0 = (o.angle ?? -55) * RAD, zz = !!o.zigzag, jit = zz ? 0.42 : 0.18;
  const dx = Math.cos(a0), dy = Math.sin(a0), nx = -dy, ny = dx, cx = x + bw / 2, cy = y + bh / 2;
  const ext = Math.abs((bw / 2) * nx) + Math.abs((bh / 2) * ny), segs = [];
  for (let c = -ext + sp * (0.25 + rnd() * 0.5); c < ext - sp * 0.15; c += sp * (1 - jit + rnd() * 2 * jit)) {
    const a = a0 + (rnd() - 0.5) * (zz ? 0.12 : 0.05) * s2, ddx = Math.cos(a), ddy = Math.sin(a), px = cx + nx * c, py = cy + ny * c;
    let s0 = -1e9, s1 = 1e9, ok = true;
    for (const [p, d, lo, hi] of [[px, ddx, x, x + bw], [py, ddy, y, y + bh]]) {
      if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) ok = false; continue; }
      const t1 = (lo - p) / d, t2 = (hi - p) / d;
      s0 = Math.max(s0, Math.min(t1, t2)); s1 = Math.min(s1, Math.max(t1, t2));
    }
    if (!ok || s1 - s0 < 3) continue;
    const inset = zz ? 3 : 4.5;
    s0 += (rnd() - (zz ? 0.6 : 0.35)) * inset * s2; s1 -= (rnd() - (zz ? 0.6 : 0.35)) * inset * s2;
    if (s1 - s0 > 2) segs.push([[px + ddx * s0, py + ddy * s0], [px + ddx * s1, py + ddy * s1]]);
  }
  const rings = [];
  if (zz) {
    const order = segs.map(([a, b], i) => (i % 2 ? [b, a] : [a, b])), pts = [];
    order.forEach(([p, q], i) => {
      pts.push(p, q);
      if (order[i + 1]) {                                            // the hairpin: its tip lies beyond BOTH line ends (no spikes)
        const p2 = order[i + 1][0], m = mixp(q, p2, 0.5), l = dist(p, q) || 1, ux = (q[0] - p[0]) / l, uy = (q[1] - p[1]) / l;
        const k = Math.abs((q[0] - p2[0]) * ux + (q[1] - p2[1]) * uy) / 2 + 0.7 + rnd() * sp * 0.3;
        pts.push([m[0] + ux * k, m[1] + uy * k]);
      }
    });
    if (pts.length > 1) rings.push(outline(dense(pts), o, rnd, { wob: 0.5, taper: [0.5, 0.35], ramp: [6, 8] }));
  } else for (const [a, b] of segs) {
    const bow = (rnd() - 0.5) * 0.02 * dist(a, b) * s2, m = [(a[0] + b[0]) / 2 - dy * bow, (a[1] + b[1]) / 2 + dx * bow];
    rings.push(outline(dense([a, m, b]), o, rnd, { wob: 0.35, wn: 0.5, taper: [0.22, 0.15] }));
  }
  return emit(rings, { ...o, tol: o.tol ?? 0.26 });
}

// one highlighter pass as a ring: slanted chisel ends, rippling edges, rounded corners
function bar(x0, x1, y, h, R, rnd, rough) {
  const s2 = Math.max(rough * 2, 0.2), slant = h * (0.12 + R[0] * 0.14) * (R[1] < 0.55 ? 1 : -1), sl2 = slant * (0.85 + R[2] * 0.3);
  const tilt = (R[3] - 0.5) * 0.012 * s2 * (x1 - x0), th = h * (1 + (R[4] - 0.5) * 0.08 * s2), amp = 0.5 * s2 + 0.15;
  const nT = noise(rnd, 70), nB = noise(rnd, 55), W = x1 - x0, ty = (xx) => y + tilt * ((xx - x0) / W - 0.5) + amp * nT(xx - x0), by = (xx) => y + th + tilt * ((xx - x0) / W - 0.5) + amp * nB(xx - x0);
  const TL = [x0 + slant / 2, 0], TR = [x0 + W + sl2 / 2, 0], BR = [x0 + W - sl2 / 2, 0], BL = [x0 - slant / 2, 0];
  TL[1] = ty(TL[0]); TR[1] = ty(TR[0]); BR[1] = by(BR[0]); BL[1] = by(BL[0]);
  const edge = (a, b, f) => { const n = Math.max(1, Math.round(Math.abs(b[0] - a[0]) / 12)), out = []; for (let i = 1; i < n; i++) { const xx = lerp(a[0], b[0], i / n); out.push([xx, f(xx)]); } return out; };
  const fil = (p, q, r, rc) => { const u = mixp(p, q, Math.min(0.45, rc / (dist(p, q) || 1))), v = mixp(q, r, Math.min(0.45, rc / (dist(q, r) || 1))); return [u, mixp(mixp(u, v, 0.5), q, 0.55), v]; };
  const rc = Math.min(h * 0.2, 4.5), bulge = h * 0.05;
  const mR = mixp(TR, BR, 0.5), mL = mixp(BL, TL, 0.5);
  return [...fil(mL, TL, mixp(TL, TR, 0.05), rc), ...edge(TL, TR, ty), ...fil(mixp(TR, TL, 0.05), TR, mR, rc), [mR[0] + bulge, mR[1]],
    ...fil(mR, BR, mixp(BR, BL, 0.05), rc), ...edge(BR, BL, by), ...fil(mixp(BL, BR, 0.05), BL, mL, rc), [mL[0] - bulge, mL[1]]];
}

/**
 * Marker bar over a box. Default fill INK.red at opacity .42. Draw it BEFORE the text (or pass blend:"multiply" to sit on top).
 * o.layers 2 adds a second overlapping pass that shows darker where the two meet; o.bleed = px the bar runs past the box.
 */
export function highlight(x, y, bw, bh, oo = {}) {
  const { o, rnd, R } = prep(oo, "hl", 0, x, y, bw, bh);
  o.fill = oo.fill ?? INK.red; o.opacity = oo.opacity ?? 0.42;
  const bleed = o.bleed ?? bh * 0.1, x0 = x - bleed * (0.4 + R[5] * 0.8), x1 = x + bw + bleed * (0.4 + R[6] * 0.8);
  const main = emit([bar(x0, x1, y, bh, R, rnd, o.rough)], o);
  if ((o.layers ?? 1) < 2) return main;
  const R2 = Array.from({ length: 6 }, rnd), w2 = x1 - x0;
  return `<g>${main}${emit([bar(x0 + w2 * (R[9] - 0.5) * 0.06, x1 - w2 * R[10] * 0.08, y + bh * (0.36 + R[7] * 0.1), bh * 0.66, R2, rnd, o.rough)], o)}</g>`;
}

function bracket(side, x, y, h, oo) {
  const { o, rnd, R } = prep(oo, side > 0 ? "brL" : "brR", 3.5, x, y, h);
  const s2 = Math.max(o.rough * 2, 0.2), d = o.depth ?? clamp(h * 0.2, 7, 26), rc = Math.min(d * 0.4, h * 0.18, 7), j = (k, a) => (R[k] - 0.5) * 2 * a * s2;
  const bowOut = (0.6 + R[6] * 1.8) * (R[7] < 0.8 ? 1 : -1) * s2 * Math.min(1, h / 60), sx = (v) => x + side * v;
  const pts = [[sx(d * (0.95 + R[8] * 0.15)), y + j(0, 1.2)], [sx(rc * 1.1), y + j(1, 0.8) - 0.3], [sx(0) + side * j(2, 0.5), y + rc * 0.9],
    [sx(0) - side * bowOut, y + h / 2 + j(3, 2)], [sx(0) + side * j(4, 0.5), y + h - rc * 0.9], [sx(rc * 1.1), y + h + j(5, 0.8) + 0.3], [sx(d * (0.8 + R[9] * 0.2)), y + h + j(10, 1.2)]];
  return emit([outline(dense(pts), o, rnd, { wob: 0.35, taper: [0.7, 0.4], ramp: [d * 0.5, d * 0.5] })], o);
}
/** "[" : x is the spine, y the top, h the height; arms point right. o.depth = arm length (default from h). Default w 3.5. */
export const bracketL = (x, y, h, oo = {}) => bracket(1, x, y, h, oo);
/** "]" : mirror of bracketL, arms point left. */
export const bracketR = (x, y, h, oo = {}) => bracket(-1, x, y, h, oo);

/** Optional <filter> for <defs>: displaces edges a hair, like ink soaking into paper tooth. Apply with attrs: 'filter="url(#id)"'. box = [x,y,w,h] user-space filter region. */
export const inkFilter = (id = "hand-ink", { scale = 1.1, freq = 0.7, box = [-50, -50, 1000, 4000] } = {}) =>
  `<filter id="${id}" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse" x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
