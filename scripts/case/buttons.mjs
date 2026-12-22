// assets/case/btn-github.svg, btn-repos.svg, btn-voltguard.svg : the three link buttons that sit in one row under the hero.
//   node scripts/case/buttons.mjs [out-dir]        (default out-dir: assets/case)
//
// The README shows each one at height="56" (width follows). GitHub scales by HEIGHT, so the 56 px canvas is drawn 1:1 and the label
// is the size you see: nothing shrinks on a phone. The three are one family (paper objects on a desk: typed ink, paper tooth, a hand-cut
// edge, a small flat shadow, a tilt of 0.7 to 1.3 degrees) but not three copies of one pill:
//   GITHUB          cream luggage tag, chamfered end, reinforced punch hole, a red string loop threaded through it
//   REPOSITORIES    kraft manila folder label: a tab, one corner torn off (pale fibre rim)
//   VOLTGUARD LIVE  red rubber-stamp block, letters and keyline knocked out of the ink, the only red block (the only live demo)
// Every object is opaque and carries its own edge, so it reads the same on a white or a dark page. Transparent pixels exist only
// outside the objects. Static asset: filters (the paper shadow) are fine here. Each file embeds ONE 48 px tooth tile and uses it
// three ways (paper grain, ink wear on the typed label, knock-out mask on the stamp), because a button has a 15 KB budget.
//
// The 56 px canvas is the object PLUS its tilt (about 3 px at the ends) PLUS the paper shadow (about 4 px under it), so the objects
// are 42 to 46 px tall on purpose: there is no spare headroom (the stamp is within half a pixel of the bottom). place() warns if a
// change pushes any object or its shadow out of the canvas. The tilts see-saw (tag +1.3, strip -1, stamp +0.7), like three things
// dropped on a desk by hand, and the heights differ by a few px (tag 46, stamp 45, strip 42).
// No soft light-to-dark blobs on any of them: close up they read as UI button shading. Paper here is a flat colour with its tooth
// (the raster tile) and, on the kraft, a few fibres.
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK } from "../lib/tokens.mjs";
import { makeRnd, jitter, range } from "../lib/rng.mjs";
import { grainDefs, tornEdge, shadowDefs } from "../lib/paper.mjs";
import { poly, lerp, rad } from "../lib/geom.mjs";
import { textPath, measure, metrics } from "../lib/type.mjs";
import { typedLine } from "../lib/typed.mjs";

const OUT = process.argv[2] || "assets/case";
const H = 56;                       // canvas height = display height
const SH = { dx: 0.8, dy: 2, blur: 1.25, alpha: 0.5 };     // the paper shadow: small offset, small blur
const HOLE = "#2a2320";             // what you see through a punched hole: the dark desk, whatever the page colour is

// ── helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// Hand-cut runs: an edge is split every ~step px and every vertex wanders a fraction of a pixel, so no edge is ruled.
// run() gives the points of ONE edge without its end vertex; cut() joins the runs of a closed polygon.
function run(a, b, rnd, { amp = 0.5, step = 30 } = {}) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(len / step)), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
  const out = [[a[0] + jitter(rnd, amp * 0.8), a[1] + jitter(rnd, amp * 0.8)]];
  for (let k = 1; k < m; k++) { const t = k / m, d = jitter(rnd, amp); out.push([a[0] + (b[0] - a[0]) * t - uy * d, a[1] + (b[1] - a[1]) * t + ux * d]); }
  return out;
}
const cut = (corners, seed, o) => { const rnd = makeRnd("cut:" + seed); return corners.flatMap((a, i) => run(a, corners[(i + 1) % corners.length], rnd, o)); };
const rotPts = (pts, deg, [cx, cy]) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]); };

// Where the object sits in the 56 px canvas: rotate about `pivot` (the middle of the label), then slide so the pivot lands on MID, the one
// text line all three buttons share (so the labels keep a common baseline in the row whatever the silhouette) and the box starts at padL.
// `pts` must hold everything that makes up the silhouette (the tag and the end of its string), so the shadow and tilt always fit.
const MID = 26.3;
function place(pts, deg, pivot, { padL = 3, padR = 5, name = "" } = {}) {
  const r = rotPts(pts, deg, pivot), xs = r.map((p) => p[0]), ys = r.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const tx = padL - x0, ty = MID - pivot[1], top = y0 + ty, bottom = y1 + ty + SH.dy + SH.blur * 1.6;
  if (top < 0.5 || bottom > H - 0.5) console.warn(`  !! ${name}: object leaves the canvas: top ${top.toFixed(1)}, bottom (with shadow) ${bottom.toFixed(1)} of ${H}`);
  return { tf: `translate(${f1(tx)} ${f1(ty)}) rotate(${deg} ${f1(pivot[0])} ${f1(pivot[1])})`, W: Math.ceil(x1 + tx + padR) };
}

// Paper: flat colour, aged edges, tooth (and, if asked, fibres or mottling). Smaller sibling of lib/paperBg (which always embeds a 72 px tile = 6.6 KB).
// The edge is aged with a stroke inside the outline, not a big radial falloff, so a small label stays flat like print.
//   grain   the id prefix the file's grainDefs() was called with (that pattern is `${grain}-grain`). `id` here is only the prefix of
//           the mottling gradients, and callers pass a different one (id + "p"), so the tooth must not be looked up under `id`:
//           it was, and url(#bgp-grain) pointed at nothing, so the paper tooth never painted.
//   mottle  0 (the default, and what all three buttons use) writes no gradients at all. Above 0 it adds a few soft ellipses of `hi` and `lo`,
//           which on a label this small read as button shading, so none of the three asks for it.
//   fibres  how many short hairs to lay on the paper (kraft stock: a few darker, a few paler, all running the way the sheet was made).
function paperBody({ id, grain, clip, outline, w, h, fill, hi, lo, seed, age = 0.35, mottle = 0, tooth = 0.13, fibres = 0 }) {
  const rnd = makeRnd("pb:" + seed);
  let defs = "", m = "";
  if (mottle > 0) {
    defs = `<radialGradient id="${id}-lt"><stop offset="0" stop-color="${hi}" stop-opacity=".9"/><stop offset="1" stop-color="${hi}" stop-opacity="0"/></radialGradient><radialGradient id="${id}-dk"><stop offset="0" stop-color="${lo}" stop-opacity=".95"/><stop offset="1" stop-color="${lo}" stop-opacity="0"/></radialGradient>`;
    for (let i = 0; i < 4; i++) m += `<ellipse cx="${f1(rnd() * w)}" cy="${f1(rnd() * h)}" rx="${f1(range(rnd, 0.14, 0.3) * w)}" ry="${f1(range(rnd, 0.5, 1) * h)}" fill="url(#${id}-${i % 2 ? "dk" : "lt"})" opacity="${f1(mottle)}"/>`;
  }
  if (fibres) {
    const fr = makeRnd("fibre:" + seed), strokes = { dark: ["", lo, 0.3], pale: ["", hi, 0.5] };
    for (let i = 0; i < fibres; i++) {
      const s = strokes[i % 2 ? "pale" : "dark"], len = range(fr, 4, 13), a = jitter(fr, 0.1), x = range(fr, 4, w - 4 - len), y = range(fr, 3, h - 3);
      s[0] += `M${f1(x)} ${f1(y)}l${f1(Math.cos(a) * len)} ${f1(Math.sin(a) * len)}`;
    }
    for (const [d, col, op] of Object.values(strokes)) m += `<path d="${d}" fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width=".7" stroke-linecap="round"/>`;
  }
  return { defs, body: `<g clip-path="url(#${clip})"><rect width="${w}" height="${h}" fill="${fill}"/>${m}<rect width="${w}" height="${h}" fill="url(#${grain}-grain)" opacity="${tooth}"/><path d="${poly(outline)}" fill="none" stroke="${lo}" stroke-opacity="${age}" stroke-width="4"/></g>` };
}

// Typed label: one path per character, struck by the shared typewriter (lib/typed.mjs): each letter keeps its own habits, the line drifts a hair.
// The glyphs live in <defs> (as <g id>) so ink wear can be drawn over exactly the same shapes without paying for them twice.
function typed({ id, font, text, x, y, size, track = 0, seed }) {
  const d = typedLine(font, text, { x, y, size, track, seed, dy: 0.5, rot: 1, drift: 0.4, light: 0.1, breath: 0.04 });
  return { def: `<g id="${id}-t">${d}</g>`, ink: (fill = INK.black) => `<use href="#${id}-t" fill="${fill}"/>`, wear: (o = 0.3) => `<use href="#${id}-t" fill="url(#${id}-grain)" opacity="${o}"/>` };
}

// A cord is a few cubic segments, so its twist can be laid along the real curve: strand(start, [[c1, c2, end], ...]) -> { d, pts }.
const bz = (a, b, c, d, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); };
function strand(start, segs) {
  let d = `M${f1(start[0])} ${f1(start[1])}`, p = start; const pts = [];
  for (const [c1, c2, e] of segs) {
    d += `C${[c1, c2, e].map((q) => `${f1(q[0])} ${f1(q[1])}`).join(" ")}`;
    for (let i = 0; i <= 40; i++) pts.push(bz(p, c1, c2, e, i / 40));
    p = e;
  }
  return { d, pts };
}
// The twist of a cord: short slanted ticks along it at uneven gaps (a dotted centre line read as a stitched shoelace). `skip` drops the
// ticks that would sit under the tag. One path for the lot, about 16 B a tick.
function twist(pts, seed, skip = () => false) {
  const rnd = makeRnd("twist:" + seed), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  let d = "", s = range(rnd, 1.6, 3.2), i = 1;
  for (; s < cum[cum.length - 1] - 1.2; s += range(rnd, 3.3, 4.8)) {
    while (cum[i] < s) i++;
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]), x = lerp(pts[i - 1][0], pts[i][0], t), y = lerp(pts[i - 1][1], pts[i][1], t);
    if (skip(x, y)) continue;
    const a = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) + rad(52 + jitter(rnd, 9)), len = range(rnd, 2.2, 2.8);
    d += `M${f1(x - (Math.cos(a) * len) / 2)} ${f1(y - (Math.sin(a) * len) / 2)}l${f1(Math.cos(a) * len)} ${f1(Math.sin(a) * len)}`;
  }
  return d;
}
// A cord: dark underlay, red body, the twist ticks in a paler red.
const cord = ({ d }, ticks, w = 2.5) => `<path d="${d}" fill="none" stroke="${INK.redDeep}" stroke-width="${f1(w + 1.2)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${INK.red}" stroke-width="${w}" stroke-linecap="round"/><path d="${ticks}" fill="none" stroke="#e46a70" stroke-width=".85" stroke-linecap="round" opacity=".62"/>`;

const doc = (id, W, title, defs, inner, tf) => svgDoc({ w: W, h: H, title, defs, body: `<g filter="url(#${id}-sh)"><g transform="${tf}">${inner}</g></g>` });

// ── GITHUB: cream luggage tag, red string ───────────────────────────────────────────────────────────────────────────────
function github() {
  // x0 and the right pad leave the same air each side of the label (about 13 px from the eyelet ring to the G, and from the B to the end).
  const id = "bg", Ht = 46, c = 12, font = "typeBold", size = 28, label = "GITHUB";
  const tw = measure(font, label, { size }), x0 = 41, Wt = Math.round(x0 + tw + 14), hole = { x: 19, y: Ht / 2 };
  const { x: hx, y: hy } = hole;
  const outline = cut([[c, 0], [Wt, 0], [Wt, Ht], [c, Ht], [0, Ht - c], [0, c]], "gh", { amp: 0.5, step: 34 });
  // the two strands of the string loop, hole to loop tip: the upper one lies over the tag, the lower one goes under it
  const up = strand([hx, hy - 1.6], [[[hx - 8.5, hy - 8.6], [-8, hy - 10], [-22, hy - 6]], [[-36, hy - 2], [-33, hy - 2], [-33, hy + 0.5]]]);
  const lo = strand([hx, hy + 1.6], [[[hx - 8.5, hy + 8.2], [-8, hy + 10], [-22, hy + 6.6]], [[-36, hy + 3.2], [-33, hy + 3], [-33, hy + 0.5]]]);
  // padL 6: the loop's outermost thread (its stroke reaches 1.9 px beyond the curve) keeps 4 px of canvas, so it is never a hair from the edge
  const pl = place([...outline, ...up.pts, ...lo.pts], 1.3, [x0 + tw / 2, Ht / 2], { padL: 6, padR: 4, name: "github" });
  const paper = paperBody({ id: id + "p", grain: id, clip: id + "-c", outline, w: Wt, h: Ht, fill: INK.paper, hi: INK.paperHi, lo: INK.paperLo, seed: "gh", age: 0.55 });
  const t = typed({ id, font, text: label, x: x0, y: Ht / 2 + metrics(font, size).cap / 2, size, seed: "gh" });
  const defs = `${grainDefs(id, { seed: "btn-gh", size: 48, dark: 0.85, light: 0.7 })}${paper.defs}<clipPath id="${id}-c"><path d="${poly(outline)}"/></clipPath><clipPath id="${id}-h"><circle cx="${hx}" cy="${hy}" r="4.3"/></clipPath>${shadowDefs(id + "-sh", SH)}${t.def}`;
  const inner = `${cord(lo, twist(lo.pts, "gh-lo", (x) => x > 1))}
<path d="${poly(outline)}" fill="${INK.paperHi}"/>
${paper.body}
<path d="${poly(outline)}" fill="none" stroke="#7a6d5c" stroke-opacity=".55" stroke-width="1"/>
<circle cx="${hx}" cy="${hy}" r="9" fill="${INK.paperHi}" stroke="#9c8f7b" stroke-opacity=".7" stroke-width=".9"/>
<circle cx="${hx}" cy="${hy}" r="4.7" fill="${HOLE}"/>
<g clip-path="url(#${id}-h)"><path d="M${f1(hx - 6)} ${f1(hy + 4)}Q${hx} ${f1(hy + 1)} ${f1(hx + 6)} ${f1(hy + 3)}" fill="none" stroke="${INK.red}" stroke-width="2.6"/></g>
<circle cx="${hx}" cy="${hy}" r="4.7" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="1"/>
${cord(up, twist(up.pts, "gh-up", (x) => x > hx - 5))}
${t.ink()}${t.wear()}`;
  return { file: "btn-github.svg", svg: doc(id, pl.W, label, defs, inner, pl.tf) };
}

// ── REPOSITORIES: kraft manila folder label, tab, torn corner ───────────────────────────────────────────────────────────
function repos() {
  const id = "br", tabH = 7, bh = 35, Ht = tabH + bh, c = 17, font = "typeBold", size = 28, label = "REPOSITORIES";
  const tw = measure(font, label, { size }), x0 = 22, Wt = Math.round(x0 + tw + 24);
  const tear = tornEdge(Wt - c, tabH, Wt, tabH + c, { amp: 2.3, step: 3.1, seed: "repos" });
  // same dice for both outlines, so the straight edges match and only the torn run differs (outer: the jagged edge, inner: where the pale fibre rim ends)
  const build = (torn) => { const rnd = makeRnd("cut:repos"), R = (p, q, o) => run(p, q, rnd, { amp: 0.45, step: 36, ...o });
    return [...R([0, tabH], [7, tabH]), ...R([7, tabH], [11, 0], { step: 99 }), ...R([11, 0], [88, 0]), ...R([88, 0], [92, tabH], { step: 99 }), ...R([92, tabH], [Wt - c, tabH]),
      ...torn.slice(0, -1), ...R([Wt, tabH + c], [Wt, Ht]), ...R([Wt, Ht], [0, Ht]), ...R([0, Ht], [0, tabH])]; };
  const outer = build(tear.out), inner = build(tear.inner);
  const pl = place(outer, -1, [x0 + tw / 2, tabH + bh / 2], { padL: 4, padR: 5, name: "repos" });
  // flat stock with tooth and a few fibres: the soft light-to-dark ellipses it had read as shading on a UI button
  const paper = paperBody({ id: id + "p", grain: id, clip: id + "-c", outline: inner, w: Wt, h: Ht, fill: INK.kraft, hi: "#d9bd86", lo: INK.kraftLo, seed: "repos", age: 0.5, tooth: 0.16, fibres: 16 });
  const t = typed({ id, font, text: label, x: x0, y: tabH + bh / 2 + metrics(font, size).cap / 2 + 0.5, size, seed: "repos" });
  const defs = `${grainDefs(id, { seed: "btn-repos", size: 48, dark: 0.85, light: 0.7 })}${paper.defs}<clipPath id="${id}-c"><path d="${poly(inner)}"/></clipPath>${shadowDefs(id + "-sh", SH)}${t.def}`;
  const inner_ = `<path d="${poly(outer)}" fill="#ead9b4"/>
${paper.body}
<path d="${poly(outer)}" fill="none" stroke="#6a5532" stroke-opacity=".5" stroke-width="1"/>
${t.ink()}${t.wear()}`;
  return { file: "btn-repos.svg", svg: doc(id, pl.W, label, defs, inner_, pl.tf) };
}

// ── VOLTGUARD LIVE: red rubber-stamp block ──────────────────────────────────────────────────────────────────────────────
function voltguard() {
  const id = "bv", Ht = 45, label = "VOLTGUARD LIVE", size = 30, track = -6, pad = 22;
  const tw = measure("anton", label, { size, track }), Wt = Math.round(tw + pad * 2);
  const outline = cut([[0, 0], [Wt, 0], [Wt, Ht], [0, Ht]], "vg", { amp: 0.4, step: 24 });
  const pl = place([...outline, [Wt + 1.6, Ht + 1.2]], 0.7, [Wt / 2, Ht / 2], { padL: 4, padR: 6, name: "voltguard" });
  const cap = metrics("anton", size).cap, base = f1(Ht / 2 + cap / 2 + 0.2);
  const txt = textPath("anton", label, { x: pad, y: base, size, track, prec: 1 });
  const rule = cut([[4.5, 4.5], [Wt - 4.5, 4.5], [Wt - 4.5, Ht - 4.5], [4.5, Ht - 4.5]], "vg-rule", { amp: 0.3, step: 30 });
  const paper = paperBody({ id: id + "p", grain: id, clip: id + "-c", outline, w: Wt, h: Ht, fill: INK.paper, hi: INK.paperHi, lo: INK.paperLo, seed: "vg", age: 0.3 });
  // The mask only does the wear: the tooth's dark flecks leave the paper bare under the ink. The letters and the keyline are drawn on top as plain
  // cream shapes (not holes in the mask), so the label stays legible even in a renderer that ignores masks.
  const defs = `${grainDefs(id, { seed: "btn-volt", size: 48, dark: 0.85, light: 0.7 })}${paper.defs}<clipPath id="${id}-c"><path d="${poly(outline)}"/></clipPath>${shadowDefs(id + "-sh", SH)}<path id="${id}-t" d="${txt.match(/d="([^"]*)"/)[1]}"/>
<mask id="${id}-m" maskUnits="userSpaceOnUse" x="-4" y="-4" width="${Wt + 8}" height="${Ht + 8}"><rect x="-4" y="-4" width="${Wt + 8}" height="${Ht + 8}" fill="#fff"/><rect x="-4" y="-4" width="${Wt + 8}" height="${Ht + 8}" fill="url(#${id}-grain)" opacity=".5"/></mask>`;
  const inner = `<path d="${poly(outline)}" transform="translate(1.6 1.2)" fill="${INK.redDeep}"/>
<path d="${poly(outline)}" fill="${INK.paperHi}"/>
${paper.body}
<g mask="url(#${id}-m)"><path d="${poly(outline)}" fill="${INK.red}"/><g clip-path="url(#${id}-c)"><ellipse cx="${f1(Wt * 0.3)}" cy="${f1(Ht * 0.3)}" rx="${f1(Wt * 0.2)}" ry="${f1(Ht * 0.5)}" fill="#e23a40" opacity=".22"/><ellipse cx="${f1(Wt * 0.8)}" cy="${f1(Ht * 0.8)}" rx="${f1(Wt * 0.22)}" ry="${f1(Ht * 0.5)}" fill="${INK.redDeep}" opacity=".28"/><path d="${poly(outline)}" fill="none" stroke="${INK.redDeep}" stroke-opacity=".55" stroke-width="3"/></g></g>
<path d="${poly(rule)}" fill="none" stroke="${INK.paper}" stroke-width="1.6"/>
<use href="#${id}-t" fill="${INK.paper}"/><use href="#${id}-t" fill="url(#${id}-grain)" opacity=".18"/>`;
  return { file: "btn-voltguard.svg", svg: doc(id, pl.W, label, defs, inner, pl.tf) };
}

for (const b of [github(), repos(), voltguard()]) writeSvg(`${OUT}/${b.file}`, b.svg);
