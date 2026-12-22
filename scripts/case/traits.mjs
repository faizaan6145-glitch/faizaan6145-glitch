// assets/case/traits.svg (860 wide) and assets/case/traits-m.svg (430 wide, phones): "How I work" as ONE typed sheet and ONE cup.
//   node scripts/case/traits.mjs [out.svg [out-m.svg]]
// One page, typed on one machine: the four verbs as a numbered list, each verb printed big and its sentence struck beside or under it
// (the verb is exactly as tall as its two typed lines, so the page has one grid). The sheet lies on the cream desk, folded once and
// flattened, taped at one corner, and a single full-size cup stands on its edge. Two hand marks and nothing else: a red marker loop
// round number 01 (where to start) and one blue ballpoint tick after SHIP (where it ends). There used to be four slips with a cup
// each; that is the stock "how I work" feature grid, so everything that repeated is gone: one sheet, one cup, one loop, one tick.
//   desktop  the verbs in a column, the sentences beside them; the cup stands on the sheet's right edge, half on the paper.
//   phone    the same sheet narrower: each verb on top of its sentence; the cup stands on the sheet's top edge, right of OBSERVE.
// Motion: only the steam (the lib's SMIL, already mid-cycle on frame 0). It is a class (.steam) so that a visitor whose system asks
// for reduced motion gets the finished picture without it (@media (prefers-reduced-motion: reduce), inside the SVG; it works in <img>).
// Light comes from the upper left like the rest of the page: the cup is shaded on its right, every paper and desk shadow falls to the
// lower right. No filters of mine: paper shadows are flat offset layers and the paper tooth is the raster grain tile, so the repaint
// the steam causes stays cheap. (The roughen filter on the cup is the lib's own and sits on a static group, outside the steam.)
// New microcopy: none visible; every printed string is the carried-over copy. Only the accessible title (aria-label and <title>,
// never drawn) is reworded, because the picture is no longer four cups.
import { svgDoc, writeSvg } from "../lib/svg.mjs";
import { INK } from "../lib/tokens.mjs";
import { makeRnd, jitter } from "../lib/rng.mjs";
import { paperBg, grainDefs, tape } from "../lib/paper.mjs";
import { cup, cupDefs } from "../lib/cup.mjs";
import { ring } from "../lib/coffee.mjs";
import { textPath, measure, bbox } from "../lib/type.mjs";
import { typedLine } from "../lib/typed.mjs";
import { scrawlCircle, scrawlCheck } from "../lib/hand.mjs";
import { poly } from "../lib/geom.mjs";

const OUT_D = process.argv[2] || "assets/case/traits.svg";
const OUT_M = process.argv[3] || OUT_D.replace(/\.svg$/, "-m.svg");
const DEBUG = process.env.TRAITS_DEBUG === "1";                  // draws the ink boxes and the steam lane the overlap check uses (never committed)
const r1 = (v) => Math.round(v * 10) / 10;
const rad = (d) => (d * Math.PI) / 180;
// the shared lib prints a few float artefacts (0.27999999999999997); trim them (base64 has no dots, so image data is safe)
const tidy = (s) => s.replace(/\d+\.\d{4,}/g, (m) => String(+(+m).toFixed(3)));

// ── the copy (exact, unchanged) ─────────────────────────────────────────────────────────────────────────────────────────
const TRAITS = [
  { n: "01", title: "OBSERVE", lines: ["Read the sensor before", "you blame the code."] },
  { n: "02", title: "ANALYZE", lines: ["Find the pattern in the", "noise, then test it."] },
  { n: "03", title: "BUILD", lines: ["The smallest thing that", "works, then make it hold."] },
  { n: "04", title: "SHIP", lines: ["If it needs a manual,", "it isn't finished."] },
];

// ── the page grid ───────────────────────────────────────────────────────────────────────────────────────────────────────
// One typewriter, one pitch: the two lines of a sentence are PITCH apart. Anton's cap height is 0.86 em, so a verb of VERB px is as
// tall as both typed lines (PITCH + the typed cap height 13.9): the verb and its sentence share a top and a bottom.
const BODY = 24, PITCH = 29, CAP_T = 13.91, CAP_A = 0.8596;
const VERB = (PITCH + CAP_T) / CAP_A;                            // 49.9

// Layouts. `sheet`: where the paper lies on the canvas (x, y: top-left before the tilt; rot: degrees about its centre).
// `rows(i)`: sheet-local positions of row i: number (nx, ny), verb (vx, vy = baseline), sentence (tx, baselines t1, t2).
// `cup`, `ring`: canvas px. `tape`, `fold`: sheet-local. `size`: the verb's font size.
const DESK = {
  w: 860, h: 436, prefix: "tr", sheet: { x: 30, y: 36, w: 698, h: 356, rot: -1.1 }, size: VERB,
  rows: (i) => { const y1 = 54 + i * 78; return { nx: 30, ny: y1 + PITCH, vx: 88, vy: y1 + PITCH, tx: 272, t1: y1, t2: y1 + PITCH }; },
  cup: { x: 752, y: 340, s: 1.42, phase: 0.3 }, ring: { at: [694, 376], r: 44 }, tape: { x: 20, y: 14, rot: -38 }, fold: 183,
};
const MOB = {
  w: 430, h: 776, prefix: "tm", sheet: { x: 14, y: 130, w: 402, h: 604, rot: -1.3 }, size: 44,
  rows: (i) => { const vy = 100 + i * 132; return { nx: 26, ny: vy, vx: 84, vy, tx: 26, t1: vy + 38, t2: vy + 38 + PITCH }; },
  cup: { x: 312, y: 194, s: 1.25, phase: 0.3 }, ring: { at: [112, 104], r: 42 }, tape: { x: 30, y: 15, rot: -38 }, fold: 314,
};

// ── helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const rotAbout = (p, deg, c) => { const a = rad(deg), co = Math.cos(a), si = Math.sin(a), dx = p[0] - c[0], dy = p[1] - c[1]; return [c[0] + dx * co - dy * si, c[1] + dx * si + dy * co]; };
const toCanvas = (S, p) => { const q = rotAbout(p, S.rot, [S.w / 2, S.h / 2]); return [S.x + q[0], S.y + q[1]]; };
const toSheet = (S, p) => rotAbout([p[0] - S.x, p[1] - S.y], -S.rot, [S.w / 2, S.h / 2]);
const LIGHT = 1;                                                 // paper shadows fall to the lower RIGHT: the light is in the upper left, like the rest of the page

// Hand-cut: no corner is square and no edge is quite straight. Straight-cut on purpose (the contact memo and the portrait are the torn ones).
function sheetShape(P, S) {
  const rnd = makeRnd("shape:" + P), j = (a) => jitter(rnd, a), mid = (a, b, k) => [(a[0] + b[0]) / 2 + j(k), (a[1] + b[1]) / 2 + j(k)];
  const c = [[j(1.6), j(1.6)], [S.w + j(1.6), j(1.6)], [S.w + j(1.6), S.h + j(1.6)], [j(1.6), S.h + j(1.6)]];
  return [c[0], mid(c[0], c[1], 1.1), c[1], mid(c[1], c[2], 1.1), c[2], mid(c[2], c[3], 1.1), c[3], mid(c[3], c[0], 1.1)];
}

function build(Lay, out, titleText) {
  const P = Lay.prefix, S = Lay.sheet;
  const bg = paperBg({ id: P, w: Lay.w, h: Lay.h, seed: "traits-" + P, mottle: 0.5, vignette: 0.55 });
  const pts = sheetShape(P, S), sid = `${P}-sheet`, cid = `${P}-clip`;

  // ── the ink on the sheet (sheet-local px) ──────────────────────────────────────────────────────────────────────────────
  let verbs = "", typed = "";
  const boxes = [];                                               // ink boxes for the layout check, sheet-local
  TRAITS.forEach((T, i) => {
    const r = Lay.rows(i);
    typed += typedLine("typeBold", T.n, { x: r.nx, y: r.ny, size: BODY, seed: "num" + i, dy: 0.9, rot: 1.5, drift: 0.3 });
    verbs += textPath("anton", T.title, { x: r.vx, y: r.vy, size: Lay.size, track: -8, prec: 1 });
    T.lines.forEach((ln, k) => { typed += typedLine("type", ln, { x: r.tx, y: k ? r.t2 : r.t1, size: BODY, seed: "ln" + i + k, dy: 0.9, rot: 1.5, drift: 1.2 }); });
    boxes.push({ what: T.n + " number", box: bbox("typeBold", T.n, { x: r.nx, y: r.ny, size: BODY }) });
    boxes.push({ what: T.n + " verb", box: bbox("anton", T.title, { x: r.vx, y: r.vy, size: Lay.size, track: -8 }) });
    T.lines.forEach((ln, k) => boxes.push({ what: T.n + " line" + (k + 1), box: bbox("type", ln, { x: r.tx, y: k ? r.t2 : r.t1, size: BODY }) }));
  });
  // the verbs are printed, not struck: black ink with paper flecks over it (drawn once, used twice), like the name in the hero
  const wear = grainDefs(P + "w", { seed: "wear", size: 72, dark: 0, light: 0.5 });

  // the red marker loop round 01 (a double loop: it was gone over twice), and one blue tick after SHIP
  const r0 = Lay.rows(0), nW = measure("typeBold", "01", { size: BODY });
  const ncx = r0.nx + nW / 2, ncy = r0.ny - CAP_T / 2;
  let marks = scrawlCircle(ncx, ncy, 25, 21, { w: 3.8, fill: INK.red, rough: 0.55, seed: P + "loop", tilt: -6, turns: 1.14 });
  marks += scrawlCircle(ncx + 1.2, ncy - 0.8, 28.4, 23.2, { w: 2.1, fill: INK.red, rough: 0.7, seed: P + "loop2", tilt: 3, turns: 1.06 });
  const r3 = Lay.rows(3), shipW = measure("anton", "SHIP", { size: Lay.size, track: -8 });
  marks += scrawlCheck(r3.vx + shipW + 40, r3.vy - (CAP_A * Lay.size) / 2, 36, { w: 3.2, fill: INK.blue, rough: 0.5, seed: P + "tick" });

  // ── the sheet itself: flat shadow, paper, mottle, aged rim, grain, fold, ring, ink, tape ───────────────────────────────────
  const frame = `translate(${S.x} ${S.y}) rotate(${S.rot} ${r1(S.w / 2)} ${r1(S.h / 2)})`;
  const sheetDefs = `<path id="${sid}" d="${poly(pts)}"/><clipPath id="${cid}"><path d="${poly(pts)}"/></clipPath><g id="${P}-verbs">${verbs}</g>`;
  let sh = "";
  sh += `<use href="#${sid}" transform="translate(${r1(LIGHT * 5.5)} 6.5)" fill="#1c1916" opacity=".1"/><use href="#${sid}" transform="translate(${r1(LIGHT * 3.6)} 4.4)" fill="#1c1916" opacity=".14"/><use href="#${sid}" transform="translate(${r1(LIGHT * 1.8)} 2.2)" fill="#1c1916" opacity=".22"/>`;
  sh += `<use href="#${sid}" fill="${INK.paperHi}"/>`;
  sh += `<g clip-path="url(#${cid})"><ellipse cx="${r1(S.w * 0.3)}" cy="${r1(S.h * 0.35)}" rx="${r1(S.w * 0.45)}" ry="${r1(S.h * 0.7)}" fill="url(#${P}-lt)" opacity=".5"/>`
    + `<ellipse cx="${r1(S.w * 0.85)}" cy="${r1(S.h * 0.8)}" rx="${r1(S.w * 0.4)}" ry="${r1(S.h * 0.6)}" fill="url(#${P}-dk)" opacity=".35"/>`
    + `<path d="${poly(pts)}" fill="none" stroke="${INK.paperLo}" stroke-width="3" opacity=".5"/></g>`;
  sh += `<use href="#${sid}" fill="url(#${P}-grain)" opacity=".8"/>`;
  sh += `<use href="#${sid}" fill="none" stroke="${INK.paperLo}" stroke-width=".9" stroke-opacity=".55"/>`;
  // folded once, across the gap between 02 and 03, and flattened again: a dark hairline with a light one just under it
  const fy = Lay.fold, fr = makeRnd("fold:" + P), fw = (x) => r1(fy + Math.sin(x / 61 + 1) * 0.9 + jitter(fr, 0.25));
  const foldPts = (dy) => Array.from({ length: Math.round(S.w / 20) + 1 }, (_, k) => `${k ? "L" : "M"}${r1(Math.min(S.w, k * 20))} ${r1(fw(k * 20) + dy)}`).join("");
  sh += `<g clip-path="url(#${cid})" fill="none"><path d="${foldPts(0)}" stroke="#000" stroke-opacity=".12" stroke-width="1.2"/><path d="${foldPts(1.7)}" stroke="#fff" stroke-opacity=".7" stroke-width="1.5"/></g>`;

  // the old ring: a cup stood here before. It crosses the sheet's edge, so the desk part is drawn under the paper and the paper part on it.
  let rings = "", ringDef = "";
  if (Lay.ring) {
    const at = toSheet(S, Lay.ring.at);
    ringDef = `<g id="${P}-rings">` + ring({ cx: r1(at[0]), cy: r1(at[1]), r: Lay.ring.r, seed: P + "ring", w: 3.8, op: 0.62, tint: 0.09 })
      + ring({ cx: r1(at[0] + 6), cy: r1(at[1] + 5), r: Lay.ring.r - 4, seed: P + "ring2", w: 2.4, op: 0.34, tint: 0 }) + "</g>";
    rings = `<use href="#${P}-rings"/>`;
  }
  const tp = Lay.tape, tapeSvg = tape({ x: tp.x, y: tp.y, rot: tp.rot, w: 58, h: 20, seed: P + "tape" });

  // ── the cup: one, full size, in canvas coordinates ───────────────────────────────────────────────────────────────────────
  const c = Lay.cup, cupId = `${P}c1`;
  let cupSvg = cup({ id: cupId, x: c.x, y: c.y, scale: c.s, variant: "spoon", phase: c.phase, flip: false, motion: false });
  const steamTag = `<g fill="${INK.mute}"><g><animate`;
  if (cupSvg.split(steamTag).length !== 2) throw new Error("traits: steam group not found exactly once");
  cupSvg = cupSvg.replace(steamTag, `<g class="steam" fill="${INK.mute}"><g><animate`);

  // ── layout check: typed ink (sampled in canvas coordinates, so the tilt is real) against the cup body and the steam lane ─────
  const body = { x0: c.x - 51 * c.s, x1: c.x + 63 * c.s, y0: c.y - 68 * c.s, y1: c.y + 4 }, lane = { x0: c.x - 42 * c.s, x1: c.x + 30 * c.s, y0: c.y - 146 * c.s, y1: c.y - 68 * c.s };
  const samples = boxes.map((b) => { const pp = []; for (let x = b.box.x; x <= b.box.x + b.box.w + 0.01; x += 4) for (let y = b.box.y; y <= b.box.y + b.box.h + 0.01; y += 3) pp.push(toCanvas(S, [x, y])); return { what: b.what, pp }; });
  const hit = (pp, r) => pp.some((p) => p[0] > r.x0 && p[0] < r.x1 && p[1] > r.y0 && p[1] < r.y1);
  for (const b of samples) {
    if (hit(b.pp, body)) console.warn(`  ! ${P}: cup body overlaps ${b.what}`);
    if (hit(b.pp, lane)) console.warn(`  ! ${P}: steam lane overlaps ${b.what}`);
    for (const p of b.pp) if (p[0] < 10 || p[0] > Lay.w - 10 || p[1] < 6 || p[1] > Lay.h - 6) { console.warn(`  ! ${P}: ${b.what} is within 10 px of the canvas edge`); break; }
  }
  if (Lay.ring) { const q = Lay.ring, rb = { x0: q.at[0] - q.r - 8, x1: q.at[0] + q.r + 12, y0: q.at[1] - q.r - 8, y1: q.at[1] + q.r + 12 }; for (const b of samples) if (hit(b.pp, rb)) console.warn(`  ! ${P}: the old ring touches ${b.what}`); }
  if (lane.y0 < 6) console.warn(`  ! ${P}: steam runs off the top (${r1(lane.y0)})`);
  if (body.x0 < 6 || body.x1 > Lay.w - 6) console.warn(`  ! ${P}: cup is within 6 px of a side edge (${r1(body.x0)}..${r1(body.x1)})`);
  for (const [lx, ly] of [[0, 0], [S.w, 0], [S.w, S.h], [0, S.h]]) { const [x, y] = toCanvas(S, [lx, ly]); if (x < 4 || x > Lay.w - 4 || y < 4 || y > Lay.h - 6) console.warn(`  ! ${P}: sheet corner at ${r1(x)},${r1(y)} is too close to the canvas edge`); }
  for (const [px, py] of [[-29, -10], [29, -10], [29, 10], [-29, 10]]) { const a = rad(tp.rot), [x, y] = toCanvas(S, [tp.x + px * Math.cos(a) - py * Math.sin(a), tp.y + px * Math.sin(a) + py * Math.cos(a)]); if (x < 8 || y < 4) console.warn(`  ! ${P}: tape reaches ${r1(x)},${r1(y)}, too close to the canvas edge`); }

  const dbg = DEBUG ? `<g fill="none" stroke-width="1"><rect x="${r1(body.x0)}" y="${r1(body.y0)}" width="${r1(body.x1 - body.x0)}" height="${r1(body.y1 - body.y0)}" stroke="#f0f"/><rect x="${r1(lane.x0)}" y="${r1(lane.y0)}" width="${r1(lane.x1 - lane.x0)}" height="${r1(lane.y1 - lane.y0)}" stroke="#00f"/></g><g fill="#0a0">${samples.flatMap((b) => b.pp.filter((_, i) => i % 3 === 0).map((p) => `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r=".8"/>`)).join("")}</g>` : "";

  const defs = `<style>@media (prefers-reduced-motion: reduce){.steam{display:none}}</style>${bg.defs}${wear}${sheetDefs}${ringDef}${cupDefs(cupId)}`;
  const doc = `${bg.body}
<g transform="${frame}">${rings}</g>
<g transform="${frame}">${sh}
<g clip-path="url(#${cid})">${rings}</g>
<use href="#${P}-verbs" fill="${INK.black}"/><use href="#${P}-verbs" fill="url(#${P}w-grain)" opacity=".5"/>
<g fill="${INK.black}">${typed}</g>
${marks}
${tapeSvg}
</g>
${cupSvg}${dbg}`;
  writeSvg(out, tidy(svgDoc({ w: Lay.w, h: Lay.h, title: titleText, desc: TRAITS.map((t) => `${t.n} ${t.title}: ${t.lines.join(" ")}`).join(" "), defs, body: doc })));
}

const TITLE = "How I work, typed on one sheet next to a cup of coffee: 01 Observe, 02 Analyze, 03 Build, 04 Ship.";
build(DESK, OUT_D, TITLE);
build(MOB, OUT_M, TITLE);
