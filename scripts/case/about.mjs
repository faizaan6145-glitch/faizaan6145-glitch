// assets/case/about.svg (860 wide) and assets/case/about-m.svg (430 wide, phones): "Who Am I" as one desk scene.
//   node scripts/case/about.mjs [out.svg [out-m.svg]]
//
// A print of Patrick Jane (taped, torn on two sides) lies next to a typed sheet that carries the bio, so the one place that says who the
// person is is set in the same four-voice system as the rest of the page (outlined Courier struck by ONE machine, see lib/typed.mjs) and not in
// the reader's default sans. The alt text on the <img> carries the same prose for screen readers and for anyone who copies it.
// Opaque and full-bleed like every other desk scene: nothing relies on the page colour, so dark and light themes show the same picture.
//
// The print. The illustration is a smooth digital colour drawing, so it is printed down to the page's grade the way a press would:
//   * a muted colour plate (35 % saturation, blacks lifted, white knocked out and multiplied into the paper) carries the tones and the line;
//   * an amplitude-modulated halftone (45 degrees, 5 px pitch) prints over the SHADOWS only: the dots grow as the tone darkens and run
//     together in the darkest parts; highlights and the face stay continuous so the eyes keep their line;
//   * the smiley is a second ink: a full red plate keyed out of the picture by colour (red has almost no green), laid 1.4 px off-register over
//     the dark plate that still carries the same smiley, so a dark fringe shows on one side. Nothing else on the print is red.
// Static asset, so feTurbulence / feDisplacementMap / filters are fine here (nothing animates).
//
// Phones get about-m.svg: the same print cropped landscape (so it is short) and the same typed sheet below it on a 430 canvas. The bio is 24 px
// on both canvases (the 24 px floor of docs/DESIGN.md); the sheet grows taller on the phone instead of the type growing smaller.
// If the bio in README.md ever changes, change LEAD / PARAS here, rebuild, and keep the README alt text (ALT) in step.
// New microcopy: none. The bio is the owner's text, word for word; "PATRICK JANE" and "fan tribute" were already on the old portrait.
import { readFileSync } from "node:fs";
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK } from "../lib/tokens.mjs";
import { makeRnd, jitter } from "../lib/rng.mjs";
import { poly } from "../lib/geom.mjs";
import { paperBg, sheetOutline, shadowDefs, tape } from "../lib/paper.mjs";
import { textPath, measure, wrap } from "../lib/type.mjs";
import { typedLine, strike, MACHINE } from "../lib/typed.mjs";

const OUT_D = process.argv[2] || "assets/case/about.svg";
const OUT_M = process.argv[3] || OUT_D.replace(/\.svg$/, "-m.svg");
const TAU = Math.PI * 2;
const n1 = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, "$1.");          // 1 decimal, no leading zero
const tidy = (s) => s.replace(/\d+\.\d{4,}/g, (m) => String(+(+m).toFixed(3)));        // the shared lib prints float artefacts (0.27999999999999997)
const f3 = (v) => String(+v.toFixed(3));

// ── the owner's text, word for word (the README's own bio, which this sheet replaces) ─────────────────────────────────────────────────────
const LEAD = "Full-stack developer,";                                                 // set in the bold face, like the bold lead it had as Markdown
const PARAS = [
  `${LEAD} from ESP32 sensor telemetry to polished, interactive web interfaces.`,
  "Most of what I ship sits in IoT and security, healthcare and agri-tech web apps, and 3D experiments on the web. I also build AI agents with LangChain, FastAPI and the Gemini API.",
];
const ALT = "Patrick Jane, drawn as an illustration next to a hand-painted red smiley, printed on a torn sheet taped to a black desk and labelled fan tribute. Beside it a typed sheet reads: " + PARAS.join(" ");

// the web-size illustration (480 x 480, pure white ground); every crop is done in the SVG
const SRC = 480;
const href = "data:image/jpeg;base64," + readFileSync(new URL("../../assets/jane/web/anime.jpg", import.meta.url)).toString("base64");

// ── layouts. Everything is in canvas px; sheets are placed by their top-left corner and tilted about their own centre ──────────────
const DESK = { fill: "#161311", hi: "#2b2622", lo: "#080706" };
const LAYOUTS = {
  d: {
    out: OUT_D, w: 860, h: 470, id: "ab",
    print: { x: 58, y: 38, w: 268, h: 372, rot: -2.3, art: { x: 14, y: 13, w: 242, h: 296, crop: [38, 0, 404] }, label: { x: 12, y: 266, w: 240, h: 58 }, size: 26 },
    sheet: { x: 316, y: 28, w: 496, rot: 0.8, size: 24, lh: 31, gap: 14, padX: 28, padTop: 34, padBottom: 30 },
  },
  m: {
    out: OUT_M, w: 430, h: 0, id: "ab",                                              // h is worked out from the sheet
    print: { x: 26, y: 22, w: 388, h: 308, rot: -1.6, art: { x: 14, y: 13, w: 364, h: 250, crop: [26, 0, 440] }, label: { x: 12, y: 240, w: 262, h: 58 }, size: 28 },
    sheet: { x: 36, y: 318, w: 384, rot: 0.7, size: 24, lh: 31, gap: 14, padX: 22, padTop: 40, padBottom: 30 },
  },
};

// ── the typed engine: one machine, glyph outlines written once and <use>d per strike ──────────────────────────────────────────────
function makeGlyphs(size) {
  const map = new Map();
  const get = (font, ch) => {
    const k = font + "|" + ch;
    let g = map.get(k);
    if (!g) {
      const m = /d="([^"]+)"/.exec(textPath(font, ch, { size, prec: 1 }));
      g = { id: "g" + map.size.toString(36), d: m ? m[1] : "" };
      map.set(k, g);
    }
    return g;
  };
  return { get, defs: () => [...map.values()].filter((g) => g.d).map((g) => `<path id="${g.id}" d="${g.d}"/>`).join("") };
}

// One typed line. `chars` is [{ ch, bold }]. Same three layers as typedLine(): the machine's habit per letter, the platen's slow wander of the
// baseline and ink along the line, and the finger's small share per strike. (typedLine bakes every glyph into its own <path>; a bio of
// 450 letters would cost 130 KB that way, so here each outline is shared and each strike is a <use>.)
function struckLine(gl, chars, { x, y, size, seed, dy = 0.7, rot = 1.0, drift = 1.0, light = 0.16, breath = 0.05 }) {
  const adv = measure("type", "a", { size, kern: false }), total = chars.length * adv;
  const pl = makeRnd("platen:" + seed), pd = pl() * TAU, pb = pl() * TAU, perD = Math.max(520, total * (0.9 + pl() * 0.6)), perB = Math.max(260, total * (0.55 + pl() * 0.5));
  const gs = [];
  chars.forEach((c, i) => { if (c.ch.trim()) gs.push({ ...c, px: x + i * adv, mid: i * adv + adv / 2, wob: Math.sin((TAU * (i * adv + adv / 2)) / perD + pd) }); });
  const avg = gs.reduce((s, g) => s + g.wob, 0) / (gs.length || 1), finger = makeRnd("finger:" + seed);
  return gs.map((g) => {
    const h = strike(MACHINE, g.ch);
    const gx = g.px + (h.x * 0.6 + jitter(finger, 0.15)) * dy, gy = y + (g.wob - avg) * drift + (h.y + jitter(finger, 0.25)) * dy;
    const a = (h.rot + jitter(finger, 0.25)) * rot;
    const ink = (1 - light * h.ink) * (1 - breath * (0.5 + 0.5 * Math.sin((TAU * g.mid) / perB + pb))) * (1 + jitter(finger, light * 0.25));
    const tf = Math.abs(a) >= 0.05 ? ` transform="rotate(${n1(a)} ${n1(gx + adv / 2)} ${n1(gy)})"` : "", op = ink < 0.995 ? ` opacity="${String(Math.round(ink * 100) / 100).replace(/^0\./, ".")}"` : "";
    return `<use href="#${gl.get(g.bold ? "typeBold" : "type", g.ch).id}" x="${n1(gx)}" y="${n1(gy)}"${tf}${op}/>`;
  }).join("");
}

// the bio, wrapped to the sheet. Paragraph one is the first pass; paragraph two goes back into the machine later (second pass).
function typesetBio(gl, L) {
  const S = L.sheet, textW = S.w - S.padX * 2, size = S.size;
  const out = PARAS.map(() => []);
  let y = S.padTop + size * 0.78, last = y, secondY = y, gapMid = y;
  PARAS.forEach((p, pi) => {
    if (pi) y += S.gap;
    if (pi === 1) { secondY = y; gapMid = (last + size * 0.3 + y - size * 0.7) / 2; }
    const lines = wrap("type", p, textW, { size });
    let pos = 0;
    lines.forEach((ln, li) => {
      const start = p.indexOf(ln, pos);
      pos = start + ln.length;
      const chars = [...ln].map((ch, k) => ({ ch, bold: pi === 0 && start + k < LEAD.length }));
      out[pi].push(struckLine(gl, chars, { x: S.padX, y, size, seed: `bio${pi}.${li}`, dy: 0.7, rot: 1.0, drift: 1.1 }));
      last = y;
      y += S.lh;
    });
  });
  return { first: out[0].join(""), second: out[1].join(""), secondY, gapMid, lastY: last, h: Math.ceil(last + size * 0.3 + S.padBottom), lines: out.map((o) => o.length) };
}

// ── the print: grade, screen and plates ─────────────────────────────────────────────────────────────────────────────────────────────
const PITCH = 5, A0 = 0.2;                                                            // screen pitch (px) and the tone at which a dot fills its cell
const hex1 = (v) => "#" + Math.round(v * 255).toString(16).padStart(2, "0").repeat(3);
function printDefs(id, sc) {
  const lift = 0.15, lo = 0, hi = 0.6, slope = f3(1 / (hi - lo)), icpt = f3(-lo / (hi - lo)), KT = 14, KR = 7;      // KR: how steeply the red key opens (R - 1.8 G + 0.8 B: hue near red, so greys, whites and skin stay out)
  return `<image id="${id}i" width="${f1(SRC * sc)}" height="${f1(SRC * sc)}" href="${href}"/>
<filter id="${id}-gr" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".35"/><feComponentTransfer><feFuncR type="linear" slope="${f3(1 - lift)}" intercept="${lift}"/><feFuncG type="linear" slope="${f3(1 - lift)}" intercept="${lift}"/><feFuncB type="linear" slope="${f3(1 - lift)}" intercept="${lift}"/></feComponentTransfer><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -3 -5.9 -1.1 0 10" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="g" in2="n" scale="1" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="${id}-key" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1.1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  ${KR} ${f3(-1.8 * KR)} ${f3(0.8 * KR)} 0 ${f3(-0.05 * KR)}"/></filter>
<filter id="${id}-lt" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation=".9"/><feColorMatrix type="matrix" values=".33 .59 .08 0 0  .33 .59 .08 0 0  .33 .59 .08 0 0  0 0 0 0 1"/><feComponentTransfer><feFuncR type="linear" slope="${slope}" intercept="${icpt}"/><feFuncG type="linear" slope="${slope}" intercept="${icpt}"/><feFuncB type="linear" slope="${slope}" intercept="${icpt}"/></feComponentTransfer></filter>
<filter id="${id}-thr" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 .078  0 0 0 0 .071  0 0 0 0 .063  ${-KT} 0 0 0 ${f3(KT * A0)}"/></filter>
<radialGradient id="${id}-cell" cx=".5" cy=".5" r=".7071"><stop offset="0" stop-color="${hex1(A0)}"/><stop offset="1" stop-color="#fff"/></radialGradient>
<pattern id="${id}-scr" width="${PITCH}" height="${PITCH}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${PITCH}" height="${PITCH}" fill="url(#${id}-cell)"/></pattern>`;
}

// the picture inside its box (sheet-local px): crop = [source x, source y, source width] mapped onto the box width
function artLayers(id, A, sc, grain) {
  const [sx, sy] = A.crop, ox = A.x - sx * sc, oy = A.y - sy * sc;
  const reg = { dx: 1.4, dy: -1.0 };                                                  // the red plate lands a hair right and up of the dark plate
  return {
    defs: `<clipPath id="${id}-ac"><rect x="${A.x}" y="${A.y}" width="${A.w}" height="${A.h}"/></clipPath><clipPath id="${id}-sc"><ellipse cx="${f1(ox + 121 * sc)}" cy="${f1(oy + 208 * sc)}" rx="${f1(76 * sc)}" ry="${f1(92 * sc)}"/></clipPath>`,
    body: `<g clip-path="url(#${id}-ac)"><g style="mix-blend-mode:multiply">
<use href="#${id}i" x="${f1(ox)}" y="${f1(oy)}" filter="url(#${id}-gr)"/>
<g filter="url(#${id}-thr)" opacity=".92"><rect x="${A.x}" y="${A.y}" width="${A.w}" height="${A.h}" fill="url(#${id}-scr)"/><use href="#${id}i" x="${f1(ox)}" y="${f1(oy)}" filter="url(#${id}-lt)" style="mix-blend-mode:multiply"/></g>
<g clip-path="url(#${id}-sc)"><use href="#${id}i" x="${f1(ox + reg.dx)}" y="${f1(oy + reg.dy)}" filter="url(#${id}-key)"/></g>
</g><rect x="${A.x}" y="${A.y}" width="${A.w}" height="${A.h}" fill="url(#${grain})" opacity=".55"/></g>`,
  };
}

// a torn-edged sheet carrying the print, a label stuck across its foot and two pieces of tape
function buildPrint(L) {
  const P = L.print, id = L.id, A = P.art, sc = A.w / A.crop[2];
  const edge = sheetOutline({ x: 0, y: 0, w: P.w, h: P.h, tear: { left: true, bottom: true }, amp: 3.4, step: 7, seed: "about" });
  const inner = edge.inner.map(([x, y]) => [Math.min(x, P.w - 1.8), Math.max(y, 1.8)]);   // the cut sides get a pale 1.8 px rim too
  const paper = paperBg({ id: id + "p", w: P.w, h: P.h, seed: "about", mottle: 0.5, vignette: 0.42, grain: 0.8, clip: id + "-pc" });
  const art = artLayers(id, A, sc, id + "p-grain");
  const B = P.label, rl = makeRnd("about:label"), j = () => jitter(rl, 0.7);
  const strip = poly([[B.x + j(), B.y + j()], [B.x + B.w + j(), B.y + j()], [B.x + B.w + j(), B.y + B.h + j()], [B.x + j(), B.y + B.h + j()]]);
  const nameW = measure("typeBold", "PATRICK JANE", { size: P.size, track: 60 });
  const label = `<g transform="rotate(-1.3 ${f1(B.x + B.w / 2)} ${f1(B.y + B.h / 2)})"><path d="${strip}" transform="translate(1.4 2.4)" fill="#000" opacity=".3"/><path d="${strip}" fill="${INK.paperHi}" stroke="${INK.paperLo}" stroke-width=".9" stroke-linejoin="miter"/><rect x="${B.x + 1}" y="${B.y + 1}" width="${B.w - 2}" height="${B.h - 2}" fill="url(#${id}p-grain)"/>
<g fill="${INK.black}">${typedLine("typeBold", "PATRICK JANE", { x: B.x + (B.w - nameW) / 2, y: B.y + B.h * 0.55, size: P.size, track: 60, seed: "name", dy: 0.8, rot: 1.2, drift: 0.9 })}</g>
<g fill="#4a443d">${typedLine("type", "fan tribute", { x: B.x + (B.w - nameW) / 2 + 1, y: B.y + B.h * 0.55 + 17, size: 15, track: 110, seed: "ft", dy: 0.5, rot: 0.8, drift: 0.3 })}</g></g>`;
  const tapes = tape({ x: 20, y: 20, rot: -38, w: 88, seed: "ab1", opacity: 0.9 }) + tape({ x: P.w - 56, y: 9, rot: 3.5, w: 58, h: 20, seed: "ab2", fill: "#e3d6a8", opacity: 0.8 });
  return {
    defs: `${paper.defs}${printDefs(id, sc)}${art.defs}<clipPath id="${id}-pc"><path d="${poly(inner)}"/></clipPath>`,
    body: `<path d="${poly(edge.outer)}" fill="${INK.paperHi}"/>${paper.body}${art.body}${label}${tapes}`,
  };
}

// ── the typed sheet: cut with scissors (a hair off square, pale rim), one fold, the bio struck on it ────────────────────────────────────
function cutRect(w, h, seed) {
  const r = makeRnd("cut:" + seed), pts = [];
  const side = (x1, y1, x2, y2) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / 70)); for (let i = 0; i < n; i++) { const t = i / n; pts.push([x1 + (x2 - x1) * t + jitter(r, 0.35), y1 + (y2 - y1) * t + jitter(r, 0.35)]); } };
  side(0, 0, w, 0); side(w, 0, w, h - 3); pts.push([w - 0.4 + jitter(r, 0.2), h - 3.2], [w - 3.4, h - 0.3 + jitter(r, 0.2)]); side(w - 3.4, h, 0, h); side(0, h, 0, 0);
  return pts;
}
function buildSheet(L, gl, bio, shareGrain) {
  const S = L.sheet, id = L.id, h = S.h;
  const outer = cutRect(S.w, h, "bio"), innerPts = [[1.7, 1.7], [S.w - 1.7, 1.7], [S.w - 1.7, h - 1.7], [1.7, h - 1.7]];
  const paper = paperBg({ id: id + "q", w: S.w, h, fill: INK.paperHi, hi: "#fbf6ec", seed: "bio-sheet", mottle: 0.4, vignette: 0.4, grain: 0.75, clip: id + "-qc" });
  // the sheet shares the print's grain tile (one PNG less in the file); its own tile is dropped from the defs
  const pdefs = paper.defs.replace(new RegExp(`<pattern id="${id}q-grain"[\\s\\S]*?</pattern>`), ""), pbody = paper.body.split(`${id}q-grain`).join(shareGrain);
  const fy = Math.round(bio.gapMid);                                                     // the fold falls in the gap between the paragraphs
  const crease = `<path d="M0 ${fy}H${S.w}" stroke="#000" stroke-opacity=".07" stroke-width="1"/><path d="M0 ${fy + 1}H${S.w}" stroke="#fff" stroke-opacity=".4" stroke-width="1"/>`;
  const inked = (ref, fill, wear) => `<use href="#${ref}" fill="${fill}"/><use href="#${ref}" fill="url(#${shareGrain})" opacity="${wear}"/>`;
  // second pass: paragraph two went back into the machine a hair crooked, on a tired ribbon
  const second = `<g transform="rotate(.28 ${S.padX} ${f1(bio.secondY)})">${inked(id + "-t2", "#2e2924", 0.7)}</g>`;
  return {
    defs: `${pdefs}<clipPath id="${id}-qc"><path d="${poly(innerPts)}"/></clipPath><g id="${id}-t1">${bio.first}</g><g id="${id}-t2">${bio.second}</g>`,
    body: `<path d="${poly(outer)}" fill="${INK.paperHi}"/>${pbody}<g clip-path="url(#${id}-qc)">${crease}</g>${inked(id + "-t1", INK.black, 0.5)}${second}`,
  };
}

// ── assemble one file ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
function build(L, seedTag) {
  const id = L.id, gl = makeGlyphs(L.sheet.size), bio = typesetBio(gl, L);
  L.sheet.h = bio.h;
  if (!L.h) L.h = Math.ceil(L.sheet.y + L.sheet.h + 34);
  const desk = paperBg({ id: id + "d", w: L.w, h: L.h, ...DESK, mottle: 0.9, vignette: 0.95, seed: "desk-about" + seedTag });
  const print = buildPrint(L), sheet = buildSheet(L, gl, bio, id + "p-grain");
  const at = (o) => `translate(${o.x} ${o.y}) rotate(${o.rot} ${f1(o.w / 2)} ${f1(o.h / 2)})`;
  const defs = `${desk.defs}${print.defs}${sheet.defs}${shadowDefs(id + "-sh", { dx: 1.5, dy: 5, blur: 3.5, alpha: 0.5 })}${gl.defs()}`;
  const body = `${desk.body}
<g filter="url(#${id}-sh)"><g transform="${at(L.sheet)}">${sheet.body}</g></g>
<g filter="url(#${id}-sh)"><g transform="${at(L.print)}">${print.body}</g></g>`;
  const doc = tidy(svgDoc({ w: L.w, h: L.h, title: ALT, defs, body }));
  writeSvg(L.out, doc);
  return { bio, L };
}

const rd = build(LAYOUTS.d, "");
console.log("desktop", `${LAYOUTS.d.w}x${LAYOUTS.d.h}`, "sheet h", LAYOUTS.d.sheet.h, "lines", rd.bio.lines.join("+"));
const rm = build(LAYOUTS.m, "-m");
console.log("phone  ", `${LAYOUTS.m.w}x${LAYOUTS.m.h}`, "sheet h", LAYOUTS.m.sheet.h, "lines", rm.bio.lines.join("+"));
