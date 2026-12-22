// assets/case/hero.svg : the opening spread. A photographed evidence wall on the desk, taped and pinned, a typed note, red string,
// and the name set big enough to read from across the room.   node scripts/case/hero.mjs [out.svg]
//
// A pinned wall, not a grid. Draw order is print A, the case note, print B, so every overlap has a shadow that says who is on top:
//   * B hangs on one pin and has swung to 6 degrees, the one badly placed thing (A is -2.1, the note -1.4). Its left edge lies over A's
//     right edge, 12 px at the top and 46 px at the bottom, and its lower right corner dips 19 px over the note's top edge.
//   * The note lies over A's bottom right corner (16 px deep). It does not touch the name: the straight edge of the sheet is 20 px from
//     the red plate behind the N (the torn edge moves a few px either way), because covering the N would cost the name its last letter.
//   * Nothing shares an edge any more: B ends at x = 760, the note at x = 811.
//   * The string joins the two pins that are 40 px apart, A's red one (on the rim of the mural's smiley, not on its face) and B's steel one.
// The name is worn unevenly on purpose: the red plate is a hair out of true (its offset drifts from 3.3 / 2.3 px at the F to 4.4 / 3.5 px at
// the N), a corner of the F has flaked off the cream and shows the red underneath, and the Z got the hardest wear (clumps of denser specks and
// a rough edge); the rest of the word is patchy, not evenly speckled.
// The note is 28 px type (10.9 px at a 336 px phone column) in an 11-pitch face, so its widest line is 272 px and the sheet stays 306 wide.
// New microcopy in this file (everything else is the carried-over copy): "exhibit A" (ballpoint aside on print A) and "CASE FILE" (label on
// the note). The old tagline "BUILDS . BREAKS / PAYS ATTENTION" is cut to its second half: nothing on the page explains "breaks".
import { readFileSync } from "node:fs";
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK, W, FONT } from "../lib/tokens.mjs";
import { makeRnd, jitter } from "../lib/rng.mjs";
import { paperBg, sheet, tape, pin, string, gradeDefs, shadowDefs } from "../lib/paper.mjs";
import { textPath, measure, bbox } from "../lib/type.mjs";
import { scrawlCircle, scrawlUnderline, scrawlArrow } from "../lib/hand.mjs";

const OUT = process.argv[2] || "assets/case/hero.svg";
const H = 590;
// web-size variants (scripts/dev/photo.mjs): the full-size originals are 2-3x the bytes for no visible gain at 860 px
const photo = (f) => "data:image/jpeg;base64," + readFileSync(new URL(`../../assets/jane/web/${f}`, import.meta.url)).toString("base64");
const rot = (px, py, cx, cy, deg) => { const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); return [cx + (px - cx) * c - (py - cy) * s, cy + (px - cx) * s + (py - cy) * c]; };
const tp = (font, text, o) => textPath(font, text, { prec: 1, ...o }); // prec 1: 0.05 px error, a fifth fewer bytes
const STEEL = { color: "#9b9488", edge: "#4a443d" }; // neutral steel pins: the red one is on the dark print, steel shows on the red portrait and the cream note
const ID = { desk: "hr-d", note: "hr-n", grade: "hr-g", shadowA: "hr-s1", shadowB: "hr-s2", wear: "hr-wear", hard: "hr-hard", flake: "hr-flake", chip: "hr-chip", ribbon: "hr-ribbon", name: "hr-nm" }; // every id in this file starts with "hr-"

// ── desk ────────────────────────────────────────────────────────────────────────────────────────────────────────────
const desk = paperBg({ id: ID.desk, w: W, h: H, fill: "#161311", hi: "#2b2622", lo: "#080706", mottle: 0.9, vignette: 0.95, seed: "desk" });

// ── photographs (marks are drawn inside the photo's own group so they tilt with it) ───────────────────────────────────
// A is a print with a caption margin (36 px) like a darkroom proof; B is a square print with an even border. Different frames, different shadows.
const A = { x: 46, y: 38, w: 470, h: 236, rot: -2.1, pad: 7, padB: 36 };
const B = { x: 500, y: 40, w: 240, h: 240, rot: 6, pad: 7, padB: 7 };
const frame = (p, href, filt, extra, shadow, par = "xMidYMid slice") =>
  `<g transform="translate(${p.x} ${p.y}) rotate(${p.rot} ${p.w / 2} ${f1((p.h + p.padB - p.pad) / 2)})" filter="url(#${shadow})"><rect x="${-p.pad}" y="${-p.pad}" width="${p.w + p.pad * 2}" height="${p.h + p.pad + p.padB}" fill="${INK.paperHi}"/><image href="${href}" width="${p.w}" height="${p.h}" preserveAspectRatio="${par}"${filt ? ` filter="url(#${filt})"` : ""}/>${extra}</g>`;
const onFrame = (p, lx, ly) => rot(p.x + lx, p.y + ly, p.x + p.w / 2, p.y + (p.h + p.padB - p.pad) / 2, p.rot); // a point in the print's own coordinates -> the page

// Jane's "Better Call Jane" mug is circled in red marker. The ring runs about 10 px over the print's edge onto the caption margin, the way a
// hand goes straight across a border, and the ballpoint-blue aside lives on that margin (blue on cream is 7:1; on the dark suit it would vanish).
const mugRing = scrawlCircle(151, 208, 49.9, 38.5, { w: 4.4, fill: INK.red, seed: "mug", rough: 0.55, tilt: -6 });
// Written letter by letter so the two i's are not the same stamp: each glyph gets its own small turn and baseline drift.
function penText(text, { x, y, size, fill, seed }) {
  const rnd = makeRnd(seed); let out = "";
  [...text].forEach((ch, i) => {
    if (ch === " ") return;
    const gx = x + measure("hand", text.slice(0, i), { size }), gy = y + jitter(rnd, 0.8), a = jitter(rnd, 1.5);
    out += tp("hand", ch, { x: gx, y: gy, size, fill, attrs: `transform="rotate(${f1(a)} ${f1(gx)} ${f1(gy)})"` });
  });
  return out;
}
const ax = 196, ay = A.h + 27;
const aside = `<g transform="rotate(-2.5 ${ax} ${ay})">${penText("exhibit A", { x: ax, y: ay, size: 26, fill: INK.blue, seed: "ex-a" })}${scrawlArrow(ax - 6, ay - 7, ax - 30, ay - 17, { w: 2.2, fill: INK.blue, seed: "ex-a", curve: 0.2, rough: 0.6 })}</g>`;

// ── the note ────────────────────────────────────────────────────────────────────────────────────────────────────────
// Its bottom edge sits at the name's baseline (556.5); the lines are laid out from the bottom, so a taller or shorter sheet only moves the label.
const FS = 28, TRK = -30, TX = 22; // 28 px type, -30/1000 tracking
const N = { x: 502, y: 282, w: 306, rot: -1.4 };
N.h = 556.5 - N.y;
const nrnd = makeRnd("note-lines");
// typed lines never sit on a perfectly ruled baseline: each one is nudged a few tenths of a pixel and a fraction of a degree
const ty = (font, text, y) => tp(font, text, { x: TX, y, size: FS, track: TRK, fill: INK.black, attrs: `transform="translate(0 ${f1(jitter(nrnd, 0.5))}) rotate(${f1(jitter(nrnd, 0.2))} ${TX} ${y})"` });
const c3 = N.h - 34, c2 = c3 - 34, c1 = c2 - 34, b2 = c1 - 46, b1 = b2 - 34, lab = b1 - 46; // baselines: 34 px leading, 46 between the two groups
const label = `<text x="${TX}" y="${f1(lab)}" font-family="${FONT.mono}" font-weight="700" font-size="20" letter-spacing="2.8" fill="${INK.mute}">CASE FILE</text>`;
const typed = `${ty("typeBold", "Full-stack", b1)}${ty("typeBold", "developer.", b2)}${ty("type", "ESP32 sensors,", c1)}${ty("type", "React front ends,", c2)}${ty("type", "LangChain agents.", c3)}`;
const ul = scrawlUnderline(TX - 2, TX + 3 + measure("typeBold", "developer.", { size: FS, track: TRK }) + 8, b2 + 12, { w: 3.6, fill: INK.red, seed: "ul1", rough: 0.55 });
const note = sheet({ id: ID.note, x: N.x, y: N.y, w: N.w, h: N.h, rot: N.rot, tear: { bottom: true, left: true }, amp: 3.2, seed: "note", content: `${label}<g filter="url(#${ID.ribbon})">${typed}</g>${ul}` });
const onNote = (lx, ly) => { const [x, y] = rot(lx, ly, N.w / 2, N.h / 2, N.rot); return [N.x + x, N.y + y]; };
const [npx, npy] = onNote(40, 13); // the note's own pin, at its top left corner, where it lies over A

// ── the name ────────────────────────────────────────────────────────────────────────────────────────────────────────
const NAME = "FAIZAAN", nameW = 440, size = (nameW / measure("anton", NAME, { size: 100, track: -8 })) * 100, base = 556, NX0 = 44;
// each letter's ink box (origin = the prefix's advance minus the letter's own advance, so kerning and tracking are included), for the wear
const letters = [...NAME].map((ch, i) => { const x = NX0 + measure("anton", NAME.slice(0, i + 1), { size, track: -8 }) - measure("anton", ch, { size }); return { ch, ...bbox("anton", ch, { x, y: base, size }) }; });
const Zi = NAME.indexOf("Z"), Zl = letters[Zi], Zx0 = (letters[Zi - 1].x + letters[Zi - 1].w + Zl.x) / 2, Zx1 = (Zl.x + Zl.w + letters[Zi + 1].x) / 2; // the Z's slot, cut in the middle of the gaps
const zRect = `x="${f1(Zx0)}" y="${f1(Zl.y - 6)}" width="${f1(Zx1 - Zx0)}" height="${f1(Zl.h + 12)}"`;
const tagX = 48.9; // the P's ink starts at the F's ink edge (x = 49.7)

// A corner of the F has flaked off the cream and shows the red plate underneath: a hole in a clip path, two edges of it ragged
const fx = letters[0].x, fy = letters[0].y;
const chipBase = [[-8, -8], [18.5, -8], [12.5, 1], [7.5, 5.5], [4.2, 12.5], [-1.5, 17], [-8, 17]]; // relative to the F's top left ink corner; the last three points sit outside the ink
const crnd = makeRnd("chip"), chipPts = [chipBase[0]];
for (let i = 1; i < chipBase.length - 2; i++) {
  const [x0, y0] = chipBase[i], [x1, y1] = chipBase[i + 1], n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2.4));
  for (let k = 0; k < n; k++) { const t = k / n; chipPts.push([x0 + (x1 - x0) * t + jitter(crnd, 1.5), y0 + (y1 - y0) * t + jitter(crnd, 1.5)]); }
}
chipPts.push(chipBase[chipBase.length - 2], chipBase[chipBase.length - 1]);
const chip = `<clipPath id="${ID.chip}"><path clip-rule="evenodd" d="M0 0H${W}V${H}H0ZM${chipPts.map(([x, y]) => `${f1(fx + x)} ${f1(fy + y)}`).join("L")}Z"/></clipPath>`;

// ── filters (static asset, so feTurbulence is fine here) ──────────────────────────────────────────────────────────────
// hr-wear: worn ink on the name, sparse dark specks (non-repeating, unlike a raster tile) gated by a second, slow noise, so patches of the
// word are cleaner than others like uneven pressure. hr-hard and hr-flake are the Z's extra: clumps of denser specks, and a copy of the
// cream displaced by a fine noise so its edge is rough and the red plate shows in the nicks. Both are confined to the Z's slot by a
// primitive subregion (zRect), so no mask is needed. hr-ribbon: ribbon wear, flecks knocked out of the typed ink.
const nameBox = 'filterUnits="userSpaceOnUse" x="40" y="418" width="448" height="150"'; // the word's ink box plus a margin; a fixed region does not depend on how an engine boxes a <use>
const filt = (id, inner, region = nameBox) => `<filter id="${id}" ${region} color-interpolation-filters="sRGB">${inner}</filter>`;
const wear = filt(ID.wear, `<feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3" seed="11" result="hi"/><feColorMatrix in="hi" type="matrix" values="0 0 0 0 .40  0 0 0 0 .36  0 0 0 0 .31  6.5 0 0 0 -4.35" result="spk"/><feTurbulence type="fractalNoise" baseFrequency=".011 .03" numOctaves="2" seed="12" result="lo"/><feColorMatrix in="lo" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -2.4" result="m"/><feComposite in="spk" in2="m" operator="in" result="w"/><feComposite in="w" in2="SourceAlpha" operator="in"/>`);
const hard = filt(ID.hard, `<feTurbulence type="fractalNoise" baseFrequency=".6" numOctaves="3" seed="11" result="hi"/><feColorMatrix in="hi" type="matrix" values="0 0 0 0 .34  0 0 0 0 .30  0 0 0 0 .26  6.5 0 0 0 -3.75" result="spk"/><feTurbulence type="fractalNoise" baseFrequency=".05 .06" numOctaves="2" seed="9" result="cl"/><feColorMatrix in="cl" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  8 0 0 0 -4.2" result="gate"/><feComposite in="spk" in2="gate" operator="in" result="g1"/><feFlood ${zRect} flood-color="#000" result="slot"/><feComposite in="g1" in2="slot" operator="in" result="z"/><feComposite in="z" in2="SourceAlpha" operator="in"/>`);
const flake = filt(ID.flake, `<feTurbulence type="fractalNoise" baseFrequency=".22" numOctaves="2" seed="23" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/><feFlood ${zRect} flood-color="#000" result="slot"/><feComposite in="d" in2="slot" operator="in" result="dz"/><feComposite in="SourceGraphic" in2="slot" operator="out" result="rest"/><feMerge><feMergeNode in="rest"/><feMergeNode in="dz"/></feMerge>`);
const typedWear = filt(ID.ribbon, `<feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  6 0 0 0 -3.95" result="k"/><feComposite in="SourceGraphic" in2="k" operator="out"/>`, 'x="0" y="0" width="100%" height="100%"');
const xerox = gradeDefs(ID.grade).split("\n").find((s) => s.includes(`id="${ID.grade}-xerox"`)); // only the duotone is used; the other two grades would be dead bytes

// the word is one path in <defs>, used three times (red plate, cream, wear)
const namePath = textPath("anton", NAME, { x: NX0, y: base, size, track: -8, prec: 1, attrs: `id="${ID.name}"` });
const use = (attrs) => `<use href="#${ID.name}" ${attrs}/>`;
// the red plate prints 3.3 / 2.3 px off at the F and 4.4 / 3.5 px off at the N: a plate that is a hair out of true, not one fixed offset
const redPlate = use(`fill="${INK.red}" transform="matrix(1.0025 .00273 0 1 3.19 2.18)"`);
const nameInk = `<g clip-path="url(#${ID.chip})">${use(`fill="${INK.paper}" filter="url(#${ID.flake})"`)}${use(`fill="${INK.black}" filter="url(#${ID.wear})"`)}${use(`fill="${INK.black}" filter="url(#${ID.hard})"`)}</g>`;

const defs = `${desk.defs}${note.defs}${xerox}${shadowDefs(ID.shadowA, { dy: 5, blur: 4, alpha: 0.6 })}${shadowDefs(ID.shadowB, { dy: 7, blur: 5, alpha: 0.5 })}${wear}${hard}${flake}${chip}${typedWear}${namePath}`;

// ── drawing order: A, the note over A's corner, then B over both ─────────────────────────────────────────────────────
const pinA = onFrame(A, A.w - 24, 22), pinB = onFrame(B, 18, 22);
const body = `${desk.body}
${frame(A, photo("collage.jpg"), `${ID.grade}-xerox`, mugRing + aside, ID.shadowA, "xMidYMax slice")}
${note.body}
${pin({ x: npx, y: npy, r: 6, ...STEEL })}
${frame(B, photo("pop-art.jpg"), "", "", ID.shadowB)}
${tape({ x: A.x + 26, y: A.y + 8, rot: -36, seed: "t1", w: 78 })}
${pin({ x: pinA[0], y: pinA[1], r: 8 })}${pin({ x: pinB[0], y: pinB[1], r: 7, ...STEEL })}
${string({ x1: pinA[0], y1: pinA[1], x2: pinB[0], y2: pinB[1], sag: 12, seed: "s1" })}
<g>${redPlate}${nameInk}</g>
${tp("typeBold", "PAYS ATTENTION", { x: tagX, y: 403, size: 26, track: 90, fill: INK.paperLo })}`;
writeSvg(OUT, svgDoc({ w: W, h: H, title: "FAIZAAN: full-stack developer. A Mentalist-style evidence wall: Patrick Jane photographs, one with his mug circled in red marker and exhibit A written beside it in blue ballpoint, a typed case note and red string.", defs, body }));
