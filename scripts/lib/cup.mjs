// Ink-style teacup illustrations: flat cream porcelain, a dip-pen outline of uneven weight, a red band printed slightly
// off-register, halftone shading and a paper-style cast shadow. No gradients, no glow. Zero dependencies.
//
//   cupDefs(id, { ink, shadow })  -> <defs> children (roughen filter, shadow blur, halftone dots, body + opening clips)
//   cup({ id, x, y, scale, variant, steam, phase, flip, outline, band, steamColor, seed,
//         motion, shadow, steamHeights, steamFade })  -> an SVG <g> string
//   ANCHORS                  -> where things are in the local frame (mouth of the tipped cup, the lip of the tilted one, ...)
//   saucerArt, cupArt, steamArt, uprightInterior, tippedInterior, num, and the geometry SAU, SHIFT, TIP, TIP_PV, TL
//                            -> the pieces cup() is made of, for a caller that moves them separately (build-spill.mjs knocks the
//                               cup over while the saucer stays put). They are the very functions cup() calls, so they cannot drift.
//
// Local frame (scale 1): x = 0 is the middle of the saucer, y = 0 is the lowest point of the saucer's ink outline (where
// it touches the desk). The saucer is about 100 wide, the cup body 66, the upright cup about 66 tall (steam above that).
// Cups that share an `id` share one cupDefs(id); cups with different ids can live in one file without clashing.
//
// Options that change what is drawn or what it costs. Every default is what cup() always drew, byte for byte.
//   motion = true       false holds the props still: no rock for the spoon, the bead of the tilted cup hangs at its lip. Steam is its
//                       own switch (`steam`), so a still cup keeps its steam. (traits.svg: only the steam moves.)
//   shadow = "blur"     the cast shadow on the desk. "blur": soft, one filter per file (a browser re-runs a filter on every repaint,
//                       so not for a busy animated asset); "flat": the same ellipses, crisp, no filter; "none": nothing (the caller
//                       draws its own). Give cupDefs() the same value: it only defines the blur filter when it is used.
//   steamHeights        how tall each of the three wisps is, px, left to right (default [46, 54, 42]); shorter ones fit a low canvas.
//   steamFade = "late"  how a wisp's ink comes and goes over one rise. "late": in over the first third, full to two thirds, out over the
//                       last third. "early": in over the first 22%, a touch thinner by the middle, out over the second half, so a
//                       short wisp is already faint where it nears the top edge of the canvas.
import { INK } from "./tokens.mjs";
import { L } from "../liquid.mjs";
import { makeRnd, hashSeed, jitter } from "./rng.mjs";

// ---------- compact path helpers ----------
const r1 = (v) => Math.round(v * 10) / 10;
const num = (v) => { const s = String(r1(v)); return (s === "-0" ? "0" : s).replace(/^(-?)0\./, "$1."); };
const seq = (...ps) => ps.map((p) => num(p[0]) + " " + num(p[1])).join(" ").replace(/ -/g, "-");
const rel = (o, ...ps) => ps.map((p) => num(p[0] - o[0]) + " " + num(p[1] - o[1])).join(" ").replace(/ -/g, "-");
const sec = (v) => (Math.round(v * 10) / 10) + "s";          // SMIL clock value: always a leading digit ("-0.3s", never "-.3s")
const rad = (d) => (d * Math.PI) / 180;

// A pen stroke: one cubic centreline c = [p0,p1,p2,p3] and four widths w -> a closed, filled, tapering shape.
// Every stroke has the same winding, so strokes that cross merge instead of cutting holes in each other.
function pen(c, w) {
  const nm = c.map((_, i) => { const a = c[Math.max(i - 1, 0)], b = c[Math.min(i + 1, 3)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  const side = (s) => c.map((p, i) => [p[0] + (nm[i][0] * w[i] * s) / 2, p[1] + (nm[i][1] * w[i] * s) / 2]);
  const A = side(1), B = side(-1);
  return `M${seq(A[0])}c${rel(A[0], A[1], A[2], A[3])}l${rel(A[3], B[3])}c${rel(B[3], B[2], B[1], B[0])}z`;
}
// cubic along an ellipse from angle a0 to a1 (degrees, y down: 0 = right, 90 = front/bottom, -90 = back/top)
function arcC(cx, cy, rx, ry, a0, a1) {
  const A0 = rad(a0), A1 = rad(a1), k = (4 / 3) * Math.tan((A1 - A0) / 4);
  const P = (a) => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)], D = (a) => [-rx * Math.sin(a), ry * Math.cos(a)];
  const p0 = P(A0), p3 = P(A1), d0 = D(A0), d3 = D(A1);
  return [p0, [p0[0] + k * d0[0], p0[1] + k * d0[1]], [p3[0] - k * d3[0], p3[1] - k * d3[1]], p3];
}
const J = (c, rnd, a = 0.45) => c.map(([x, y]) => [x + jitter(rnd, a), y + jitter(rnd, a)]);
// jitter a chain of cubics that share end points: a joint moves together with its two handles, so the pen line stays continuous
function Jc(segs, rnd, a = 0.45) {
  const s = segs.map((c) => c.map((p) => p.slice())), n = s.length, add = (p, dx, dy) => { p[0] += dx; p[1] += dy; };
  for (const p of s[0].slice(0, 2)) add(p, jitter(rnd, a), jitter(rnd, a));
  for (const p of s[n - 1].slice(2)) add(p, jitter(rnd, a), jitter(rnd, a));
  for (let k = 0; k < n - 1; k++) { const dx = jitter(rnd, a), dy = jitter(rnd, a); for (const p of [s[k][2], s[k][3], s[k + 1][0], s[k + 1][1]]) add(p, dx, dy); }
  return s;
}
const bez = (c, t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * c[0][k] + 3 * u * u * t * c[1][k] + 3 * u * t * t * c[2][k] + t * t * t * c[3][k]); };
const xAtY = (c, y) => { let lo = 0, hi = 1; const inc = c[3][1] > c[0][1]; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if ((bez(c, m)[1] < y) === inc) lo = m; else hi = m; } return bez(c, (lo + hi) / 2)[0]; };
const rotP = (p, deg, pv) => { const a = rad(deg), c = Math.cos(a), s = Math.sin(a), dx = p[0] - pv[0], dy = p[1] - pv[1]; return [pv[0] + dx * c - dy * s, pv[1] + dx * s + dy * c]; };
// a hand-drawn closed ellipse: four cubic quarters with jittered handles
function wobbleEllipse(cx, cy, rx, ry, rnd, a = 0.35) {
  const q = [0, 90, 180, 270].map((d) => J(arcC(cx, cy, rx, ry, d, d + 90), rnd, a));
  return `M${seq(q[0][0])}` + q.map((c, i) => `C${seq(c[1], c[2], q[(i + 1) % 4][0])}`).join("") + "Z";
}

// ---------- the cup, upright, in the local frame ----------
const RIM = { cy: -58.5, rx: 33, ry: 7.4 }, OP = { rx: 30.4, ry: 6.5 };
const BL = [[-33, -58.5], [-34.4, -34], [-19, -16.4], [-8.6, -15.4]];     // left side, rim -> foot
const BR = [[8.9, -15.4], [19.6, -16.4], [34.2, -34.4], [33, -58.5]];      // right side, foot -> rim
const FT = [[[-8.6, -15.2], [-14.4, -12.4], [-12.2, -7.4], [0, -7.6]], [[0, -7.6], [12.4, -7.8], [14.6, -12], [8.9, -15.2]]]; // foot ring, left half / right half
const HO = [[[29.6, -53.6], [44, -61.5], [62, -53], [58.6, -38.5]], [[58.6, -38.5], [55.7, -26], [40, -20.5], [22, -25.6]]]; // handle, outer edge
const HI = [[[23.6, -31.4], [39, -27.4], [50.5, -30.5], [52.4, -39]], [[52.4, -39], [54.4, -47.8], [44.5, -52.4], [30.4, -46.8]]]; // inner edge
const BODY_D = `M${seq(BL[0])}C${seq(BL[1], BL[2], BL[3])}L${seq(BR[0])}C${seq(BR[1], BR[2], BR[3])}A33 7.4 0 0 0 ${seq(BL[0])}ZM${seq(FT[0][0])}C${seq(FT[0][1], FT[0][2], FT[0][3])}C${seq(FT[1][1], FT[1][2], FT[1][3])}Z`;
const HANDLE_D = `M${seq(HO[0][0])}c${rel(HO[0][0], HO[0][1], HO[0][2], HO[0][3])}c${rel(HO[1][0], HO[1][1], HO[1][2], HO[1][3])}l${rel(HO[1][3], HI[0][0])}c${rel(HI[0][0], HI[0][1], HI[0][2], HI[0][3])}c${rel(HI[1][0], HI[1][1], HI[1][2], HI[1][3])}z`;
const SAU = { cx: 0.5, cy: -11.6, rx: 50, ry: 8.1, th: 4.4 };               // saucer rim ellipse (slightly squashed) + wall thickness
const SHIFT = 2.1;                    // everything is drawn in a frame whose saucer bottom is at +SHIFT; one wrapper lifts it so y = 0 is the lowest ink

// ---------- lying on its side ----------
const TIP = 86;                       // degrees the cup is turned when it lies on its side (rim and bowl both touch the desk)
const TIP_PV = [0, -36], SAUCER_GAP = 8;
const TL = (() => {
  const pts = [];
  for (const c of [BL, BR, FT[0], FT[1], HO[0], HO[1]]) for (let i = 0; i <= 24; i++) pts.push(bez(c, i / 24));
  for (let i = 0; i < 90; i++) { const a = (i / 90) * 2 * Math.PI; pts.push([RIM.rx * Math.cos(a), RIM.cy + RIM.ry * Math.sin(a)]); }
  const rp = pts.map((p) => rotP(p, -TIP, TIP_PV));
  const maxY = Math.max(...rp.map((p) => p[1])), minY = Math.min(...rp.map((p) => p[1])), maxX = Math.max(...rp.map((p) => p[0])), minX = Math.min(...rp.map((p) => p[0]));
  const dx = -(SAU.rx + SAUCER_GAP) - maxX, dy = SHIFT - 1.4 - maxY, m = rotP([0, RIM.cy], -TIP, TIP_PV);
  return { dx, dy, left: minX + dx, right: maxX + dx, top: minY + dy, mouth: [m[0] + dx, m[1] + dy] };
})();
const TILT = { deg: -11, pv: [-11.5, -9.5], lip: [-31.6, -57.6], bead: [-29.4, -46.6] };   // tilted cup: rotation about the left foot corner

// where things are, in the local frame at scale 1 and flip = false (multiply x by -1 when flip = true)
export const ANCHORS = {
  // layout boxes (x0, x1, top; the bottom is always y = 0), including the pen line: the saucer is the widest part, the handle sticks out right
  box: { x0: -51, x1: 63, top: r1(RIM.cy - RIM.ry - SHIFT - 1.5), steamTop: r1(-124 - SHIFT) },
  tippedBox: { x0: r1(TL.left - 1.5), x1: r1(SAU.rx + 1.5), top: r1(TL.top - SHIFT - 1.5) },
  rim: { x: 0, y: r1(RIM.cy - SHIFT), rx: RIM.rx, ry: RIM.ry },                                   // upright / spoon / empty / tilted (before tilting)
  surface: { x: 0, y: r1(-55.4 - SHIFT), rx: 29.4, ry: 6.1 },                                     // the coffee, upright
  tiltedLip: (() => { const p = rotP(TILT.lip, TILT.deg, TILT.pv); return { x: r1(p[0]), y: r1(p[1] - SHIFT) }; })(),   // where the coffee runs over
  tipped: { mouth: { x: r1(TL.mouth[0]), y: r1(TL.mouth[1] - SHIFT), ry: RIM.rx }, left: r1(TL.left), right: r1(TL.right), spill: { x: r1(TL.left + 3), y: 0 }, saucer: { x: 0, y: r1(SAU.cy - SHIFT) }, facing: -1 },
};

// ---------- defs ----------
const SHADOWS = ["blur", "flat", "none"];
const checkShadow = (shadow) => { if (!SHADOWS.includes(shadow)) throw new Error(`cup: unknown shadow "${shadow}" (use ${SHADOWS.join(", ")})`); };

export function cupDefs(id, { ink = INK.black, shadow = "blur" } = {}) {
  checkShadow(shadow);
  const sd = 1 + (hashSeed(id) % 89);
  const dots = (k, r) => `<pattern id="${id}-${k}" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(42)"><circle cx="1.5" cy="1.5" r="${r}" fill="${ink}"/></pattern>`;
  return `<filter id="${id}-r" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".03 .045" numOctaves="2" seed="${sd}"/><feDisplacementMap in="SourceGraphic" scale="1.7" xChannelSelector="R" yChannelSelector="G"/></filter>`
    + (shadow === "blur" ? `<filter id="${id}-s" filterUnits="userSpaceOnUse" x="-170" y="-16" width="340" height="40" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="2.4"/></filter>` : "")
    + dots("a", 0.5) + dots("b", 0.95)
    + `<path id="${id}-p" d="${BODY_D}"/><clipPath id="${id}-c"><use href="#${id}-p"/></clipPath>`
    + `<clipPath id="${id}-o"><ellipse cy="${RIM.cy}" rx="${OP.rx}" ry="${OP.ry}"/></clipPath>`;
}

// ---------- the saucer ----------
function saucerArt({ id, rnd, outline, band, stain }) {
  const { cx, cy, rx, ry, th } = SAU;
  const yAt = (x, k) => cy + k * Math.sqrt(Math.max(0, 1 - ((x - cx) / rx) ** 2));
  const xs = 9;
  const shade = `M${num(xs)} ${num(yAt(xs, ry))}A${rx} ${ry} 0 0 0 ${num(cx + rx)} ${cy}A${rx} ${ry + th} 0 0 1 ${num(xs)} ${num(yAt(xs, ry + th))}Z`;
  const ink = [
    pen(J(arcC(cx, cy, rx, ry, 188, -8), rnd), [1.5, 2.8, 3.4, 1.5]),
    pen(J(arcC(cx, cy, rx, ry, -8, -188), rnd), [1.5, 1.7, 1.7, 1.5]),
    pen(J(arcC(cx, cy, rx, ry + th, 184, -4), rnd), [1.2, 1.9, 2.4, 1.2]),
    pen(J(arcC(0.7, -11.4, 30.4, 4.9, 188, -8), rnd), [0.9, 1.3, 1.5, 0.9]),
    pen(J(arcC(0.7, -11.4, 30.4, 4.9, -8, -188), rnd), [0.8, 0.9, 0.9, 0.8]),
  ].join("");
  return `<path d="M${num(cx - rx)} ${cy}A${rx} ${ry} 0 0 0 ${num(cx + rx)} ${cy}A${rx} ${ry + th} 0 0 1 ${num(cx - rx)} ${cy}Z" fill="${INK.paperLo}"/>`
    + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${INK.paperHi}"/>`
    + `<ellipse cx=".7" cy="-11.4" rx="30.4" ry="4.9" fill="${INK.paperLo}" opacity=".6"/>`
    + `<ellipse cx="${num(cx + 1.5)}" cy="${num(cy + 0.8)}" rx="44.6" ry="7.1" fill="none" stroke="${band}" stroke-width="1.1"/>`     // printed ring, off-register
    + (stain ? `<path d="M-27 -9.6C-23 -6.9 -15 -6 -9 -7" fill="none" stroke="${L.mid}" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>` : "")
    + `<path d="${shade}" fill="url(#${id}-b)"/>`
    + `<path d="${ink}" fill="${outline}"/>`;
}

// ---------- the cup ----------
// sh = +1 shades the right side (light from the upper left), -1 shades the left. `interior` is drawn inside the opening,
// `over` on the cup wall (both before the outline, so the pen line sits on top).
function cupArt({ id, rnd, outline, band, sh, interior = "", over = "" }) {
  const S = (v) => v * sh;
  const ho = Jc(HO, rnd), hi = Jc(HI, rnd), ft = Jc(FT, rnd);
  const handle = `<path d="${HANDLE_D}" fill="${INK.paperHi}"/><path d="${[
    pen(ho[0], [2.6, 3.0, 3.2, 3.4]), pen(ho[1], [3.4, 3.6, 3.2, 2.2]),
    pen(hi[0], [2.0, 2.4, 2.6, 2.6]), pen(hi[1], [2.6, 2.4, 2.0, 1.6]),
  ].join("")}" fill="${outline}"/>`;
  // red band: follows the bowl, printed 1.5 units right and .8 down of where it belongs (the hairline above stays in register)
  const yt = -46.5, yb = -37.5, bx = (c, y, d) => xAtY(c, y) + d;
  const bandD = `M${num(bx(BL, yt, -0.4))} ${yt}Q0 ${yt + 13.2} ${num(bx(BR, yt, 0.4))} ${yt}L${num(bx(BR, yb, 0.4))} ${yb}Q0 ${yb + 12} ${num(bx(BL, yb, -0.4))} ${yb}Z`;
  const hair = pen(J([[bx(BL, -50.2, 0.5), -50.2], [-14, -42], [14, -42], [bx(BR, -50.2, -0.5), -50.2]], rnd, 0.3), [0.4, 1.1, 1.1, 0.4]);
  // halftone: coarse dots where the form turns away from the light, fine dots further in
  const dense = `M${S(40)} -70V-6H${S(3)}C${S(14)} -22 ${S(18)} -38 ${S(19.5)} -70Z`;
  const light = `M${S(40)} -70V-6H${S(-7)}C${S(5)} -20 ${S(8)} -38 ${S(9)} -70Z`;
  const lit = [1.3, 1.7, 2.7, 3.2], dark = [3.0, 3.5, 3.6, 3.2];   // thin line on the lit side, heavy on the shadow side
  const bodyInk = [
    pen(J(BL, rnd), sh > 0 ? lit : dark),
    pen(J([BR[3], BR[2], BR[1], BR[0]], rnd), sh > 0 ? dark : lit),
    pen(ft[0], [1.8, 2.4, 2.8, 3.0]), pen(ft[1], [3.0, 2.8, 2.4, 1.8]),
    pen(J(arcC(0, RIM.cy, RIM.rx, RIM.ry, 186, -6), rnd), [1.8, 3.0, 3.4, 1.4]),
    pen(J(arcC(0, RIM.cy, RIM.rx, RIM.ry, -6, -186), rnd), [1.4, 2.0, 2.0, 1.6]),
  ].join("");
  return handle
    + `<use href="#${id}-p" fill="${INK.paperHi}"/>`
    + `<path d="${bandD}" fill="${band}" transform="translate(1.5 .8)"/>`
    + `<g clip-path="url(#${id}-c)"><path d="${light}" fill="url(#${id}-a)"/><path d="${dense}" fill="url(#${id}-b)"/></g>`
    + interior + over
    + `<path d="${hair}${bodyInk}" fill="${outline}"/>`;
}

// ---------- steam: three tapering ink wisps, each on its own clock ----------
// heights: how tall each wisp is, px. fade: how its ink comes and goes over one rise (the SMIL values / keyTimes of its opacity).
const FADES = { late: `values="0;.8;.8;0"`, early: `values="0;.8;.7;0" keyTimes="0;.22;.5;1"` };
function steamArt(rnd, { color, phase, shift = 0, heights = [46, 54, 42], fade = "late" }) {
  if (!FADES[fade]) throw new Error(`cup: unknown steam fade "${fade}" (use ${Object.keys(FADES).join(", ")})`);
  const spec = [[-14 + shift, heights[0], 4.4], [0.5 + shift, heights[1], 5.2], [14.5 + shift, heights[2], 3.9]];
  const groups = spec.map(([x, h0, dur], i) => {
    const y0 = -68 + jitter(rnd, 1.2), h = h0 + jitter(rnd, 3), A = 13 + rnd() * 6, dir = i % 2 ? -1 : 1;
    const c = [[x, y0], [x + dir * A, y0 - h * 0.3], [x - dir * A, y0 - h * 0.7], [x + jitter(rnd, 3.5), y0 - h]];
    const t = `dur="${sec(dur)}" begin="${sec(-(phase + i * 1.4 + 0.3))}" repeatCount="indefinite"`;   // negative begin: frame 0 is already mid-steam
    return `<g><animate attributeName="opacity" ${FADES[fade]} ${t}/><animateMotion path="M0 5l${num(-dir)}-24" ${t}/><path d="${pen(c, [0.5, 2.6, 2.6, 0.4])}"/></g>`;
  });
  return `<g fill="${color}">${groups.join("")}</g>`;
}

// ---------- the coffee ----------
const glint = (x0, y0, x1, y1) => `<path d="M${num(x0)} ${num(y0)}Q${num((x0 + x1) / 2)} ${num(Math.min(y0, y1) - 2.4)} ${num(x1)} ${num(y1)}" fill="none" stroke="${L.glint}" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>`;
const wall = `<ellipse cy="${RIM.cy}" rx="${OP.rx}" ry="${OP.ry}" fill="${INK.paperLo}"/>`;     // inside of the cup, in shade
const surface = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${L.base}" stroke="${L.deep}" stroke-width="1.1" transform="rotate(-1 ${cx} ${cy})"/>` + glint(cx - 18, cy - 2.3, cx - 3, cy - 3.8);
// what shows inside the opening: the upright cup is full to a glinting surface; the cup on its side is an empty bowl (its spill is the caller's)
const uprightInterior = wall + surface(0, -55.4, 29.4, 6.1);
const tippedInterior = (id) => wall + `<g clip-path="url(#${id}-o)"><path d="M-40 -70V-46H40V-70Z" fill="url(#${id}-a)"/><path d="M-40 -70V-52H-4C-12 -58 -8 -64 -4 -70Z" fill="url(#${id}-b)"/></g>`;

export const VARIANTS = ["upright", "tilted", "spoon", "empty", "tipped"];

export function cup({ id, x = 0, y = 0, scale = 1, variant = "upright", steam = true, phase = 0, flip = false, outline = INK.black, band = INK.red, steamColor = INK.mute, seed, motion = true, shadow = "blur", steamHeights, steamFade } = {}) {
  if (!id) throw new Error("cup(): `id` is required");
  if (!VARIANTS.includes(variant)) throw new Error(`cup(): unknown variant "${variant}" (use ${VARIANTS.join(", ")})`);
  checkShadow(shadow);
  const rnd = makeRnd(seed ?? hashSeed(id + variant));
  const R = `filter="url(#${id}-r)"`;
  const cast = (...e) => (shadow === "none" ? "" : `<g${shadow === "blur" ? ` filter="url(#${id}-s)"` : ""} fill="${INK.black}">${e.join("")}</g>`);
  const deskShadow = `<ellipse cx="5" cy="1.4" rx="49" ry="4.6" opacity=".2"/><ellipse cx="2" cy="0" rx="34" ry="2" opacity=".28"/>`;
  const saucer = () => saucerArt({ id, rnd, outline, band, stain: variant !== "tipped" });
  const ownShadow = `<ellipse cx="16" cy="-9.2" rx="17" ry="2.6" fill="url(#${id}-b)"/>`;   // the cup's shadow on the saucer
  let desk = cast(deskShadow), main = "", after = "";

  if (variant === "upright" || variant === "spoon") {
    main = `<g ${R}>${saucer()}${ownShadow}${cupArt({ id, rnd, outline, band, sh: 1, interior: uprightInterior })}</g>`;
    if (variant === "spoon") {
      // a flat metal handle leaning out of the coffee, its bowl showing dark under the surface; it rocks a little, as if just stirred
      const E = [-3, -56.6], b = sec(-phase - 0.7);
      const handle = "M0-.9L22-1.2C31-1.5 37-3 43-3A3 3 0 0 1 43 3C37 3 31 1.5 22 1.2L0 .9Z";
      const rock = `<animateTransform attributeName="transform" type="rotate" values="-2.4;2.6;-1.2;2.2;-2.4" dur="3.6s" begin="${b}" repeatCount="indefinite"/>`;
      after = `<ellipse cx="${E[0]}" cy="${num(E[1] + 0.4)}" rx="9.5" ry="2" fill="none" stroke="${L.deep}" stroke-width=".9" opacity=".5"/>`
        + `<g ${R}><g transform="translate(${E[0]} ${E[1]})"><g>${motion ? rock : ""}`
        + `<g transform="rotate(-52)"><ellipse cx="-4.2" rx="5.4" ry="2.5" fill="${L.deep}" opacity=".55"/>`
        + `<path d="${handle}" fill="${INK.paperHi}" stroke="${outline}" stroke-width="1.4" stroke-linejoin="round"/><path d="M4 .8H40" stroke="${INK.paperLo}" stroke-width="1" stroke-linecap="round"/></g></g></g></g>`;
    }
  } else if (variant === "tilted") {
    const { deg, pv, lip, bead } = TILT;
    const interior = wall + `<g clip-path="url(#${id}-o)"><g transform="rotate(${-deg} 0 ${RIM.cy})">${surface(-1.9, -52.2, 29, 6.2)}</g></g>`;
    const over = `<g fill="${L.base}" stroke="${L.deep}" stroke-width=".8"><path d="${pen([lip, [-30.8, -54], [-30, -51], bead], [1.6, 2.4, 3, 3.2])}"/></g>`;
    main = `<g ${R}>${saucer()}${ownShadow}<g transform="rotate(${deg} ${pv[0]} ${pv[1]})">${cupArt({ id, rnd, outline, band, sh: 1, interior, over })}</g></g>`;
    const w = rotP(bead, deg, pv), t = `dur="4.2s" begin="${sec(-phase - 1.1)}" repeatCount="indefinite"`;
    // the bead swells at the lip, falls to the saucer and is gone; held still (motion: false) it hangs at the lip
    const fall = `<animate attributeName="cy" values="${num(w[1])};${num(w[1])};-10;-10" keyTimes="0;.55;.74;1" ${t}/><animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;.05;.74;.78;1" ${t}/>`;
    after = `<circle cx="${num(w[0])}" cy="${num(w[1])}" r="2.1" fill="${L.base}" stroke="${L.deep}" stroke-width=".7">${motion ? fall : ""}</circle>`;
  } else if (variant === "empty") {
    // dregs in the bottom, and the ring where the coffee used to stand: a stained wash below a thin dark tide line
    const interior = wall + `<g clip-path="url(#${id}-o)"><path d="M-31 -56.4A29.8 6.3 0 0 1 31 -56.4V-40H-31Z" fill="${L.light}" opacity=".4"/><path d="M3 -67H36V-50H-2Z" fill="url(#${id}-a)"/>`
      + `<path d="${pen(J(arcC(0, -56.4, 29.8, 6.3, -183, 3), rnd), [0.6, 1.9, 1.9, 0.7])}" fill="${L.mid}" opacity=".9"/>`
      + `<path d="M-13 -60.4Q-13.6 -58.6-13.2-57.2M10 -61.6Q10.5 -59.8 10.2-58" fill="none" stroke="${L.mid}" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>`
      + `<path d="${wobbleEllipse(1, -55.2, 15, 3, rnd, 0.5)}" fill="${L.deep}"/><path d="${wobbleEllipse(0, -55.3, 10.5, 1.9, rnd, 0.4)}" fill="${L.base}"/>${glint(-6, -55.8, 1, -56.4)}</g>`;
    main = `<g ${R}>${saucer()}${ownShadow}${cupArt({ id, rnd, outline, band, sh: 1, interior })}</g>`;
  } else { // tipped: the cup lies on its side, mouth to the left, handle up; the saucer sits beside it. No liquid: the caller draws the spill.
    const interior = tippedInterior(id);
    const mid = (TL.left + TL.right) / 2;
    desk = cast(deskShadow, `<ellipse cx="${num(mid)}" cy="0.4" rx="${num((TL.right - TL.left) / 2 + 2)}" ry="3.4" opacity=".24"/>`, `<ellipse cx="${num(mid + 3)}" cy="-.4" rx="${num((TL.right - TL.left) / 3)}" ry="1.6" opacity=".3"/>`);
    main = `<g ${R}><g transform="rotate(-1.5 .5 -11)">${saucer()}</g><g transform="translate(${num(TL.dx)} ${num(TL.dy)}) rotate(${-TIP} ${TIP_PV[0]} ${TIP_PV[1]})">${cupArt({ id, rnd, outline, band, sh: -1, interior })}</g></g>`;
  }
  const hot = steam && (variant === "upright" || variant === "tilted" || variant === "spoon");
  const st = hot ? steamArt(rnd, { color: steamColor, phase, shift: variant === "spoon" ? -9 : 0, heights: steamHeights, fade: steamFade }) : "";
  return `<g transform="translate(${num(x)} ${num(y)}) scale(${num(flip ? -scale : scale)} ${num(scale)})">${desk}<g transform="translate(0 ${-SHIFT})">${main}${st}${after}</g></g>`;
}

// ---------- the pieces, for a caller that moves them separately ----------
// cup() is one picture. build-spill.mjs knocks the cup over while the saucer stays put, so it draws the saucer, the upright cup, the
// cup on its side and the steam itself, on one random stream (saucerArt, cupArt, cupArt, steamArt, in that order), and animates each.
// The geometry is in the local frame described at the top; TL places the lying cup (dx, dy: where to move it, left / right: its
// extent, mouth: where the coffee leaves it), SHIFT is the lift cup() applies so that y = 0 is the lowest ink, TIP the angle it lies at.
export { saucerArt, cupArt, steamArt, uprightInterior, tippedInterior, num, SAU, SHIFT, TIP, TIP_PV, TL };
