// Small geometry helpers shared by the paper, coffee and spill builders.
import { makeRnd } from "./rng.mjs";

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * (3 - 2 * t);
export const TAU = Math.PI * 2;
export const rad = (deg) => (deg * Math.PI) / 180;
const r1 = (n) => Math.round(n * 10) / 10;
export const pt = (x, y) => `${r1(x)} ${r1(y)}`;

// Smooth 1-D value noise: continuous, in 0..1, deterministic from (seed, x).
export function noise1(seed) {
  const rnd = makeRnd(seed), v = Array.from({ length: 256 }, rnd);
  return (x) => { const i = Math.floor(x), t = smooth(x - i); return lerp(v[((i % 256) + 256) % 256], v[(((i + 1) % 256) + 256) % 256], t); };
}
// Smooth 2-D value noise in 0..1.
export function noise2(seed) {
  const rnd = makeRnd(seed), v = Array.from({ length: 1024 }, rnd);
  const h = (i, j) => { const k = ((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0) % 1024; return v[k]; };
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), tx = smooth(x - i), ty = smooth(y - j); return lerp(lerp(h(i, j), h(i + 1, j), tx), lerp(h(i, j + 1), h(i + 1, j + 1), tx), ty); };
}

// Catmull-Rom spline through points -> cubic bezier path data. closed=true wraps around.
export function spline(points, closed = false, tension = 0.5) {
  const n = points.length; if (n < 2) return "";
  const P = (i) => closed ? points[((i % n) + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  let d = `M${pt(...P(0))}`;
  const last = closed ? n : n - 1, k = tension / 3 * 2; // 0.5 -> classic Catmull-Rom
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    d += `C${pt(p1[0] + (p2[0] - p0[0]) * k / 2 * 1, p1[1] + (p2[1] - p0[1]) * k / 2)} ${pt(p2[0] - (p3[0] - p1[0]) * k / 2, p2[1] - (p3[1] - p1[1]) * k / 2)} ${pt(p2[0], p2[1])}`;
  }
  return closed ? d + "Z" : d;
}
export const poly = (points, closed = true) => "M" + points.map((p) => pt(p[0], p[1])).join("L") + (closed ? "Z" : "");

// A wobbly ring: radius varies smoothly with angle. `lobes` adds a few big bulges (puddle shape).
export function blobPoints(cx, cy, rx, ry, { n = 28, amp = 0.18, lobes = 0, lobeAmp = 0.25, seed = "blob", rot = 0 } = {}) {
  const rnd = makeRnd(seed), nz = noise1(seed + "n"), ph = rnd() * TAU, ph2 = rnd() * TAU, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    let k = 1 + (nz(Math.cos(a) * 2.2 + 8) - 0.5 + (nz(Math.sin(a) * 2.2 + 31) - 0.5)) * amp * 2;
    if (lobes) k += Math.sin(a * lobes + ph) * lobeAmp * 0.5 + Math.sin(a * (lobes + 2) + ph2) * lobeAmp * 0.25;
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return pts;
}

// Binary min-heap keyed by number (used for the coffee spread).
export class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(k, v) { const a = this.a; a.push([k, v]); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return top; }
}
