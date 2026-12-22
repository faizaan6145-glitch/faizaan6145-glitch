// Dev tool: writes a specimen sheet of the outlined type (scripts/lib/type.mjs) so every font can be inspected by eye.
//   node scripts/dev/specimen.mjs <out.svg>        then:  node scripts/dev/render.mjs out.png --w 1400 out.svg
// Blue lines = baseline, cap height, x height. Red box = ink box from bbox(). Blue ticks = advance box from measure().
// "Ghost" copies in red are the same text with kerning OFF, so any kerning shows up as doubled edges.
import { svgDoc, writeSvg } from "../lib/svg.mjs";
import { INK } from "../lib/tokens.mjs";
import { FONTS, has, measure, metrics, textPath, textLines, wrap, bbox } from "../lib/type.mjs";

const file = process.argv[2];
if (!file) { console.error("usage: node scripts/dev/specimen.mjs <out.svg>"); process.exit(1); }

const W = 1400, M = 60, INKC = INK.black, PAPER = INK.paper, RED = INK.red, BLUE = INK.blue;
let y = 0;
const parts = [];
const add = (s) => parts.push(s);
const label = (t, yy = y) => add(textPath("typeBold", t.toUpperCase(), { x: M, y: yy, size: 15, track: 120, fill: RED }));
const note = (t, x, yy, size = 14) => add(textPath("type", t, { x, y: yy, size, fill: INKC, attrs: 'opacity=".75"' }));
const hline = (x0, x1, yy, stroke, extra = "") => add(`<path d="M${x0} ${yy}H${x1}" stroke="${stroke}" stroke-width=".8" fill="none"${extra}/>`);
const section = (title) => { y += 70; hline(M, W - M, y - 40, INKC, ' opacity=".35"'); label(title, y - 18); };

// text with metric guides and ink / advance boxes
function show(font, text, o, { guides = true, box = true } = {}) {
  const m = metrics(font, o.size), w = measure(font, text, o), x0 = o.anchor === "middle" ? o.x - w / 2 : o.anchor === "end" ? o.x - w : o.x;
  if (guides) {
    hline(x0 - 14, x0 + w + 14, o.y, BLUE);
    hline(x0 - 14, x0 + w + 14, o.y - m.cap, BLUE, ' stroke-dasharray="6 4"');
    hline(x0 - 14, x0 + w + 14, o.y - m.x, BLUE, ' stroke-dasharray="1.5 3.5"');
    add(`<path d="M${x0} ${o.y - 6}v12M${x0 + w} ${o.y - 6}v12" stroke="${BLUE}" stroke-width="1" fill="none"/>`);
  }
  if (box) { const b = bbox(font, text, o); add(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="none" stroke="${RED}" stroke-width=".8"/>`); }
  add(textPath(font, text, { fill: INKC, ...o }));
}

// ---- title -------------------------------------------------------------------------------------------------------------
y = 64;
add(textPath("typeBold", "TYPE SPECIMEN", { x: M, y, size: 28, track: 100, fill: INKC }));
note("outlined paths from scripts/lib/glyphs.json  |  Anton, Courier Prime, DM Serif Display (SIL OFL 1.1)", M, y + 26);
note("blue: baseline / cap height / x height   red box: bbox() ink box   blue ticks: advance box from measure()", M, y + 46);

y = 112;
// ---- FAIZAAN -----------------------------------------------------------------------------------------------------------
section("anton 200px");
const cap200 = metrics("anton", 200).cap;
y += cap200 + 20;
show("anton", "FAIZAAN", { x: M, y, size: 200 });
add(textPath("anton", "FAIZAAN", { x: 800, y, size: 150, fill: RED, track: 40 }));
note("150px, track 40 (+4% em between glyphs)", 804, y + 30);
y += 36;

// ---- headings ----------------------------------------------------------------------------------------------------------
section("anton headings 64px");
const heads = ["WHO AM I", "HOW I WORK", "WHAT I WORK WITH", "CASE FILES", "TELEMETRY", "FIND ME"];
y += 64;
heads.forEach((t, i) => { const col = i % 2, row = Math.floor(i / 2); show("anton", t, { x: M + col * 680, y: y + row * 104, size: 64 }, { box: false }); });
y += 2 * 104 + 20;

// ---- serif -------------------------------------------------------------------------------------------------------------
section("dm serif display italic + regular 104px");
y += 100;
show("serifItalic", "How I Work", { x: M, y, size: 104 });
show("serifItalic", "Case files", { x: 740, y, size: 104 });
y += 140;
show("serif", "How I Work", { x: M, y, size: 104 });
show("serif", "Case files", { x: 740, y, size: 104 });
y += 40;

// ---- typewriter --------------------------------------------------------------------------------------------------------
section("courier prime regular + bold");
const SYMS = "0123456789   .,:;!?'\"-\u2013\u2014/\\&()[]#@%+=*_\u00b7\u2022\u00a7\u00a9\u00b0\u00d7\u2026|<>~^$";
y += 40;
add(textPath("type", SYMS, { x: M, y, size: 30, fill: INKC }));
y += 46;
add(textPath("typeBold", SYMS, { x: M, y, size: 30, fill: INKC }));
y += 46;
add(textPath("type", "\u201cCurly doubles\u201d, \u2018curly singles\u2019, it\u2019s here: 1 2 3 \u2013 4 5 6 \u2014 end\u2026", { x: M, y, size: 30, fill: INKC }));
y += 56;
const para = "Patrick Jane never reads the file. He reads the room: the hand on the cup, the pause before the lie, the one tell nobody else noticed. Everything else is evidence.";
const lines = wrap("type", para, 590, { size: 24 });
add(textLines("type", lines, { x: M, y, size: 24, lineHeight: 1.4, fill: INKC }));
add(textLines("typeBold", wrap("typeBold", para, 590, { size: 24 }), { x: 740, y, size: 24, lineHeight: 1.4, fill: INKC }));
y += lines.length * 24 * 1.4 + 6;
note(`wrap() -> ${lines.length} lines at 590px, textLines() lineHeight 1.4`, M, y);

// ---- kerning -----------------------------------------------------------------------------------------------------------
section("kerning: ink = kern on, red ghost = kern off, number = shift in px");
const PAIRS = ["AV", "AT", "LT", "WA", "TO", "Yo", "To"];
for (const [font, size] of [["anton", 112], ["serif", 96], ["serifItalic", 96], ["type", 80]]) {
  y += size * 0.95 + 8;
  PAIRS.forEach((p, i) => {
    const x = M + i * 190, off = measure(font, p, { size, kern: false }), on = measure(font, p, { size });
    add(textPath(font, p, { x, y, size, fill: RED, kern: false, attrs: 'opacity=".55"' }));
    add(textPath(font, p, { x, y, size, fill: INKC }));
    note(`${p} ${(on - off).toFixed(1)}px`, x, y + 26, 13);
  });
  note(font, M + 7 * 190 + 10, y, 16);
  y += 20;
}

// ---- arrows, dot, tracking, anchors ------------------------------------------------------------------------------------
section("arrows, middle dot, bullet, tracking, anchors");
y += 70;
FONTS.forEach((font, i) => {
  const x = M + i * 262;
  let cx = x;
  for (const ch of ["\u2192", "\u2190", "\u2197", "\u00b7", "\u2022"]) {
    if (has(font, ch)) { add(textPath(font, ch, { x: cx, y, size: 64, fill: INKC })); cx += measure(font, ch, { size: 64 }) + 12; }
    else { add(textPath("typeBold", "n/a", { x: cx, y, size: 13, fill: RED })); cx += 36; }
  }
  note(font, x, y + 26, 14);
});
y += 110;
[-30, 0, 60, 160].forEach((tr, i) => { const x = M + i * 330; show("anton", "FIND ME", { x, y, size: 64, track: tr }, { box: false }); note(`track ${tr}`, x, y + 28); });
y += 130;
const ax = 700;
add(`<path d="M${ax} ${y - 96}V${y + 52}" stroke="${RED}" stroke-width="1" fill="none"/>`);
add(textPath("serifItalic", "anchor start", { x: ax, y: y - 50, size: 44, fill: INKC, anchor: "start" }));
add(textPath("serifItalic", "anchor middle", { x: ax, y, size: 44, fill: INKC, anchor: "middle" }));
add(textPath("serifItalic", "anchor end", { x: ax, y: y + 50, size: 44, fill: INKC, anchor: "end" }));
y += 70;

// ---- reversed ----------------------------------------------------------------------------------------------------------
section("reversed out of ink");
y += 34;
add(`<rect x="${M}" y="${y}" width="${W - 2 * M}" height="250" fill="${INKC}"/>`);
add(textPath("anton", "CASE FILES", { x: M + 40, y: y + 170, size: 150, fill: PAPER }));
add(textPath("serifItalic", "the one tell", { x: M + 760, y: y + 100, size: 72, fill: PAPER }));
add(textPath("typeBold", "FILE NO. 0417 \u00b7 OPEN", { x: M + 766, y: y + 150, size: 24, fill: RED, track: 80 }));
add(textPath("type", "keep out of reach of the consultant", { x: M + 766, y: y + 190, size: 22, fill: PAPER }));
y += 250;

// ---- full sets ---------------------------------------------------------------------------------------------------------
const ALL = "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 .,:;!?'\"\u2018\u2019\u201c\u201d-\u2013\u2014/\\&()[]#@%+=*_\u00b7\u2022\u2192\u2190\u2197\u00a7\u00a9\u00b0\u00d7\u2026|<>~^$";
for (const font of FONTS) {
  section(`full set: ${font}`);
  const size = font === "type" || font === "typeBold" ? 44 : 60, chars = [...ALL].filter((c) => c === " " || has(font, c)).join("");
  const rows = wrap(font, chars, W - 2 * M, { size });
  y += size + 4;
  add(textLines(font, rows, { x: M, y, size, lineHeight: 1.25, fill: INKC }));
  y += (rows.length - 1) * size * 1.25 + 8;
  const missing = [...ALL].filter((c) => c !== " " && !has(font, c));
  if (missing.length) note(`no glyph in this font: ${missing.map((c) => "U+" + c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")).join(" ")}`, M, y + 26, 14);
  y += 24;
}

const H = y + 60;
const body = `<rect width="${W}" height="${H}" fill="${PAPER}"/>\n<g>\n${parts.join("\n")}\n</g>`;
writeSvg(file, svgDoc({ w: W, h: H, title: "Type specimen", desc: "Outlined type specimen: Anton, Courier Prime, DM Serif Display", body }));
