// assets/case/quote.svg : the line as a ruled index card taped to the black desk. One printed serif line with a red marker underline,
// the credit typed on the card's header line, a cup ring in the empty lower right. Nothing else: the card is meant to breathe.
//
// The words are the owner's own and blend two things Jane really says: "I'm not a psychic." (Bleeding Heart [2.12], Pretty Red Balloon
// [4.03]) and "No, just paying attention." (Pilot [1.01], to Mrs. Tolliver). He never says it as one line (not in Wikiquote seasons 1-6,
// nor in the transcripts checked), so it carries no quotation marks and the credit says AFTER. If the owner prefers a verbatim card,
// the Pilot answer is the one to print, with the marks back and the credit without AFTER. No second line of copy: the page says the
// rest elsewhere (about, traits).
//                                                                                       node scripts/case/quote.mjs [out.svg]
import { svgDoc, writeSvg } from "../lib/svg.mjs";
import { INK, W } from "../lib/tokens.mjs";
import { paperBg, grainDefs, tape, shadowDefs } from "../lib/paper.mjs";
import { textPath, measure, wrap } from "../lib/type.mjs";
import { typedLine } from "../lib/typed.mjs";
import { scrawlUnderline } from "../lib/hand.mjs";
import { makeRnd, range } from "../lib/rng.mjs";
import { noise1, poly, TAU } from "../lib/geom.mjs";
import { L } from "../liquid.mjs";

const OUT = process.argv[2] || "assets/case/quote.svg";
// the shared lib prints a few float artefacts (0.27999999999999997); trim them (base64 has no dots, so image data is safe)
const tidy = (s) => s.replace(/\d+\.\d{4,}/g, (m) => String(+(+m).toFixed(3)));
const QUOTE = "I\u2019m not a psychic.\nI just pay attention.";
const ATTR = "AFTER PATRICK JANE  \u00b7  THE MENTALIST";

// ── geometry. One ruling (R) drives every baseline on the card, like a real pre-ruled card ─────────────────────────────
const C = { x: 80, y: 36, w: 700, h: 226, rot: -1.2 }, R = 28, PAD = 32;
const H = 294, QS = 52;                                     // canvas height, quote size
const rule = (k) => 38 + R * k;                             // k = 0 is the red header line, then one rule per 28 px
const BASE = { attr: 36, q1: rule(2), q2: rule(4) };
const innerW = C.w - PAD * 2;

const q = wrap("serifItalic", QUOTE, innerW, { size: QS });
if (q.length !== 2) throw new Error(`layout changed: quote ${q.length} lines`);
if (measure("typeBold", ATTR, { size: 24, track: 80 }) > innerW) throw new Error("the credit no longer fits the header line");
const P = (font, s, o) => textPath(font, s, { prec: 1, ...o });   // no fill here: the colour comes from the <use> that draws it

// ── the desk: black, worn, even. (The mottle used to be so strong that the margin beside the card read as a spotlight.) ──
const desk = paperBg({ id: "qtd", w: W, h: H, fill: "#161311", hi: "#252019", lo: "#080706", mottle: 0.4, vignette: 0.95, seed: "desk-quote" });

// ── the card ──────────────────────────────────────────────────────────────────────────────────────────────────────────
// Guillotined stock that has lived on a desk: each cut edge wanders a fraction of a pixel (no two are ruled straight) and the corners
// are worn, the lower right most of all. One outline serves as the paper, the shadow, and the clip for rules and stain.
function cardOutline(w, h, seed) {
  const nz = noise1("qedge:" + seed), worn = [1.2, 1.8, 3.6, 0.9];             // corner wear in px: top left, top right, bottom right, bottom left
  const cs = [[0, 0], [w, 0], [w, h], [0, h]], pts = [];
  cs.forEach(([x, y], i) => {
    const [px, py] = cs[(i + 3) % 4], [nx, ny] = cs[(i + 1) % 4];
    const lu = Math.hypot(x - px, y - py), lv = Math.hypot(nx - x, ny - y), u = [(x - px) / lu, (y - py) / lu], v = [(nx - x) / lv, (ny - y) / lv], c = worn[i];
    pts.push([x - u[0] * c, y - u[1] * c], [x - (u[0] - v[0]) * c * 0.3, y - (u[1] - v[1]) * c * 0.3], [x + v[0] * c, y + v[1] * c]);   // a worn corner: in, bulge, out
    const n = Math.round(lv / 40);                                           // along the next edge: a point every 40 px, nudged off the line
    for (let k = 1; k < n; k++) { const t = k / n, d = (nz(i * 40 + (t * lv) / 55) - 0.5) * 0.9; pts.push([x + v[0] * t * lv - v[1] * d, y + v[1] * t * lv + v[0] * d]); }
  });
  return poly(pts);
}
const outline = cardOutline(C.w, C.h, "index-card");
const card = paperBg({ id: "qtc", w: C.w, h: C.h, fill: INK.paperHi, hi: "#fbf6ec", lo: INK.paperLo, seed: "index-card", mottle: 0.4, vignette: 0.4, grain: 0.75, clip: "qt-cc" });
let rules = "";
for (let k = 1; k <= 6; k++) rules += `<path d="M0 ${rule(k)}H${C.w}"/>`;
const redLine = `<path d="M0 ${rule(0)}H${C.w}" stroke="${INK.red}" stroke-opacity=".62" stroke-width="1.8"/>`;

// ── a cup ring, drawn to read as coffee and not as a pen circle ──────────────────────────────────────────────────────────
// A dried ring is a dark crisp edge (where the liquid stopped and the pigment piled up) that is heavy on the side the cup tipped to and
// hairline on the other, a gentle shading just inside it, a faint wash over the whole circle and a break where the cup was lifted. Every
// band shares ONE wandering outline on its outer side and reaches inward by its own uneven width. A second, thin ring is the cup put
// down again a few px off. The edge is printed into the paper's tooth, like the ink (the same flecks knock a few holes in it).
function cupRing({ cx, cy, r, seed, gapDeg = 30, N = 80 }) {
  const rnd = makeRnd("qring:" + seed), nz = noise1("qringw:" + seed), ph = [rnd() * TAU, rnd() * TAU, rnd() * TAU];
  const rx = r * range(rnd, 0.99, 1.03), ry = r * range(rnd, 0.95, 0.99), rot = rnd() * Math.PI, a0 = rnd() * TAU, span = TAU - (gapDeg * Math.PI) / 180, tide = rnd() * TAU;
  const at = (a, k) => { const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; };
  const wob = (a) => 1 + 0.018 * (Math.sin(2 * a + ph[0]) + 0.6 * Math.sin(3 * a + ph[1]) + 0.4 * Math.sin(5 * a + ph[2]));
  const band = (width, k0, shift, light = 0.18) => {
    const out = [], inn = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = a0 + span * t, ends = Math.min(1, t / 0.06, (1 - t) / 0.09), taper = ends * ends * (3 - 2 * ends);
      const heavy = 0.5 + 0.5 * Math.cos(a - tide);                                    // 1 on the tipped side, 0 opposite
      const wid = width * (light + (1 - light) * heavy ** 1.4) * (0.7 + 0.6 * nz(i * 0.23 + shift)) * (0.1 + 0.9 * taper);
      out.push(at(a, wob(a) * (1 + k0))); inn.push(at(a, wob(a) * (1 + k0) - wid / r));
    }
    return poly([...out, ...inn.reverse()]);
  };
  const wash = poly(Array.from({ length: 56 }, (_, i) => { const a = a0 + (i / 56) * TAU; return at(a, wob(a) * 0.995); }));
  const e = r * 0.085, core = band(5.6, 0, 17, 0.42);
  return { wash, core, svg: `<use href="#qt-rw" fill="${L.base}" fill-opacity=".06"/><path d="${band(10, 0, 5, 0.3)}" fill="${L.base}" fill-opacity=".1"/><use href="#qt-rc" fill="${L.deep}" fill-opacity=".74"/><use href="#qt-rc" fill="url(#qtw-grain)" opacity=".7"/><g transform="translate(${e.toFixed(1)} ${(e * 0.9).toFixed(1)})"><path d="${band(2.4, -0.02, 31, 0.3)}" fill="${L.base}" fill-opacity=".3"/></g>` };
}
const ring = cupRing({ cx: 592, cy: 140, r: 69, seed: "q-ring" });

// "pay attention" in the second line gets the marker
const pre = measure("serifItalic", "I just ", { size: QS }), span = measure("serifItalic", "pay attention", { size: QS });
const underline = scrawlUnderline(PAD + pre - 3, PAD + pre + span + 6, BASE.q2 + 11, { w: 5, fill: INK.red, seed: "q-ul", rough: 0.55, double: true });

// type is defined once and drawn twice: ink, then paper flecks over it so the black looks printed into the tooth, not filled in
const printed = `${P("serifItalic", q[0], { x: PAD, y: BASE.q1, size: QS })}${P("serifItalic", q[1], { x: PAD, y: BASE.q2, size: QS })}`;
const attr = typedLine("typeBold", ATTR, { x: PAD, y: BASE.attr, size: 24, track: 80, seed: "head", dy: 0.7, rot: 1.2, drift: 0.8 });
const inked = (id, fill, wear) => `<use href="#${id}" fill="${fill}"/><use href="#${id}" fill="url(#qtw-grain)" opacity="${wear}"/>`;

const defs = `${desk.defs}${card.defs}${grainDefs("qtw", { seed: "wear", size: 72, dark: 0, light: 0.5 })}${shadowDefs("qt-sh", { dx: 1, dy: 4, blur: 3, alpha: 0.5 })}<clipPath id="qt-cc"><path d="${outline}"/></clipPath><path id="qt-rw" d="${ring.wash}"/><path id="qt-rc" d="${ring.core}"/><g id="qt-printed">${printed}</g><g id="qt-attr">${attr}</g>`;
const frame = `translate(${C.x} ${C.y}) rotate(${C.rot} ${C.w / 2} ${C.h / 2})`;
const body = `${desk.body}
<g transform="${frame}" filter="url(#qt-sh)"><path d="${outline}" fill="${INK.paperHi}"/>${card.body}</g>
<g transform="${frame}">
<g clip-path="url(#qt-cc)"><g fill="none" stroke="#a89878" stroke-opacity=".42" stroke-width="1.3">${rules}</g>${redLine}${ring.svg}</g>
${inked("qt-printed", INK.black, 0.28)}
${inked("qt-attr", INK.black, 0.5)}
${underline}
${tape({ x: 300, y: -1, w: 96, h: 22, rot: -2.5, seed: "q1", opacity: 0.9 })}
</g>`;
writeSvg(OUT, tidy(svgDoc({ w: W, h: H, title: "Index card on a black desk: I\u2019m not a psychic. I just pay attention. After Patrick Jane, The Mentalist.", defs, body })));
