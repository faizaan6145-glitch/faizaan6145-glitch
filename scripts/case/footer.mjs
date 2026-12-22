// assets/case/footer.svg : the closing credits. A slim strip (860 x 124) on the black desk of the hero: the show's red marker smiley drawn
// by hand (two runs of wet marker, none alike), and beside it two lines typed by the same machine as the buttons and the memo (lib/typed.mjs):
// the sign-off in cream with one marker underline, and under it the disclaimer in a dimmer ink. Both are 24 px, the page's smallest
// must-read size, and both are outlined to paths (a live <text> would draw in a different face on every machine). Red is the only accent
// (the smiley and the underline share one pen and one print grain); everything else is cream on black. There is no year anywhere: a static
// image cannot know what year it is, so "(c) 2026" would be wrong from the first of January.
//   node scripts/case/footer.mjs [out.svg]        (default: assets/case/footer.svg)
// Static asset, opaque and full-bleed, so it looks the same on a white or a dark page.
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK, W, M } from "../lib/tokens.mjs";
import { makeRnd, jitter } from "../lib/rng.mjs";
import { poly } from "../lib/geom.mjs";
import { paperBg, grainDefs } from "../lib/paper.mjs";
import { metrics, measure } from "../lib/type.mjs";
import { typedLine } from "../lib/typed.mjs";
import { scrawlCircle, scrawlUnderline, brush, dot } from "../lib/hand.mjs";

const OUT = process.argv[2] || "assets/case/footer.svg";
const H = 124;

const desk = paperBg({ id: "ft", w: W, h: H, fill: "#161311", hi: "#2b2622", lo: "#080706", mottle: 0.9, vignette: 0.95, seed: "footer-desk" });

// ── the smiley: a circle, two eyes, a mouth, two runs. The marks are filled outlines from hand.mjs; fill "inherit" lets one <use> ink them
// and a second <use> lay paper tooth over the very same shapes (so the red is printed on the desk's stock, not floating above it).
// K shrinks the face but not the pen (the marker is the same marker), so the strip can stay slim. Nothing is mirrored: the eyes differ in
// size and height, the smile is heavier and higher on the right, the two runs differ in length, width, lean and bead.
const K = 0.9, F = { x: 90, y: 53 }, ink = { fill: "inherit" };              // the ring's left edge lands on the 48 px page margin
const at = (dx, dy) => [F.x + dx * K, F.y + dy * K];
// A run of wet marker. It leaves the ring as wide as the pen, narrows to a neck as it falls (the width breathes a little on the way),
// bends once like a real drip does, and gathers into a bead at the end. The stream is a filled outline; the bead is a hand-inked dot.
function run(x, y0, len, { w = 4.2, bead = 3.8, lean = 0, kink = 0, seed }) {
  const rnd = makeRnd("run:" + seed), N = 14, A = [], B = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, y = y0 + len * t;
    const cx = x + lean * t + kink * Math.sin(t * 6.1 + 0.4) * Math.min(1, t * 3) + jitter(rnd, 0.12);
    const hw = (w / 2) * (1 + 0.55 * Math.exp(-((t / 0.16) ** 2)) - 0.36 * t) * (1 + jitter(rnd, 0.1));
    A.push([cx - hw, y]); B.push([cx + hw * (1 + jitter(rnd, 0.08)), y]);
  }
  return `<path d="${poly([...A, ...B.reverse()])}" fill="inherit"/>` + dot(x + lean, y0 + len, bead, { ...ink, seed: "bead-" + seed, rough: 0.35 });
}
const [lx, ly] = at(-21, 38), [rx, ry] = at(11, 41);                         // both start inside the ring's thickness, three px apart
const face = [
  scrawlCircle(F.x, F.y, 43 * K, 42 * K, { ...ink, w: 6.6, rough: 0.42, seed: "face-16", tilt: -4, dir: "cw", start: -112 }),
  dot(...at(-13, -9), 4.6, { ...ink, seed: "eye-l", rough: 0.55 }),
  dot(...at(14, -15), 6, { ...ink, seed: "eye-r", rough: 0.55 }),
  brush([at(-25, 10), at(-15, 22), at(-1, 28), at(14, 24), at(24, 8)], { ...ink, w: 6.2, taper: [0.5, 0.95], rough: 0.5, seed: "mouth" }),
  // two runs of wet marker, a long one and a short one
  run(lx, ly, 22, { w: 4.4, bead: 4.5, lean: -1.6, kink: 1.1, seed: "a" }),
  run(rx, ry, 13, { w: 4, bead: 3.1, lean: 1.1, kink: -0.6, seed: "b" }),
].join("");

// ── the two typed lines: one pair of baselines, the block centred on y = TC (a few px below the middle of the ring, which is the visual
// middle of the whole mark, drips included). The same machine as the buttons ("desk-161"), so an "e" sits as high here as it does on the
// GITHUB tag; each line has its own seed (its own drift and ink).
const CREDIT = "© FAIZAAN  ·  ALWAYS PAYING ATTENTION", SMALL = "Fan tribute to The Mentalist. Not affiliated.";
const TX = 164, TC = 58, size = 24, GAP = 36, cap = metrics("type", size).cap, b1 = f1(TC - (GAP - cap) / 2), b2 = b1 + GAP;
const credit = typedLine("type", CREDIT, { x: TX, y: b1, size, seed: "ft-credit" });
const small = typedLine("type", SMALL, { x: TX, y: b2, size, seed: "ft-small", light: 0.1, breath: 0.03 });    // the disclaimer keeps most of its ink
const right = TX + measure("type", SMALL, { size });
if (right > W - M) console.warn(`  !! the small print ends at x=${f1(right)}, past the page margin (${W - M})`);

// the marker underline sits under the sign-off ("PAYING ATTENTION"), the one place the red comes back; it shares the smiley's group
const ulX0 = TX + measure("type", CREDIT.slice(0, CREDIT.indexOf("PAYING")), { size }), ulX1 = TX + measure("type", CREDIT, { size });
const ul = scrawlUnderline(ulX0 - 2, ulX1 + 4, f1(b1 + 9.5), { ...ink, w: 3.5, seed: "ul-footer", rough: 0.5 });

const INK_SMALL = "#b9ad9a";                                                  // 8:1 on the flat desk (7.3:1 measured on the rendered pixels); the quieter of the two typed inks
const defs = `${desk.defs}${grainDefs("fi", { seed: "footer-ink", size: 48, dark: 0.55, light: 0 })}<g id="ft-red">${face}${ul}</g><g id="ft-cr">${credit}</g><g id="ft-sm">${small}</g>`;
const body = `${desk.body}
<use href="#ft-red" fill="${INK.red}"/><use href="#ft-red" fill="url(#fi-grain)" opacity=".7"/>
<use href="#ft-cr" fill="${INK.paper}"/><use href="#ft-sm" fill="${INK_SMALL}"/>
<g fill="url(#fi-grain)" opacity=".5"><use href="#ft-cr"/><use href="#ft-sm"/></g>`;
writeSvg(OUT, svgDoc({ w: W, h: H, title: "© FAIZAAN · ALWAYS PAYING ATTENTION. A hand-drawn red marker smiley with two drips. Fan tribute to The Mentalist, not affiliated.", defs, body }));
