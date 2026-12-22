// assets/case/contact.svg : a memo torn off a pad, pinned to the black desk. Filled in by hand (TO: you, FROM: Faizaan, RE: hello), stamped
// "NO FORMS. JUST SAY HI." in red rubber stamp, with a ballpoint note ("issues are open") and an arrow down to the one button that follows.
// assets/case/btn-hi.svg  : that button, a kraft ticket reading SAY HI. The README shows it centred at height="56", like the buttons under the hero.
//                                                                                       node scripts/case/contact.mjs [out.svg]
//
// Why the note says what it says: the GitHub profile has no public email, blog or social link (API fields are empty), so the one way to say hi
// that is real today is an issue on this repository (issues are enabled). The ticket links to /issues/new. If the owner ever publishes an
// email or LinkedIn, type it as its own line under the stamp and make that the button instead; never invent one.
import { dirname } from "node:path";
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK, FONT, W } from "../lib/tokens.mjs";
import { makeRnd, jitter, range } from "../lib/rng.mjs";
import { poly, rad } from "../lib/geom.mjs";
import { paperBg, grainDefs, tornEdge, shadowDefs, stamp, pin } from "../lib/paper.mjs";
import { ring } from "../lib/coffee.mjs";
import { measure, metrics } from "../lib/type.mjs";
import { typedLine } from "../lib/typed.mjs";
import { scrawlArrow } from "../lib/hand.mjs";

const OUT = process.argv[2] || "assets/case/contact.svg";
// the shared lib prints a few float artefacts (0.27999999999999997); trim them (base64 has no dots, so image data is safe)
const tidy = (s) => s.replace(/\d+\.\d{4,}/g, (m) => String(+(+m).toFixed(3)));
const H = 310;
const S = { x: 44, y: 22, w: 780, h: 330, rot: 0.9 };         // the memo; it runs off the bottom of the canvas, towards the button
const M = 24;                                                  // inner margin of the memo

// ── the desk ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const desk = paperBg({ id: "ctd", w: W, h: H, fill: "#161311", hi: "#2b2622", lo: "#080706", mottle: 0.9, vignette: 0.95, seed: "desk-contact" });

// ── the memo: torn off a pad along the top (pale fibre rim); the cut sides wander a fraction of a pixel, so no edge is ruled ──────────
const top = tornEdge(0, 0, S.w, 0, { amp: 2.6, step: 6, seed: "memotop" });
function side(a, b, rnd, { amp = 0.55, step = 44 } = {}) {       // one hand-cut edge, without its end vertex
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.round(len / step)), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len;
  const out = [[a[0], a[1]]];
  for (let k = 1; k < m; k++) { const t = k / m, d = jitter(rnd, amp); out.push([a[0] + (b[0] - a[0]) * t - uy * d, a[1] + (b[1] - a[1]) * t + ux * d]); }
  return out;
}
const outline = (torn) => { const r = makeRnd("cut:memo");      // same dice for both outlines, so the straight sides match and only the torn top differs
  return [...torn.slice(0, -1), ...side([S.w, 0], [S.w, S.h], r), ...side([S.w, S.h], [0, S.h], r), ...side([0, S.h], [0, 0], r)]; };
const edge = { outer: outline(top.out), inner: outline(top.inner) };
const paper = paperBg({ id: "ctp", w: S.w, h: S.h, seed: "memo", mottle: 0.5, vignette: 0.45, grain: 0.8, clip: "ct-c" });

// the form: a typed masthead and three fields whose rules all start in the same place (a printed form has one column), the labels in
// faded grey so the stamp and the pen stay on top
const lab = (s, x, y) => `<text x="${x}" y="${y}" font-family="${FONT.mono}" font-size="13" font-weight="bold" letter-spacing="2.4" fill="${INK.mute}">${s}</text>`;
const rows = [["TO:", 108], ["FROM:", 142], ["RE:", 176]];
const RX = M + Math.max(...rows.map(([t]) => measure("typeBold", t, { size: 13, track: 180 }))) + 18;      // where every rule starts
const masthead = typedLine("typeBold", "MEMO", { x: M, y: 60, size: 30, track: 240, seed: "memo", dy: 0.8, rot: 1.2, drift: 0.6 });
const form = `<use href="#ct-masthead" fill="${INK.black}"/><use href="#ct-masthead" fill="url(#ctw-grain)" opacity=".6"/>
<path d="M${M} 70H${S.w - M}" stroke="${INK.black}" stroke-opacity=".8" stroke-width="2.4"/>
${rows.map(([t, y]) => lab(t, M, y) + `<path d="M${f1(RX)} ${y + 4}H${S.w - M}" stroke="${INK.mute}" stroke-opacity=".5" stroke-width="1.2"/>`).join("")}`;

// ── ballpoint: the fields filled in by hand, then a note and an arrow ───────────────────────────────────────────────────────
// A pen note is one piece of handwriting: it leans a little, rides a little high or low, and never sits dead on the rule. Struck through the
// typed.mjs machinery (a hand of its own, not the typewriter's), so the same letter is alike each time it comes but never identical, as in a
// real signature, instead of one font glyph stamped over and over.
const pen = (text, x, y, size, rot) => `<g transform="rotate(${rot} ${f1(x)} ${f1(y)})">${typedLine("hand", text, { x, y, size, seed: "pen:" + text, machine: "ballpoint", dy: 1.3, rot: 3, drift: 0.5, light: 0.1, breath: 0.03, fill: INK.blue })}</g>`;
const filled = [["you", 33, 2.5, -1.4], ["Faizaan", 34, 1.5, 0.7], ["hello", 34, 2.2, -0.9]]
  .map(([t, size, dy, rot], i) => pen(t, RX + 8 + i * 3, rows[i][1] + dy, size, rot)).join("");

// ── the stamp: pressed across the form, about -6 degrees on the page (the memo itself is tilted +0.9) ───────────────────────
const st = stamp({ id: "cts", x: 458, y: 126, lines: ["NO FORMS.", "JUST SAY HI."], rot: -6.9, size: 54, track: 80, pad: 14, seed: "contact-stamp" });
// the stamp's ink soaks into the paper (multiply), which only works on what shares its group: so it is drawn after the clipped form
// group below, straight on the memo's tilted frame. It sits well inside the paper, so it needs no clip.

// a short pen arrow drops from under the stamp to the middle of the page, where the README centres the button, and the note labels it
const BX = W / 2 - S.x;                                           // the button's centre, in the memo's own frame
const WORDS = "issues are open", NS = 36, NX = BX + 40, NY = 266;
const note = pen(WORDS, NX, NY, NS, -3);
const arrow = scrawlArrow(BX - 4, 222, BX + 6, H - S.y - 8, { w: 3.2, fill: INK.blue, seed: "c-arrow", rough: 0.5, curve: -0.07 });

const defs = `${desk.defs}${paper.defs}${st.defs}${grainDefs("ctw", { seed: "wear", size: 72, dark: 0, light: 0.5 })}${shadowDefs("ct-sh", { dx: 1, dy: 4, blur: 3, alpha: 0.5 })}<clipPath id="ct-c"><path d="${poly(edge.inner)}"/></clipPath><g id="ct-masthead">${masthead}</g>`;
const body = `${desk.body}
<g transform="translate(${S.x} ${S.y}) rotate(${S.rot} ${S.w / 2} ${S.h / 2})">
<g filter="url(#ct-sh)"><path d="${poly(edge.outer)}" fill="${INK.paperHi}"/>${paper.body}</g>
<g clip-path="url(#ct-c)">
<g opacity=".92">${form}</g>
${filled}
${ring({ cx: 96, cy: 262, r: 54, seed: "c-ring", w: 4.4, op: 0.68, tint: 0.1 })}
</g>
${st.body}
${note}
${arrow}
${pin({ x: 342, y: 30, r: 8 })}
</g>`;
const TITLE = "A memo to you from Faizaan, re: hello, stamped in red NO FORMS. JUST SAY HI. A pen note says issues are open, with an arrow pointing down to the button.";
writeSvg(OUT, tidy(svgDoc({ w: W, h: H, title: TITLE, defs, body })));

// ── the button: a kraft ticket, SAY HI ────────────────────────────────────────────────────────────────────────────────────
// One object in the row, so it needs no sibling to rhyme with, but it keeps the family rules of scripts/case/buttons.mjs: a 56 px canvas
// shown at height 56 (so the label is the size you see on a phone), an opaque object with its own edge (it reads the same on a white or a
// dark page), flat stock with tooth and a few fibres, hand-cut edges, a 1 degree tilt, typed ink, one small flat shadow. Not red: red
// belongs to VOLTGUARD LIVE. The two bites are what a ticket punch leaves; the two rules are printed, so it is a ticket and not a label.
function ticket() {
  const id = "bh", BH = 56, Ht = 44, r = 6.4, font = "typeBold", size = 30, track = 90, label = "SAY HI", MID = 26.3, TILT = -1;
  const tw = measure(font, label, { size, track }), Wt = Math.round(tw + 84), cy = Ht / 2, rnd = makeRnd("cut:hi");
  const bite = (cx, a0, a1) => Array.from({ length: 9 }, (_, i) => { const a = rad(a0 + ((a1 - a0) * i) / 8); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; }).slice(0, -1);
  const outline = [...side([0, 0], [Wt, 0], rnd, { amp: 0.45, step: 34 }), ...side([Wt, 0], [Wt, cy - r], rnd), ...bite(Wt, -90, -270), ...side([Wt, cy + r], [Wt, Ht], rnd),
    ...side([Wt, Ht], [0, Ht], rnd, { amp: 0.45, step: 34 }), ...side([0, Ht], [0, cy + r], rnd), ...bite(0, 90, -90), ...side([0, cy - r], [0, 0], rnd)];
  // the object, tilted about its middle, then slid so that middle sits on MID (the line the other buttons centre on) and the left edge on padL
  const a = rad(TILT), cos = Math.cos(a), sin = Math.sin(a), pv = [Wt / 2, Ht / 2], padL = 5, padR = 6;
  const rot = outline.map(([x, y]) => [pv[0] + (x - pv[0]) * cos - (y - pv[1]) * sin, pv[1] + (x - pv[0]) * sin + (y - pv[1]) * cos]);
  const x0 = Math.min(...rot.map((p) => p[0])), x1 = Math.max(...rot.map((p) => p[0])), y0 = Math.min(...rot.map((p) => p[1])), y1 = Math.max(...rot.map((p) => p[1]));
  const tx = padL - x0, ty = MID - pv[1], CW = Math.ceil(x1 + tx + padR), SHD = { dx: 0.8, dy: 2, blur: 1.25, alpha: 0.5 };
  if (y0 + ty < 0.5 || y1 + ty + SHD.dy + SHD.blur * 1.6 > BH - 0.5) console.warn(`  !! ticket leaves the canvas: top ${(y0 + ty).toFixed(1)}, bottom ${(y1 + ty + SHD.dy + SHD.blur * 1.6).toFixed(1)} of ${BH}`);
  // a few fibres, all running the way the sheet was made: some darker, some paler than the stock
  const fr = makeRnd("fibre:hi"); let dark = "", pale = "";
  for (let i = 0; i < 14; i++) { const len = range(fr, 4, 13), an = jitter(fr, 0.1), fx = range(fr, 4, Wt - 4 - len), fy = range(fr, 3, Ht - 3), d = `M${f1(fx)} ${f1(fy)}l${f1(Math.cos(an) * len)} ${f1(Math.sin(an) * len)}`; if (i % 2) pale += d; else dark += d; }
  const ruleY = [5.5, Ht - 5.5], rules = ruleY.map((y) => `M${f1(14 + jitter(rnd, 0.6))} ${f1(y + jitter(rnd, 0.3))}L${f1(Wt - 14 + jitter(rnd, 0.6))} ${f1(y + jitter(rnd, 0.3))}`).join("");
  const glyphs = typedLine(font, label, { x: (Wt - tw) / 2, y: cy + metrics(font, size).cap / 2 + 0.5, size, track, seed: "hi", dy: 0.5, rot: 1, drift: 0.4, light: 0.1, breath: 0.04 });
  const defs = `${grainDefs(id, { seed: "btn-hi", size: 48, dark: 0.85, light: 0.7 })}<clipPath id="${id}-c"><path d="${poly(outline)}"/></clipPath>${shadowDefs(id + "-sh", SHD)}<g id="${id}-t">${glyphs}</g>`;
  const inner = `<path d="${poly(outline)}" fill="${INK.kraft}"/>
<g clip-path="url(#${id}-c)"><path d="${dark}" fill="none" stroke="${INK.kraftLo}" stroke-opacity=".3" stroke-width=".7" stroke-linecap="round"/><path d="${pale}" fill="none" stroke="#d9bd86" stroke-opacity=".5" stroke-width=".7" stroke-linecap="round"/><rect width="${Wt}" height="${Ht}" fill="url(#${id}-grain)" opacity=".16"/><path d="${poly(outline)}" fill="none" stroke="${INK.kraftLo}" stroke-opacity=".5" stroke-width="4"/></g>
<path d="${poly(outline)}" fill="none" stroke="#6a5532" stroke-opacity=".5" stroke-width="1"/>
<path d="${rules}" fill="none" stroke="${INK.black}" stroke-opacity=".55" stroke-width="1.2" stroke-linecap="round"/>
<use href="#${id}-t" fill="${INK.black}"/><use href="#${id}-t" fill="url(#${id}-grain)" opacity=".3"/>`;
  const bodyB = `<g filter="url(#${id}-sh)"><g transform="translate(${f1(tx)} ${f1(ty)}) rotate(${TILT} ${f1(pv[0])} ${f1(pv[1])})">${inner}</g></g>`;
  writeSvg(`${dirname(OUT)}/btn-hi.svg`, tidy(svgDoc({ w: CW, h: BH, title: "SAY HI", defs, body: bodyB })));
}
ticket();
