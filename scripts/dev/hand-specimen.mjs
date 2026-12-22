// Dev tool: writes a specimen sheet of every hand-drawn mark (scripts/lib/hand.mjs) so they can be judged by eye.
//   node scripts/dev/hand-specimen.mjs <out.svg>
// Layout: every mark gets a row. Left three cells are on paper in ink / red / blue (each a different seed, so the row also shows
// seed variety); the right cell is on the dark board in cream. Below: the marks in use at headline and body size, then a seeds strip.
import { writeSvg, svgDoc, esc } from "../lib/svg.mjs";
import { INK, FONT } from "../lib/tokens.mjs";
import * as H from "../lib/hand.mjs";

const out = process.argv[2];
if (!out) { console.error("usage: node scripts/dev/hand-specimen.mjs <out.svg>"); process.exit(1); }

const W = 860, CW = 215, PAPER = INK.paper, BOARD = INK.coal;
const lab = (x, y, t, fill) => `<text x="${x}" y="${y}" font-family="${FONT.mono}" font-size="10" fill="${fill}" letter-spacing=".4">${esc(t)}</text>`;
const word = (x, y, t, size, len, fill, extra = "") => `<text x="${x}" y="${y}" font-family="${FONT.serif}" font-size="${size}" font-weight="700" fill="${fill}" textLength="${len}" lengthAdjust="spacingAndGlyphs" ${extra}>${esc(t)}</text>`;

// [label, row height, draw(cell, style) -> svg, extras: { text: (cell, dark) -> stand-in text drawn first }]
const rows = [
  ["brush", 92, (c, k) => H.brush([[c.x + 16, c.y + 62], [c.x + 55, c.y + 30], [c.x + 95, c.y + 68], [c.x + 140, c.y + 28], [c.x + 198, c.y + 52]], { ...k, w: 5 })],
  ["scrawlCircle  w5", 112, (c, k) => H.scrawlCircle(c.x + 108, c.y + 62, 84, 32, { ...k, w: 5 })],
  ["scrawlCircle  round, w4", 112, (c, k) => H.scrawlCircle(c.x + 108, c.y + 62, 38, 38, { ...k, w: 4 })],
  ["scrawlUnderline  w4", 66, (c, k) => H.scrawlUnderline(c.x + 14, c.x + 202, c.y + 40, { ...k, w: 4 })],
  ["scrawlUnderline  double", 76, (c, k) => H.scrawlUnderline(c.x + 14, c.x + 202, c.y + 34, { ...k, w: 4, double: true })],
  ["scrawlUnderline  wave 3", 70, (c, k) => H.scrawlUnderline(c.x + 14, c.x + 202, c.y + 40, { ...k, w: 3.4, wave: 3 })],
  ["scrawlArrow  curved", 92, (c, k) => H.scrawlArrow(c.x + 22, c.y + 72, c.x + 192, c.y + 26, { ...k, w: 4 })],
  ["scrawlArrow  short, curve -.2", 96, (c, k) => H.scrawlArrow(c.x + 150, c.y + 24, c.x + 56, c.y + 64, { ...k, w: 4, curve: -0.2 })],
  ["scrawlCheck + scrawlCross", 92, (c, k) => H.scrawlCheck(c.x + 58, c.y + 48, 46, k) + H.scrawlCross(c.x + 156, c.y + 48, 40, k)],
  ["scrawlBox", 100, (c, k) => H.scrawlBox(c.x + 18, c.y + 18, 180, 62, { ...k, w: 3.5 })],
  ["strike", 70, (c, k) => H.strike(c.x + 14, c.x + 202, c.y + 36, { ...k, w: 4 }), (c, d) => word(c.x + 28, c.y + 46, "denied", 30, 160, d ? INK.paper : INK.black, 'opacity=".9"')],
  ["hatch  density 1", 92, (c, k) => H.hatch(c.x + 24, c.y + 14, 168, 64, { ...k })],
  ["hatch  zigzag  density 1.4", 92, (c, k) => H.hatch(c.x + 24, c.y + 14, 168, 64, { ...k, zigzag: true, density: 1.4, w: 1.3 })],
  // highlight: drawn BEFORE its text (text stays crisp); columns show the default red, kraft tan and blue; on the board a stronger red
  ["highlight  (default red, kraft, blue)", 72, (c, k) => H.highlight(c.x + 20, c.y + 18, 176, 30, k), (c, d) => word(c.x + 28, c.y + 42, "evidence", 28, 158, d ? INK.paper : INK.black), { fills: [undefined, INK.kraft, INK.blue, INK.red], over: true, opacity: [undefined, 0.6, 0.35, 0.62] }],
  ["highlight  layers 2", 72, (c, k) => H.highlight(c.x + 20, c.y + 18, 176, 30, { ...k, layers: 2 }), (c, d) => word(c.x + 28, c.y + 42, "evidence", 28, 158, d ? INK.paper : INK.black), { fills: [undefined, INK.kraft, INK.blue, INK.red], over: true, opacity: [undefined, 0.5, 0.3, 0.5] }],
  ["bracketL + bracketR", 100, (c, k) => H.bracketL(c.x + 50, c.y + 16, 64, k) + H.bracketR(c.x + 166, c.y + 16, 64, k), (c, d) => word(c.x + 64, c.y + 58, "alibi", 28, 90, d ? INK.paper : INK.black)],
  ["squiggle", 62, (c, k) => H.squiggle(c.x + 14, c.x + 202, c.y + 34, k)],
  ["scrawlLine + dot", 80, (c, k) => H.scrawlLine(c.x + 16, c.y + 56, c.x + 120, c.y + 24, { ...k, w: 3.5 }) + [0, 1, 2].map((i) => H.dot(c.x + 150 + i * 20, c.y + 44 + (i % 2) * 6, 5 - i * 0.6, { ...k, seed: `${k.seed}${i}` })).join("")],
];

const parts = [], sizes = [];
let y = 0;
const sheet = (h, fillL, fillR) => { parts.push(`<rect x="0" y="${y}" width="${CW * 3}" height="${h}" fill="${PAPER}"/><rect x="${CW * 3}" y="${y}" width="${CW}" height="${h}" fill="${BOARD}"/>`); };

parts.push(`<rect width="${W}" height="30" fill="${INK.black}"/><text x="14" y="20" font-family="${FONT.mono}" font-size="12" fill="${INK.paper}" letter-spacing="1.2">HAND.MJS  /  MARKS ON PAPER (ink, red, blue)   +   ON THE BOARD (cream)</text>`);
y = 30;
const inks = [[INK.black, "s1"], [INK.red, "s2"], [INK.blue, "s3"]];
for (const [label, h, draw, text, x = {}] of rows) {
  sheet(h);
  parts.push(lab(8, y + 13, label, INK.mute), `<rect x="0" y="${y + h - 0.5}" width="${W}" height="1" fill="${INK.black}" opacity=".08"/>`);
  const cell = (i, dark, seed, fill) => {
    const c = { x: CW * i, y, w: CW, h }, k = { seed };
    const f = x.fills?.[i] ?? fill; if (f) k.fill = f;
    if (x.opacity?.[i] != null) k.opacity = x.opacity[i];
    const s = draw(c, k);
    if (text && !x.over) parts.push(text(c, dark));
    parts.push(s);
    if (text && x.over) parts.push(text(c, dark));
    return s;
  };
  inks.forEach(([fill, seed], i) => { const s = cell(i, false, seed, x.fills ? undefined : fill); if (i === 0) sizes.push([label, Buffer.byteLength(s)]); });
  cell(3, true, "s4", x.fills ? undefined : INK.paper);
  y += h;
}

// ---- in use: headline and body ----
const UH = 520;
parts.push(`<rect y="${y}" width="${W}" height="30" fill="${INK.black}"/><text x="14" y="${y + 20}" font-family="${FONT.mono}" font-size="12" fill="${INK.paper}" letter-spacing="1.2">IN USE  /  headline w=${H.PEN.headline}  body w=${H.PEN.body}  fine w=${H.PEN.fine}</text>`);
y += 30;
parts.push(`<rect y="${y}" width="${W}" height="${UH}" fill="${PAPER}"/>`);
const u = y, K = INK.black;
parts.push(word(48, u + 112, "Patrick", 88, 300, K), word(384, u + 112, "Jane", 88, 196, K));
parts.push(H.scrawlCircle(482, u + 84, 124, 62, { w: H.PEN.headline, fill: INK.red, seed: "jane" }));
parts.push(H.scrawlUnderline(44, 348, u + 140, { w: H.PEN.headline - 1, double: true, seed: "pat" }));
parts.push(`<text x="620" y="${u + 60}" font-family="${FONT.mono}" font-size="24" fill="${INK.blue}" transform="rotate(-4 620 ${u + 60})">the one who</text><text x="636" y="${u + 88}" font-family="${FONT.mono}" font-size="24" fill="${INK.blue}" transform="rotate(-4 636 ${u + 88})">always knew</text>`);
parts.push(H.scrawlArrow(612, u + 98, 584, u + 128, { w: H.PEN.body, fill: INK.blue, curve: 0.25, seed: "n" }));

parts.push(word(48, u + 232, "was", 64, 130, K), word(204, u + 232, "never", 64, 214, K), word(444, u + 232, "fooled.", 64, 250, K));
parts.push(H.strike(196, 428, u + 210, { w: H.PEN.headline - 1, fill: INK.red, seed: "nv" }));
parts.push(H.scrawlBox(36, u + 168, 678, 84, { w: H.PEN.body, fill: INK.blue, seed: "bx" }));

const body = (x, yy, t, len, fill = K) => `<text x="${x}" y="${yy}" font-family="${FONT.serif}" font-size="24" fill="${fill}" textLength="${len}" lengthAdjust="spacingAndGlyphs">${esc(t)}</text>`;
const by = u + 312;
parts.push(H.highlight(342, by - 24, 134, 31, { seed: "h1" }), body(110, by, "Suspect left by the back door at 9:40.", 560), H.scrawlUnderline(588, 668, by + 9, { w: H.PEN.body, fill: INK.blue, seed: "u9" }));   // highlight first, text on top
parts.push(H.scrawlCheck(70, by - 8, 34, { w: H.PEN.body, fill: INK.blue, seed: "c1" }));
parts.push(body(110, by + 44, "Alibi confirmed by two witnesses.", 500), H.squiggle(308, 500, by + 54, { w: 3, fill: INK.red, seed: "sq1" }), H.bracketL(94, by + 22, 30, { w: H.PEN.body, seed: "bl" }), H.bracketR(626, by + 22, 30, { w: H.PEN.body, seed: "br" }));
parts.push(H.scrawlCheck(70, by + 36, 34, { w: H.PEN.body, fill: INK.blue, seed: "c2" }));
parts.push(body(110, by + 88, "Motive: unknown.", 240), H.scrawlCross(70, by + 80, 32, { w: H.PEN.body, fill: INK.red, seed: "x1" }), H.strike(108, 350, by + 80, { w: 2.6, fill: INK.black, seed: "k2" }));

parts.push(H.hatch(720, u + 290, 96, 150, { w: H.PEN.fine, density: 1.1, angle: -50, seed: "ht" }), H.scrawlBox(716, u + 286, 104, 158, { w: H.PEN.body, seed: "bx2" }));
parts.push(`<text x="48" y="${u + 480}" font-family="${FONT.mono}" font-size="13" fill="${INK.mute}">${esc("88-64px text: circle w7, underline/strike w6.  24px text: w3.4.  hatch lines: w1.8")}</text>`);
y += UH;

// ---- width check: same words, three pen widths, at headline and at body size ----
parts.push("<rect y=\"" + y + "\" width=\"" + W + "\" height=\"30\" fill=\"" + INK.black + "\"/><text x=\"14\" y=\"" + (y + 20) + "\" font-family=\"" + FONT.mono + "\" font-size=\"12\" fill=\"" + INK.paper + "\" letter-spacing=\"1.2\">WIDTH CHECK  /  headline text 84px: w 5, 7, 9      body text 24px: w 2.4, 3.4, 4.6</text>");
y += 30;
parts.push("<rect y=\"" + y + "\" width=\"" + W + "\" height=\"330\" fill=\"" + PAPER + "\"/>");
[5, 7, 9].forEach((w, i) => {
  const x0 = 30 + i * 280, by = y + 112;
  parts.push(word(x0 + 20, by, "Jane", 84, 190, INK.black), H.scrawlCircle(x0 + 115, by - 28, 112, 58, { w, fill: INK.red, seed: "wc" + i }), H.scrawlUnderline(x0 + 10, x0 + 225, by + 38, { w: w - 1, seed: "wu" + i, double: true }), lab(x0 + 20, by + 76, "w " + w + (w === 7 ? "  (PEN.headline)" : ""), INK.mute));
});
[2.4, 3.4, 4.6].forEach((w, i) => {
  const x0 = 30 + i * 280, by = y + 232;
  parts.push("<text x=\"" + (x0 + 24) + "\" y=\"" + by + "\" font-family=\"" + FONT.serif + "\" font-size=\"24\" fill=\"" + INK.black + "\" textLength=\"150\" lengthAdjust=\"spacingAndGlyphs\">alibi at 9:40</text>");
  parts.push(H.scrawlCircle(x0 + 99, by - 8, 98, 25, { w, fill: INK.blue, seed: "bc" + i }), H.scrawlUnderline(x0 + 20, x0 + 182, by + 14, { w, seed: "bu" + i }), H.scrawlCheck(x0 + 238, by - 4, 26, { w, fill: INK.blue, seed: "bk" + i }), lab(x0 + 20, by + 52, "w " + w + (w === 3.4 ? "  (PEN.body)" : ""), INK.mute));
});
y += 330;

// ---- seeds ----
parts.push(`<rect y="${y}" width="${W}" height="30" fill="${INK.black}"/><text x="14" y="${y + 20}" font-family="${FONT.mono}" font-size="12" fill="${INK.paper}" letter-spacing="1.2">SEEDS  /  identical arguments, seed 1 to 6</text>`);
y += 30;
const strips = [
  ["scrawlCircle  wide", 100, (cx, cy, k) => H.scrawlCircle(cx, cy, 60, 27, { ...k, w: 4.5 })],
  ["scrawlCircle  round", 98, (cx, cy, k) => H.scrawlCircle(cx, cy, 34, 34, { ...k, w: 4 })],
  ["scrawlCircle  big, headline w7", 150, (cx, cy, k) => H.scrawlCircle(cx, cy - 6, 52, 38, { ...k, w: 7 })],
  ["scrawlUnderline double", 62, (cx, cy, k) => H.scrawlUnderline(cx - 58, cx + 58, cy, { ...k, double: true, w: 4 })],
  ["scrawlArrow", 86, (cx, cy, k) => H.scrawlArrow(cx - 54, cy + 22, cx + 54, cy - 22, { ...k, w: 4 })],
  ["scrawlCheck / scrawlCross", 78, (cx, cy, k, i) => (i % 2 ? H.scrawlCross(cx, cy, 40, k) : H.scrawlCheck(cx, cy, 44, k))],
  ["scrawlBox", 90, (cx, cy, k) => H.scrawlBox(cx - 56, cy - 26, 112, 52, { ...k, w: 3.5 })],
  ["highlight", 60, (cx, cy, k, i) => H.highlight(cx - 58, cy - 14, 116, 28, { seed: k.seed, ...(i % 3 === 1 ? { fill: INK.kraft, opacity: 0.6 } : i % 3 === 2 ? { fill: INK.blue, opacity: 0.35 } : {}) })],
  ["squiggle  /  strike", 66, (cx, cy, k, i) => (i % 2 ? H.strike(cx - 58, cx + 58, cy, { ...k, w: 4 }) : H.squiggle(cx - 58, cx + 58, cy, k))],
  ["bracketL + bracketR", 92, (cx, cy, k) => H.bracketL(cx - 40, cy - 34, 62, k) + H.bracketR(cx + 40, cy - 34, 62, k)],
];
for (const [label, h, draw] of strips) {
  parts.push(`<rect y="${y}" width="${W}" height="${h}" fill="${PAPER}"/>`, lab(8, y + 12, label, INK.mute));
  for (let i = 0; i < 6; i++) {
    const cx = 70 + i * 144, fill = [INK.black, INK.black, INK.red, INK.blue, INK.black, INK.black][i];
    parts.push(draw(cx, y + h / 2 + 6, { fill, seed: i + 1 }, i), lab(cx - 6, y + h - 5, `seed ${i + 1}`, INK.grey));
  }
  y += h;
}

// ---- optional ink filter: left plain, right with inkFilter (edges roughened like ink in paper tooth) ----
parts.push(`<rect y="${y}" width="${W}" height="30" fill="${INK.black}"/><text x="14" y="${y + 20}" font-family="${FONT.mono}" font-size="12" fill="${INK.paper}" letter-spacing="1.2">INKFILTER  /  left: plain   right: attrs='filter="url(#ink)"' (scale 1.1)</text>`);
y += 30;
parts.push(`<rect y="${y}" width="${W}" height="230" fill="${PAPER}"/><rect x="${W / 2}" y="${y}" width="1" height="230" fill="${INK.black}" opacity=".15"/>`);
for (const [ox, at] of [[0, ""], [W / 2, 'filter="url(#ink)"']]) {
  parts.push(H.scrawlCircle(ox + 150, y + 82, 112, 46, { w: 7, seed: "ink1", fill: INK.red, attrs: at }), H.scrawlUnderline(ox + 30, ox + 400, y + 190, { w: 6, seed: "ink2", attrs: at, double: true }),
    H.hatch(ox + 300, y + 25, 80, 60, { w: H.PEN.fine, seed: "ink3", attrs: at }), H.scrawlCheck(ox + 340, y + 138, 40, { w: H.PEN.body, fill: INK.blue, seed: "ink4", attrs: at }));
}
y += 230;

const doc = svgDoc({ w: W, h: y, title: "hand.mjs specimen", desc: "Every hand-drawn mark on paper and on the dark board", defs: H.inkFilter("ink", { scale: 1.1, freq: 0.7, box: [0, 0, W, y] }), body: parts.join("\n") });
writeSvg(out, doc);
console.log("\nink column, bytes per mark (whole element):");
for (const [l, b] of sizes) console.log("  " + l.padEnd(34), String(b).padStart(5));
