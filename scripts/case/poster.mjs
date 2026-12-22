// assets/case/poster.svg : the Mentalist poster as a framed print on the case-file desk. Black passe-partout with a bevel-cut
// window, taped and pinned, tilted a degree, a close-up print of one small thing on the poster (its own case-file tag, which is
// unreadable in the framed print), a torn typed credit and one coffee ring under it all.   node scripts/case/poster.mjs [out.svg]
// The photograph is embedded ONCE (<image id="po-img"> in defs) and used twice with <use>: the big print and the close-up.
//
// New microcopy in this file (everything else is the brief's copy): "look closer", a ballpoint note on the close-up print. The close-up
// itself prints the poster's own tiny tag (CASE FILE / RED JOHN / STATUS: UNKNOWN), which is pixels of the artwork, not copy. The
// <title> / aria-label also carry the poster's printed tagline (People lie. Because the truth is harder to face.), as printed on it.
import { readFileSync } from "node:fs";
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK, W } from "../lib/tokens.mjs";
import { makeRnd, range, jitter } from "../lib/rng.mjs";
import { paperBg, tornEdge, pin, shadowDefs } from "../lib/paper.mjs";
import { ring } from "../lib/coffee.mjs";
import { L } from "../liquid.mjs";
import { textPath } from "../lib/type.mjs";
import { inkFilter } from "../lib/hand.mjs";
import { poly, noise1 } from "../lib/geom.mjs";

const OUT = process.argv[2] || "assets/case/poster.svg";
const H = 540;
const IMG = "data:image/jpeg;base64," + readFileSync(new URL("../../assets/jane/web/poster.jpg", import.meta.url)).toString("base64");
const IW = 735, IH = 410;                                  // the web variant, in px

// ── desk ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const desk = paperBg({ id: "pod", w: W, h: H, fill: "#1c1916", hi: "#2b2622", lo: "#080706", mottle: 0.9, vignette: 0.95, seed: "poster-desk" });

// coffee on a dark desk dries paler than it spills: the ring is the one liquid colour (liquid.mjs) mixed toward a dry tan
const mixHex = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");

// ── geometry helpers: a rotated group, and where a point of it lands on the canvas ──────────────────────────────────────
const grp = (g) => `translate(${g.x} ${g.y}) rotate(${g.rot} ${f1(g.w / 2)} ${f1(g.h / 2)})`;
const toXY = (g, lx, ly) => {
  const a = (g.rot * Math.PI) / 180, cx = g.w / 2, cy = g.h / 2, dx = lx - cx, dy = ly - cy;
  return [g.x + cx + dx * Math.cos(a) - dy * Math.sin(a), g.y + cy + dx * Math.sin(a) + dy * Math.cos(a)];
};

// ── the framed print: black mount board, bevel-cut window ───────────────────────────────────────────────────────────────
const PS = 0.835, PW = f1(IW * PS), PH = f1(IH * PS);          // the print as shown
const MAT = { l: 24, r: 24, t: 24, b: 48 };                    // spacing scale: 24 around, 48 weighted at the bottom
const FR = { x: 28, y: 30, rot: -1.1 };
FR.w = f1(PW + MAT.l + MAT.r); FR.h = f1(PH + MAT.t + MAT.b);

const x0 = MAT.l, y0 = MAT.t, x1 = x0 + PW, y1 = y0 + PH, bv = 3.2;     // window and bevel width
const bevel = [
  [[x0, y0], [x1, y0], [x1 - bv, y0 + bv], [x0 + bv, y0 + bv], INK.paperHi],
  [[x0, y0], [x0 + bv, y0 + bv], [x0 + bv, y1 - bv], [x0, y1], INK.paper],
  [[x1, y0], [x1, y1], [x1 - bv, y1 - bv], [x1 - bv, y0 + bv], INK.paperLo],
  [[x0, y1], [x1, y1], [x1 - bv, y1 - bv], [x0 + bv, y1 - bv], "#b3a58b"],
].map(([a, b, c, d, fill]) => `<path d="${poly([a, b, c, d])}" fill="${fill}"/>`).join("");

// A black board on a black desk needs its outline from the board itself. The facing paper is black but the core is cream (the same
// core the bevel shows), so a hair of it catches the lamp on the two edges that face it (top, left) and sits in shade on the other two.
// Each edge is a FILLED sliver whose width drifts (0.6 to 1.5 x), with a few tapered brighter catches on top, so it reads as light on
// board and not as a keyline. One chipped corner (bottom right) and a few lint fibres on the matte surface finish it.
function boardEdge(w, h) {
  const nz = noise1("poster:edge");
  const drift = (base, k, ph) => (a) => base * (0.6 + 0.9 * nz(a / k + ph));
  // side: which edge; a0..a1: stretch along it; t(a): thickness at a; taper: pinch both ends to nothing
  const band = (side, a0, a1, t, taper = false, step = 14) => {
    const n = Math.max(3, Math.round((a1 - a0) / step)), A = [], B = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n, k = taper ? Math.pow(Math.sin((Math.PI * i) / n), 0.55) : 1, d = t(a) * k;
      if (side === "top") { A.push([a, 0]); B.push([a, d]); }
      else if (side === "left") { A.push([0, a]); B.push([d, a]); }
      else if (side === "right") { A.push([w, a]); B.push([w - d, a]); }
      else { A.push([a, h]); B.push([a, h - d]); }
    }
    return poly([...A, ...B.reverse()]);
  };
  const lit = (d, op) => `<path d="${d}" fill="#d6ccb6" fill-opacity="${op}"/>`, glint = (d, op) => `<path d="${d}" fill="#f1e9d8" fill-opacity="${op}"/>`;
  const shade = (d, op) => `<path d="${d}" fill="#7b705f" fill-opacity="${op}"/>`, flat = (v) => () => v;
  // [from, to, thickness, opacity] along each edge: where the lamp catches the board, and where it does not
  const catches = (side, list, paint) => list.map(([a0, a1, t, op]) => paint(band(side, a0, a1, flat(t), true), op)).join("");
  return lit(band("top", 0, w, drift(1.2, 90, 0)), 0.3) + lit(band("left", 0, h, drift(1.2, 90, 9)), 0.28)
    + catches("top", [[30, 118, 2.2, 0.7], [168, 226, 1.7, 0.55], [300, 452, 2.4, 0.72], [510, 548, 1.6, 0.5], [586, 650, 2.1, 0.66]], glint)
    + catches("left", [[22, 96, 2, 0.62], [140, 168, 1.6, 0.5], [214, 340, 2.3, 0.66], [372, 400, 1.6, 0.5]], glint)
    + shade(band("right", 0, h, drift(1.2, 70, 3)), 0.46) + shade(band("bottom", 0, w, drift(1.2, 70, 5)), 0.46)
    + catches("right", [[60, 130, 1.8, 0.4], [190, 280, 2, 0.44], [330, 372, 1.5, 0.34]], shade)
    + catches("bottom", [[40, 100, 1.5, 0.34], [250, 440, 2, 0.44], [520, 620, 1.7, 0.38]], shade)
    + `<path d="${poly([[w, h - 9], [w - 2.4, h - 5], [w - 5.4, h - 2.6], [w - 12, h], [w, h]])}" fill="#a89c86" fill-opacity=".85"/>`;
}

// Lint on a matte black surface: a few short curved fibres (3 to 8 px, half a pixel wide), clustered along the bottom strip and the bottom
// right corner where hands handle the board, one stray on the left. Drawn under the window so they can only ever lie on the mat.
function lint(w, h) {
  const r = makeRnd("poster:lint");
  const at = [[w * 0.64, h - 30, 8], [w * 0.7, h - 17, 6], [w * 0.68, h - 38, 4], [w - 14, h - 34, 6], [w - 9, h - 21, 4], [10, h * 0.5, 5]];
  return `<g fill="none" stroke="#d3c9b3" stroke-linecap="round" stroke-width=".55">${at.map(([x, y, max], i) => {
    const a = range(r, -0.7, 0.7) + (i % 2 ? 0 : Math.PI), len = range(r, 3, max), bend = range(r, -2.5, 2.5);
    const ex = Math.cos(a) * len, ey = Math.sin(a) * len;
    return `<path d="M${f1(x)} ${f1(y)}q${f1(ex / 2 + bend * 0.4)} ${f1(ey / 2 + bend)} ${f1(ex)} ${f1(ey)}" stroke-opacity="${f1(range(r, 0.3, 0.5))}"/>`;
  }).join("")}</g>`;
}

const frameBody = `<rect width="${FR.w}" height="${FR.h}" fill="#0a0908"/>
<rect width="${FR.w}" height="${FR.h}" fill="url(#pod-grain)" opacity=".9"/>
${lint(FR.w, FR.h)}
<g clip-path="url(#po-win)"><use href="#po-img" transform="translate(${x0} ${y0}) scale(${PS})"/><rect x="${x0}" y="${y0}" width="${PW}" height="5" fill="#000" opacity=".3"/><rect x="${x0}" y="${y0}" width="4" height="${PH}" fill="#000" opacity=".2"/><rect x="${x0}" y="${y0}" width="${PW}" height="${PH}" fill="url(#pod-grain)" opacity=".7"/></g>
${bevel}
${boardEdge(FR.w, FR.h)}`;

// ── the close-up print: a real blow-up of one small thing on the poster ─────────────────────────────────────────────────
// The poster carries a tiny typed tag in its top right corner (CASE FILE / RED JOHN / STATUS: UNKNOWN) that is a few pixels tall in the
// framed print, so on the print it cannot be read. The close-up is that corner, printed at CS x the photograph (the framed print is at
// PS = .835, so about 2.3 x bigger than the poster shows it). Same photograph, no new pixels: it stays a little soft, like an enlargement.
// Source px: the tag is x 658 to 700, y 62 to 102; the thick rule at x 723 is the edge of the poster's own corner bracket.
const CROP = { x: 646, y: 50, w: 86, h: 78 }, CS = 1.9;        // source px, and the scale it is printed at
const CP = { w: f1(CROP.w * CS), h: f1(CROP.h * CS) }, BORD = { t: 8, s: 8, b: 34 };
const PH2 = { x: 636, y: 138, rot: 4.2, w: CP.w + BORD.s * 2, h: CP.h + BORD.t + BORD.b };
// po-dev: a gamma of 1.3 on the picture only (the filter region is the window, so the browser never shades the whole enlarged image).
// It deepens the mid tones the way a developed print is a little richer than the page it copies, so the pale picture does not melt into
// the pale border and the typed tag reads. Not a sharpen: an unsharp mask was tried and only made the JPEG blocks crunchy.
const rndP = makeRnd("poster:photo"), jq = () => jitter(rndP, 0.9);
const photoPaper = poly([[jq(), jq()], [PH2.w + jq(), jq()], [PH2.w + jq(), PH2.h + jq()], [jq(), PH2.h + jq()]]);
const photoBody = `<path d="${photoPaper}" fill="${INK.paperHi}"/><path d="${photoPaper}" fill="url(#pod-grain)"/>
<g clip-path="url(#po-win2)"><g filter="url(#po-dev)"><use href="#po-img" transform="translate(${f1(BORD.s - CROP.x * CS)} ${f1(BORD.t - CROP.y * CS)}) scale(${CS})"/></g><rect x="${BORD.s}" y="${BORD.t}" width="${CP.w}" height="${CP.h}" fill="url(#pod-grain)" opacity=".6"/></g>
<g transform="rotate(-2.5 ${f1(PH2.w / 2)} ${f1(PH2.h - 14)})" filter="url(#po-ink)">${textPath("hand", "look closer", { x: 14, y: PH2.h - 9, size: 25, fill: INK.blue, prec: 1 })}</g>`;

// ── the torn typed credit: a skewed scrap, torn on all four sides, lying across the bottom of the mount ──────────────────
const SC = { x: 172, y: 412, w: 252, h: 98, rot: -3.2 };
const sq = [[0, 5], [SC.w - 3, 0], [SC.w, SC.h - 9], [9, SC.h]];
const sides = sq.map((a, i) => tornEdge(a[0], a[1], sq[(i + 1) % 4][0], sq[(i + 1) % 4][1], { amp: i % 2 ? 3.6 : 2.4, step: 6, seed: "scrap" + i }));
const scOuter = sides.flatMap((s) => s.out.slice(0, -1)), scInner = sides.flatMap((s) => s.inner.slice(0, -1));
const scPaper = paperBg({ id: "pos", w: SC.w, h: SC.h, fill: "#e4d9c3", seed: "scrap", mottle: 0.6, vignette: 0.45, clip: "pos-c" });
const ink = (t, { font = "type", ...o }) => textPath(font, t, { size: 24, fill: INK.black, prec: 1, ...o });
const scrapBody = `<g transform="${grp(SC)}" filter="url(#pos-sh)"><path d="${poly(scOuter)}" fill="${INK.paperHi}"/>${scPaper.body}<g clip-path="url(#pos-c)"><g filter="url(#po-ink)">${ink("Fan tribute to", { x: 24, y: 41 })}${ink("The Mentalist", { x: 27, y: 72, font: "typeBold" })}</g></g></g>`;

// ── tape: three strips, three different cuts (the lib strip stamps one shape) ───────────────────────────────────────────
// ends: "s" serrated off the roll, "c" scissor-cut a few degrees off square, "r" ragged. streaks: [height 0..1, inset left, inset right, opacity].
// lift: "l" | "r" peels that end up a little (paler, more opaque flap with its own shadow). crease: a wrinkle across the strip at that fraction.
function tapeP({ x, y, w = 70, h = 22, rot = -6, seed, fill = "#d9cd9d", opacity = 0.8, ends = "ss", streaks = [], lift = "", crease = 0 }) {
  const rnd = makeRnd("poster:tape:" + seed), hw = w / 2, hh = h / 2;
  const end = (kind, dir) => {
    let ts, ins;
    if (kind === "s") { const n = Math.round(h / 3.2); ts = Array.from({ length: n + 1 }, (_, i) => i / n); ins = ts.map((_, i) => (i % 2 ? 2.4 : 0) + jitter(rnd, 0.5)); }
    else if (kind === "c") { const k = (rnd() < 0.5 ? -1 : 1) * range(rnd, 1.6, 3); ts = [0, 1]; ins = [Math.max(0, -k) + 0.3, Math.max(0, k) + 0.3]; }
    else { ts = [0, 0.17, 0.36, 0.52, 0.7, 0.86, 1]; ins = ts.map(() => range(rnd, 0, 3.6)); }
    return ts.map((t, i) => [dir * (hw - ins[i]), -hh + h * t]);
  };
  const pts = [...end(ends[0], -1), ...end(ends[1], 1).reverse()], d = poly(pts);
  const sk = streaks.map(([t, a, b, op]) => `<path d="M${f1(-hw + a)} ${f1(-hh + h * t)}H${f1(hw - b)}" stroke="#fff" stroke-opacity="${op}" stroke-width="1.2"/>`).join("");
  const cr = crease ? `<path d="M${f1(-hw + w * crease)} ${f1(-hh + 0.5)}l2.6 ${h - 1}" stroke="#000" stroke-opacity=".13" stroke-width=".9"/><path d="M${f1(-hw + w * crease + 1.3)} ${f1(-hh + 0.5)}l2.6 ${h - 1}" stroke="#fff" stroke-opacity=".3" stroke-width=".8"/>` : "";
  let flap = "";
  if (lift) {
    const s = lift === "r" ? 1 : -1, fx = s * (hw - 12), ex = s * hw, q = [[fx, -hh + 1], [ex - s * 1.4, -hh + 1.6], [ex - s * 3.6, hh - 1.4], [fx - s * 2.4, hh - 1]];
    flap = `<path d="${poly(q)}" transform="translate(${f1(s * 1)} 2)" fill="#000" opacity=".22"/><path d="${poly(q)}" fill="#efe8c4" fill-opacity=".93"/><path d="M${f1(fx)} ${f1(-hh + 1)}L${f1(fx - s * 2.4)} ${f1(hh - 1)}" stroke="#000" stroke-opacity=".16" stroke-width=".9"/>`;
  }
  return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot})"><path d="${d}" transform="translate(.8 1.4)" fill="#000" opacity=".16"/><path d="${d}" fill="${fill}" fill-opacity="${opacity}"/>${sk}${cr}${flap}<path d="${d}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/></g>`;
}

// ── red thread: slack, so it bows toward the floor; a lighter dashed hairline on top reads as the lay of twisted cotton ──────
function thread([ax, ay], [bx, by], seed) {
  const rnd = makeRnd("poster:thread:" + seed), dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
  let nx = -dy / len, ny = dx / len; if (ny < 0) { nx = -nx; ny = -ny; }       // the normal that points down the page
  const bow = len * range(rnd, 0.09, 0.115);
  const c1 = [ax + dx * 0.3 + nx * bow * 1.15, ay + dy * 0.3 + ny * bow * 1.15];
  const c2 = [ax + dx * 0.7 + nx * bow * 0.7 + jitter(rnd, 1.4), ay + dy * 0.7 + ny * bow * 0.7 + jitter(rnd, 1.4)];
  const d = `M${f1(ax)} ${f1(ay)}C${f1(c1[0])} ${f1(c1[1])} ${f1(c2[0])} ${f1(c2[1])} ${f1(bx)} ${f1(by)}`;
  return `<path d="${d}" transform="translate(1.4 2.6)" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="1.8"/><path d="${d}" fill="none" stroke="${INK.red}" stroke-width="1.9" stroke-linecap="round"/><path d="${d}" transform="translate(-.4 -.5)" fill="none" stroke="#ee8c86" stroke-opacity=".5" stroke-width=".7" stroke-dasharray="6 3.4"/>`;
}

// ── assemble ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const defs = `${desk.defs}${scPaper.defs}
<image id="po-img" width="${IW}" height="${IH}" href="${IMG}"/>
<clipPath id="po-win"><rect x="${x0}" y="${y0}" width="${PW}" height="${PH}"/></clipPath>
<filter id="po-dev" filterUnits="userSpaceOnUse" x="${BORD.s}" y="${BORD.t}" width="${CP.w}" height="${CP.h}" color-interpolation-filters="sRGB"><feComponentTransfer>${["R", "G", "B"].map((c) => `<feFunc${c} type="gamma" amplitude="1" exponent="1.3" offset="0"/>`).join("")}</feComponentTransfer></filter>
<clipPath id="po-win2"><rect x="${BORD.s}" y="${BORD.t}" width="${CP.w}" height="${CP.h}"/></clipPath>
<clipPath id="pos-c"><path d="${poly(scInner)}"/></clipPath>
${inkFilter("po-ink", { scale: 1.25, freq: 0.7, box: [-10, -10, 320, 300] })}
<filter id="po-ringf" filterUnits="userSpaceOnUse" x="590" y="380" width="270" height="160" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".07 .1" numOctaves="3" seed="11" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="3.4" xChannelSelector="R" yChannelSelector="G"/></filter>
${shadowDefs("po-sh", { dx: 3, dy: 6, blur: 4, alpha: 0.46 })}${shadowDefs("po-sh2", { dx: 2, dy: 4, blur: 3, alpha: 0.55 })}${shadowDefs("pos-sh", { dx: 1, dy: 3, blur: 2.5, alpha: 0.55 })}`;

const pinA = toXY(FR, FR.w - 13, 13), pinB = toXY(PH2, PH2.w * 0.6, 12);
const tl = toXY(FR, 6, 6), bl = toXY(FR, 26, FR.h - 15);
const body = `${desk.body}
<g opacity=".88" filter="url(#po-ringf)">${ring({ cx: 724, cy: 458, r: 62, seed: "poster-ring", color: mixHex(L.base, "#d8b27a", 0.2), dark: mixHex(L.base, "#d8b27a", 0.55), op: 0.64, tint: 0.09, w: 4.6 })}</g>
<g transform="${grp(FR)}" filter="url(#po-sh)">${frameBody}</g>
${tapeP({ x: tl[0] + 24, y: tl[1] + 10, rot: -38, w: 78, seed: "pt1", ends: "ss", streaks: [[0.28, 6, 6, 0.28], [0.62, 6, 10, 0.26]], opacity: 0.8 })}
${tapeP({ x: bl[0], y: bl[1], rot: 36, w: 60, h: 20, seed: "pt2", ends: "cs", streaks: [[0.42, 12, 7, 0.3]], opacity: 0.74, fill: "#d6c694", lift: "r" })}
${scrapBody}
<g transform="${grp(PH2)}" filter="url(#po-sh2)">${photoBody}</g>
${tapeP({ x: PH2.x + 22, y: PH2.y + 10, rot: -26, w: 64, seed: "pt3", ends: "sr", streaks: [[0.2, 8, 30, 0.2], [0.5, 14, 10, 0.24], [0.8, 6, 24, 0.18]], opacity: 0.86, fill: "#dcd2a6", crease: 0.62 })}
${thread(pinA, pinB, "po-s")}
${pin({ x: pinA[0], y: pinA[1], r: 8 })}${pin({ x: pinB[0], y: pinB[1], r: 7 })}`;

// The tagline is printed on the artwork and is not attributed to anyone there, so the title calls it the printed tagline and says it is a fan tribute (no "official poster").
// README.md carries the same sentence as its alt text; keep the two in step.
const TITLE = "Framed Mentalist poster in a fan tribute. Its printed tagline reads: People lie. Because the truth is harder to face. "
  + "Pinned beside it, a close-up of the poster's own tiny tag (Case file Red John, Status: unknown) with a handwritten note, look closer. "
  + "A torn typed scrap reads: Fan tribute to The Mentalist.";
writeSvg(OUT, svgDoc({ w: W, h: H, title: TITLE, defs, body }));
