// Shared SVG drawing kit for cups, pools, rings, drips and splatters. Pure SVG + SMIL, no dependencies.
// Used by build-cups.mjs, build-telemetry.mjs and stain-snake.mjs. Liquid colour comes from liquid.mjs.
import { L } from "./liquid.mjs";

export const f = (n) => Number(n.toFixed(1));
export const hashSeed = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const makeRnd = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export const CER = { hi: "#ffffff", lite: "#f4f7ff", mid: "#d3dbec", shade: "#aab5cf", dark: "#7e88a3", red: "#ff2640", blue: "#5fbaff", steam: "#dbe8ff" };

// smooth closed blob: points on an ellipse with random radial jitter, joined with Catmull-Rom curves
export function blob(cx, cy, rx, ry, rnd, { n = 10, jit = 0.2 } = {}) {
  const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = 1 + (rnd() - 0.5) * 2 * jit; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; });
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + "Z";
}

// a puddle: dark rim, body, glint, and a ripple that keeps spreading
export function pool(cx, cy, rx, ry, rnd, { ripple = true, n = 10, jit = 0.16 } = {}) {
  const rim = blob(cx, cy + ry * 0.12, rx * 1.05, ry * 1.12, rnd, { n, jit });
  const body = blob(cx, cy, rx, ry, rnd, { n, jit });
  return `<path d="${rim}" fill="${L.deep}" opacity=".9"/><path d="${body}" fill="${L.base}"/>
<ellipse cx="${f(cx - rx * 0.25)}" cy="${f(cy - ry * 0.3)}" rx="${f(rx * 0.38)}" ry="${f(Math.max(ry * 0.2, 0.8))}" fill="${L.glint}" opacity=".5"/>
${ripple ? `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx * 0.25)}" ry="${f(ry * 0.25)}" fill="none" stroke="${L.light}" stroke-width="1" opacity="0"><animate attributeName="rx" values="${f(rx * 0.2)};${f(rx * 0.85)}" dur="4.2s" repeatCount="indefinite"/><animate attributeName="ry" values="${f(ry * 0.2)};${f(ry * 0.85)}" dur="4.2s" repeatCount="indefinite"/><animate attributeName="opacity" values=".6;0" dur="4.2s" repeatCount="indefinite"/></ellipse>` : ""}`;
}

// coffee-ring stain: an incomplete dark ring, a lighter inner echo, a faint dried-in halo
export function ring(cx, cy, r, rnd, { op = 0.6, sy = 1, rot = 0 } = {}) {
  const c = 2 * Math.PI * r;
  return `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${rot}) scale(1 ${sy})" fill="none" stroke-linecap="round">
<circle r="${f(r * 1.04)}" stroke="${L.base}" stroke-width="${f(r * 0.5)}" opacity="${f(op * 0.07)}"/>
<circle r="${f(r)}" stroke="${L.mid}" stroke-width="${f(r * 0.12 + 1)}" stroke-dasharray="${f(c * (0.8 + rnd() * 0.12))} ${f(c * 0.3)}" opacity="${op}"/>
<circle r="${f(r * 0.92)}" cx="1" cy="-.6" stroke="${L.light}" stroke-width="${f(r * 0.05 + 0.6)}" opacity="${f(op * 0.8)}"/>
<circle r="${f(r * 0.66)}" stroke="${L.base}" stroke-width="1" stroke-dasharray="${f(c * 0.2)} ${f(c * 0.12)}" opacity="${f(op * 0.35)}"/></g>`;
}

// flung droplets with a few comet tails
export function splatter(cx, cy, spread, n, rnd, { maxR = 3, bias = 0 } = {}) {
  let s = "";
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, d = Math.pow(rnd(), 0.75) * spread, r = f(0.7 + rnd() * (maxR - 0.7) * (1 - (d / spread) * 0.55));
    const x = cx + Math.cos(a) * d + bias * d * 0.45, y = cy + Math.sin(a) * d * 0.85, fill = rnd() < 0.3 ? L.deep : L.base, o = f(0.55 + rnd() * 0.4);
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="${fill}" opacity="${o}"/>`;
    if (r > 1.9 && rnd() < 0.55) s += `<ellipse cx="${f(x - Math.cos(a) * r * 1.6)}" cy="${f(y - Math.sin(a) * r * 1.6)}" rx="${f(r * 1.9)}" ry="${f(r * 0.55)}" transform="rotate(${f((a * 180) / Math.PI)} ${f(x - Math.cos(a) * r * 1.6)} ${f(y - Math.sin(a) * r * 1.6)})" fill="${fill}" opacity="${f(o * 0.8)}"/>`;
  }
  return s;
}

// a drip that draws itself downward (stroke-dashoffset), then the bead at its tip keeps pulsing.
// The attribute value is the finished state, so renderers without SMIL still show a complete drip.
export function drip(x, y0, len, { w = 2.4, delay = 0.4, draw = 2.2, falls = false } = {}) {
  const total = delay + draw, d1 = f(delay / total), y1 = f(y0 + len);
  const dash = `<path d="M${f(x)} ${f(y0)}V${y1}" fill="none" stroke-linecap="round"`;
  return `${dash} stroke="${L.deep}" stroke-width="${f(w + 1.6)}" stroke-dasharray="${f(len)}" stroke-dashoffset="0"><animate attributeName="stroke-dashoffset" values="${f(len)};${f(len)};0" keyTimes="0;${d1};1" dur="${f(total)}s" fill="freeze"/></path>
${dash} stroke="${L.base}" stroke-width="${f(w)}" stroke-dasharray="${f(len)}" stroke-dashoffset="0"><animate attributeName="stroke-dashoffset" values="${f(len)};${f(len)};0" keyTimes="0;${d1};1" dur="${f(total)}s" fill="freeze"/></path>
${dash} stroke="${L.glint}" stroke-opacity=".45" stroke-width="${f(Math.max(w * 0.28, 0.6))}" transform="translate(${f(-w * 0.2)} 0)" stroke-dasharray="${f(len)}" stroke-dashoffset="0"><animate attributeName="stroke-dashoffset" values="${f(len)};${f(len)};0" keyTimes="0;${d1};1" dur="${f(total)}s" fill="freeze"/></path>
<circle cx="${f(x)}" cy="${y1}" r="${f(w * 0.95)}" fill="${L.base}" stroke="${L.deep}" stroke-width=".8"><animate attributeName="opacity" values="0;0;1" keyTimes="0;${f((total - 0.35) / total)};1" dur="${f(total)}s" fill="freeze"/><animate attributeName="r" values="${f(w * 0.95)};${f(w * 1.2)};${f(w * 0.95)}" dur="2.4s" begin="${f(total)}s" repeatCount="indefinite"/></circle>${falls ? `<circle cx="${f(x)}" cy="${y1}" r="${f(w * 0.7)}" fill="${L.base}" opacity="0"><animate attributeName="cy" values="${y1};${f(y1 + 16)};${f(y1 + 16)}" keyTimes="0;.5;1" dur="3s" begin="${f(total + 0.6)}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0;0" keyTimes="0;.5;1" dur="3s" begin="${f(total + 0.6)}s" repeatCount="indefinite"/></circle>` : ""}`;
}

// a thin pouring stream with a shimmer that keeps flowing
export function stream(x0, y0, x1, y1, bend, w = 3.2) {
  const d = `M${f(x0)} ${f(y0)}Q${f(x0 + bend[0])} ${f(y0 + bend[1])} ${f(x1)} ${f(y1)}`;
  return `<path d="${d}" fill="none" stroke="${L.deep}" stroke-width="${f(w + 1.4)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${L.base}" stroke-width="${f(w)}" stroke-linecap="round"/>
<path d="${d}" fill="none" stroke="${L.glint}" stroke-width="${f(w * 0.35)}" stroke-linecap="round" stroke-dasharray="5 9" opacity=".7"><animate attributeName="stroke-dashoffset" values="0;-28" dur=".8s" repeatCount="indefinite"/></path>`;
}

export const saucer = () => `<ellipse cx="0" cy="6.5" rx="49" ry="9" fill="${CER.shade}"/><ellipse cx="0" cy="3.6" rx="49" ry="8.6" fill="${CER.lite}"/><ellipse cx="0" cy="3.4" rx="45" ry="7" fill="none" stroke="${CER.red}" stroke-width="1.1" opacity=".85"/><ellipse cx="0" cy="3" rx="30" ry="4.6" fill="${CER.mid}"/>`;

// A white teacup with a red band and a thin blue line (the siren pair). Local origin = centre of the cup's foot.
// level: "full" | "empty" (shows the inside), tilt: degrees, spoon: stirring spoon, steam: three animated wisps.
export function cup(id, { steam = true, spoon = false, level = "full", phase = 0, tilt = 0, saucerToo = false } = {}) {
  const body = "M-32 -46H32C32 -22 20 0 0 0C-20 0 -32 -22 -32 -46Z";
  const wisps = [-13, 0, 13].map((x, i) => {
    const b = -(phase + i * 1.15).toFixed(2), sw = i % 2 ? -3 : 3;
    return `<path d="M${x} -56C${x - 8} -68 ${x + 8} -76 ${x} -90C${x - 5} -98 ${x + 4} -104 ${x} -110" fill="none" stroke="${CER.steam}" stroke-width="2.6" stroke-linecap="round" opacity="0"><animate attributeName="opacity" values="0;.62;.62;0" keyTimes="0;.25;.6;1" dur="3.6s" begin="${b}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 6;${sw} -8;${-sw / 1.5} -18" dur="3.6s" begin="${b}s" repeatCount="indefinite"/></path>`;
  }).join("");
  const liquid = level === "full"
    ? `<ellipse cx="0" cy="-45" rx="28.5" ry="5.8" fill="${L.base}"/><ellipse cx="0" cy="-45" rx="28.5" ry="5.8" fill="none" stroke="${L.deep}" stroke-width="1" opacity=".7"/><ellipse cx="-8" cy="-46.4" rx="11" ry="1.7" fill="${L.glint}" opacity=".5"/>`
    : `<ellipse cx="0" cy="-45" rx="28.5" ry="5.8" fill="${CER.dark}"/><ellipse cx="2" cy="-43.6" rx="19" ry="3.4" fill="${L.deep}" opacity=".85"/><ellipse cx="3" cy="-43.2" rx="14" ry="2.2" fill="${L.base}" opacity=".9"/>`;
  const spoonG = spoon ? `<g><animateTransform attributeName="transform" type="rotate" values="-4 4 -42;5 4 -42;-4 4 -42" dur="2.8s" repeatCount="indefinite"/><path d="M4 -42L44 -86" stroke="#e4eaf7" stroke-width="3.2" stroke-linecap="round"/><path d="M4 -42L44 -86" stroke="${CER.hi}" stroke-width="1" stroke-linecap="round" opacity=".8" transform="translate(-.8 -.4)"/><ellipse cx="3" cy="-41" rx="7.4" ry="4.2" transform="rotate(-42 3 -41)" fill="#cfd8ea" stroke="#aab5cf" stroke-width=".8"/></g>` : "";
  const inner = `<path d="M30 -39C56 -43 55 -9 22 -12" fill="none" stroke="${CER.shade}" stroke-width="7.6" stroke-linecap="round"/><path d="M30 -39C56 -43 55 -9 22 -12" fill="none" stroke="${CER.lite}" stroke-width="5.6" stroke-linecap="round"/><path d="M31 -37C50 -39 50 -14 25 -15" fill="none" stroke="${CER.hi}" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>
<path d="${body}" fill="url(#${id}w)"/>
<g clip-path="url(#${id}c)"><rect x="-40" y="-35.6" width="80" height="1.1" fill="${CER.hi}" opacity=".75"/><rect x="-40" y="-34.3" width="80" height="9.4" fill="${CER.red}"/><rect x="-40" y="-24.2" width="80" height="1.7" fill="${CER.blue}"/><rect x="-24" y="-44" width="5" height="40" rx="2.5" fill="${CER.hi}" opacity=".5"/></g>
<ellipse cx="0" cy="-46" rx="32" ry="7.6" fill="${CER.lite}" stroke="${CER.shade}" stroke-width="1"/>
<g transform="rotate(${-tilt} 0 -45)">${liquid}</g>
${spoonG}`;
  return `<g><defs><linearGradient id="${id}w" x1="0" x2="1"><stop offset="0" stop-color="#9fabc8"/><stop offset=".22" stop-color="${CER.lite}"/><stop offset=".62" stop-color="${CER.hi}"/><stop offset="1" stop-color="#a7b3cf"/></linearGradient><clipPath id="${id}c"><path d="${body}"/></clipPath></defs>
${saucerToo ? saucer() : ""}<g transform="rotate(${tilt} 0 4)">${inner}${steam ? `<g transform="rotate(${-tilt} 0 -56)">${wisps}</g>` : ""}</g></g>`;
}

// ───────────── contribution chart: spill over the busiest day ─────────────
// bars: [{ x, w, h, count }] using the chart's own geometry. The cup, stream, cap, drips and pool are all derived from the data.
export function chartSpill({ bars, pk, base, xMin, xMax, seedStr }) {
  const rnd = makeRnd(hashSeed(seedStr));
  const peakBar = bars[pk], peak = Math.max(...bars.map((b) => b.count), 1);
  const cx = peakBar.x + peakBar.w / 2, topY = base - peakBar.h;
  const dir = pk < 7 ? -1 : 1; // cup stands on the side with room, pouring onto the peak
  const R = 6;
  let out = "";
  // pool along the baseline, sized by how busy the neighbourhood is
  const win = bars.slice(Math.max(0, pk - R), pk + R + 1), wsum = win.reduce((s, b) => s + b.count, 0) / peak;
  const prx = Math.min(125, 36 + wsum * 12), pcx = Math.max(xMin + prx * 1.08, Math.min(xMax - prx * 1.08, cx + dir * prx * 0.3)); // keep the whole puddle inside the chart
  out += `<g>${pool(pcx, base + 6, prx, 7.5, rnd)}</g>`;
  // drips: length follows the busiest-ness of each bar and its neighbours, fading with distance from the peak
  let tallest = { k: pk, len: 0 };
  for (let k = Math.max(0, pk - R); k <= Math.min(bars.length - 1, pk + R); k++) {
    const b = bars[k]; if (!b.count) continue;
    const near = [k - 1, k, k + 1].filter((j) => bars[j]).map((j) => bars[j].count), avg = near.reduce((a, c) => a + c, 0) / near.length / peak;
    const fall = Math.max(0.15, 1 - Math.abs(k - pk) / (R + 1)), len = Math.min(b.h * (k === pk ? 0.85 : 0.6), (0.15 + 0.7 * avg) * fall * 100 + (k === pk ? 14 : 0));
    if (len < 5) continue;
    if (len > tallest.len) tallest = { k, len };
    out += drip(b.x + b.w / 2, base - b.h + 1.5, len, { w: k === pk ? 2.5 : 1.6, delay: 0.5 + Math.abs(k - pk) * 0.28 + rnd() * 0.2, draw: 1.6 + len / 45, falls: k === tallest.k && len > 40 });
  }
  // coffee cap on the peak bar and the cup pouring onto it
  out += `<path d="${blob(cx, topY + 0.5, peakBar.w * 0.95, 3.4, rnd, { n: 8, jit: 0.12 })}" fill="${L.base}" stroke="${L.deep}" stroke-width=".8"/>`;
  const s = 0.47, mx = cx - dir * 9, my = topY - 9;
  out += stream(mx, my + 2, cx - dir * 1, topY - 1, [dir * 8, 2], 2.6);
  out += `<g transform="translate(${f(mx)} ${f(my)}) scale(${f(-dir * s)} ${s}) rotate(-105) translate(0 46)">${cup("tc", { steam: false, level: "empty", saucerToo: false })}</g>`;
  // splash crown + flung drops around the impact
  out += splatter(cx + dir * 5, topY - 7, 15, 8, rnd, { maxR: 2.2, bias: dir });
  return out;
}

// ring stain + droplets tucked into a card corner (clipped to the card by the caller's clipPath)
export function cornerStain({ cx, cy, seedStr }) {
  const rnd = makeRnd(hashSeed(seedStr + "corner"));
  return `${ring(cx, cy, 31, rnd, { op: 0.6, sy: 0.96, rot: 20 })}${ring(cx - 26, cy + 20, 19, rnd, { op: 0.42, sy: 0.94, rot: -35 })}${splatter(cx - 24, cy - 26, 36, 14, rnd, { maxR: 2.6, bias: -0.5 })}`;
}

// static splash for the third-party snake graphic: cup, streams, pool, ring, droplets. Translucent so the grid stays readable.
export function snakeSplash({ x, y, w, h, seedStr }) {
  const rnd = makeRnd(hashSeed(seedStr + "snake"));
  const s = Math.max(0.5, Math.min(0.7, h / 310)), mx = x + w * 0.83, my = y + h * 0.3; // whole cup stays inside the panel
  let out = "";
  out += `<g opacity=".8">${ring(x + w * 0.2, y + h * 0.66, h * 0.17, rnd, { op: 0.55, sy: 0.96, rot: 12 })}${ring(x + w * 0.2 + h * 0.13, y + h * 0.66 + h * 0.1, h * 0.09, rnd, { op: 0.4, rot: -20 })}</g>`;
  out += `<g opacity=".78"><path d="${blob(mx - 26 * s, y + h - 9, w * 0.085, 7, rnd)}" fill="${L.deep}"/><path d="${blob(mx - 26 * s, y + h - 10, w * 0.078, 5.6, rnd)}" fill="${L.base}"/>`;
  for (const [dx, len] of [[-30, 0.55], [-18, 0.82], [-6, 0.4]]) { const dxp = mx + dx * s, y0 = my + 12 * s, ln = (y + h - 12 - y0) * len; out += `<path d="M${f(dxp)} ${f(y0)}V${f(y0 + ln)}" stroke="${L.deep}" stroke-width="5" stroke-linecap="round"/><path d="M${f(dxp)} ${f(y0)}V${f(y0 + ln)}" stroke="${L.base}" stroke-width="3" stroke-linecap="round"/><circle cx="${f(dxp)}" cy="${f(y0 + ln)}" r="3.4" fill="${L.base}" stroke="${L.deep}" stroke-width=".8"/>`; }
  out += `</g><g opacity=".92" transform="translate(${f(mx)} ${f(my)}) scale(${f(s)}) rotate(-105) translate(0 46)">${cup("cfsnk", { steam: false, level: "empty" })}</g>`;
  out += `<g opacity=".8">${splatter(mx - 30 * s, y + h * 0.5, w * 0.1, 18, rnd, { maxR: 3, bias: -0.4 })}${splatter(x + w * 0.2, y + h * 0.66, h * 0.4, 10, rnd, { maxR: 2.4 })}</g>`;
  return out;
}
