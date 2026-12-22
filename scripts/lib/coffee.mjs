// Coffee on paper: rings, splotches, drips and splatter, drawn as flat printed shapes (no glow, no gradients).
// All colour comes from scripts/liquid.mjs, so switching the liquid to tea is still a one-line change.
// Every function returns an SVG string. `seed` makes the stain deterministic; change it for a different spill.
//
//   ring({ cx, cy, r })              a cup ring: uneven, broken, darker where it dried
//   splotch({ cx, cy, r })           a puddle with a dark rim, a lighter wet middle, bubbles
//   drip({ x, y, len })              a run that ended in a drop
//   splatter({ cx, cy, r, n, dir })  flung droplets, comet-tailed along `dir` (degrees)
//   spill({ cx, cy, r, ... })        splotch + ring + splatter + drips together, the usual "someone knocked a cup" arrangement
import { L } from "../liquid.mjs";
import { makeRnd, range, jitter, gauss } from "./rng.mjs";
import { spline, blobPoints, rad, TAU, noise1 } from "./geom.mjs";

const r1 = (n) => Math.round(n * 10) / 10;

// The cup ring: a wobbly annulus. Drawn as a thick-and-thin stroke (two offset passes) with gaps where the cup lifted.
export function ring({ cx, cy, r = 38, seed = "ring", w = 3.2, op = 0.62, tint = 0.07, color = L.base, dark = L.deep } = {}) {
  const rnd = makeRnd("ring:" + seed), nz = noise1("ringn:" + seed), n = 36, rx = r * range(rnd, 0.96, 1.04), ry = r * range(rnd, 0.9, 0.99), rot = rnd() * TAU;
  const pts = (k) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, rr = 1 + (nz(i * 0.5) - 0.5) * 0.09 + k; const x = Math.cos(a) * rx * rr, y = Math.sin(a) * ry * rr; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; });
  const outer = pts(0), inner = pts(-0.045), d = spline(outer, true), di = spline(inner, true);
  // gaps: the cup was lifted and set down, so the ring is thin or missing on one stretch
  const len = 100, gapStart = rnd() * len, gap = 7 + rnd() * 9;
  const dash = `${r1(len - gap)} ${r1(gap)}`;
  return `<g fill="none" stroke-linecap="round">
<path d="${d}" fill="${color}" fill-opacity="${tint}" stroke="none"/>
<path d="${d}" stroke="${dark}" stroke-opacity="${op}" stroke-width="${w}" pathLength="${len}" stroke-dasharray="${dash}" stroke-dashoffset="${r1(-gapStart)}"/>
<path d="${di}" stroke="${color}" stroke-opacity="${r1(op * 0.55)}" stroke-width="${r1(w * 0.55)}" pathLength="${len}" stroke-dasharray="${r1(len * 0.62)} ${r1(len * 0.38)}" stroke-dashoffset="${r1(-rnd() * len)}"/>
</g>`;
}

// A puddle. `dried` = 0..1: 0 is wet (dark, glossy middle), 1 is old (pale body, strong tide-line rim).
export function splotch({ cx, cy, r = 44, rx, ry, seed = "splotch", lobes = 3, dried = 0.4, rot = 0, bubbles = 3 } = {}) {
  const rnd = makeRnd("splotch:" + seed), RX = rx ?? r, RY = ry ?? r * 0.82;
  const o = blobPoints(cx, cy, RX, RY, { n: 30, amp: 0.1, lobes, lobeAmp: 0.34, seed, rot });
  const m = blobPoints(cx, cy, RX * 0.78, RY * 0.76, { n: 24, amp: 0.14, lobes, lobeAmp: 0.4, seed: seed + "m", rot });
  const s = blobPoints(cx - RX * 0.12, cy - RY * 0.14, RX * 0.4, RY * 0.32, { n: 16, amp: 0.2, lobes: 2, lobeAmp: 0.3, seed: seed + "s", rot });
  const body = 1 - dried * 0.5; // fill opacity falls as it dries
  let bub = "";
  for (let i = 0; i < bubbles; i++) { const a = rnd() * TAU, d = range(rnd, 0.05, 0.5), br = range(rnd, 1.2, 2.6); bub += `<circle cx="${r1(cx + Math.cos(a) * RX * d)}" cy="${r1(cy + Math.sin(a) * RY * d)}" r="${r1(br)}" fill="${L.glint}" fill-opacity=".55"/>`; }
  return `<g>
<path d="${spline(o, true)}" fill="${L.base}" fill-opacity="${r1(body)}" stroke="${L.deep}" stroke-opacity="${r1(0.35 + dried * 0.5)}" stroke-width="${r1(1.4 + dried * 1.8)}" stroke-linejoin="round"/>
<path d="${spline(m, true)}" fill="${L.deep}" fill-opacity="${r1(0.32 * (1 - dried * 0.6))}"/>
<path d="${spline(s, true)}" fill="${L.light}" fill-opacity="${r1(0.5 * (1 - dried * 0.7))}"/>${bub}</g>`;
}

// A drip: a tapering run from (x,y) downward, leaning a little, ending in a round drop.
export function drip({ x, y, len = 26, w = 6, seed = "drip", lean = 0 } = {}) {
  const rnd = makeRnd("drip:" + seed), l = lean + jitter(rnd, 2), dropR = w * 0.62;
  const tx = x + l, ty = y + len;
  const d = `M${r1(x - w / 2)} ${r1(y)}C${r1(x - w * 0.38)} ${r1(y + len * 0.45)} ${r1(tx - dropR)} ${r1(ty - dropR * 1.6)} ${r1(tx - dropR)} ${r1(ty)}A${r1(dropR)} ${r1(dropR)} 0 1 0 ${r1(tx + dropR)} ${r1(ty)}C${r1(tx + dropR)} ${r1(ty - dropR * 1.6)} ${r1(x + w * 0.38)} ${r1(y + len * 0.45)} ${r1(x + w / 2)} ${r1(y)}Z`;
  return `<path d="${d}" fill="${L.base}" stroke="${L.deep}" stroke-opacity=".55" stroke-width="1"/><circle cx="${r1(tx - dropR * 0.3)}" cy="${r1(ty - dropR * 0.2)}" r="${r1(dropR * 0.28)}" fill="${L.glint}" fill-opacity=".6"/>`;
}

// Flung droplets. Sizes follow a power law (lots of specks, a few big ones); big ones get comet tails pointing away from the centre.
export function splatter({ cx, cy, r = 90, n = 26, dir = 0, spread = 70, seed = "splat", min = 1.1, max = 6.5, bias = 0.35 } = {}) {
  const rnd = makeRnd("splat:" + seed); let out = "";
  for (let i = 0; i < n; i++) {
    const a = rad(dir + gauss(rnd) * spread), size = min + Math.pow(rnd(), 2.6) * (max - min), dist = r * (0.12 + Math.pow(rnd(), 0.8) * 0.88) * (1 + bias * Math.cos(a - rad(dir)));
    const x = cx + Math.cos(a) * dist, y = cy + Math.sin(a) * dist;
    if (size > 3.2) {
      const tail = size * range(rnd, 1.6, 3.2), deg = (a * 180) / Math.PI;
      out += `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(deg)})"><path d="M${r1(-tail)} 0Q${r1(-size)} ${r1(-size * 0.55)} 0 ${r1(-size)}A${r1(size)} ${r1(size)} 0 0 1 0 ${r1(size)}Q${r1(-size)} ${r1(size * 0.55)} ${r1(-tail)} 0Z" fill="${L.base}" stroke="${L.deep}" stroke-opacity=".5" stroke-width=".8"/></g>`;
    } else out += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(size)}" fill="${L.mid}"/>`;
  }
  return out;
}

// The whole arrangement. `dir` is the direction the coffee travelled (degrees, 0 = right). Radius `r` is the main puddle.
export function spill({ cx, cy, r = 48, seed = "spill", dir = 20, drips = 2, rings = 1, dried = 0.4, splat = 22 } = {}) {
  const rnd = makeRnd("spill:" + seed); let out = "";
  for (let i = 0; i < rings; i++) out += ring({ cx: cx + range(rnd, -r, r) * 1.1, cy: cy + range(rnd, -r, r) * 0.7, r: r * range(rnd, 0.55, 0.8), seed: seed + "r" + i });
  out += splotch({ cx, cy, r, seed, dried, rot: rad(dir), lobes: 3 });
  out += splatter({ cx, cy, r: r * 2.3, n: splat, dir, seed });
  for (let i = 0; i < drips; i++) out += drip({ x: cx + range(rnd, -r * 0.7, r * 0.7), y: cy + r * 0.62, len: range(rnd, 14, 32), w: range(rnd, 4.5, 7), seed: seed + "d" + i });
  return out;
}
