// Extracts the handwriting face (Covered By Your Grace, SIL OFL 1.1) into scripts/lib/glyphs-hand.json under the key "hand".
// Same parser and output shape as extract-glyphs.mjs; kept in its own file so the five display faces stay under their size budget.
//
//   node scripts/extract-hand.mjs <dir containing CoveredByYourGrace.ttf> [out.json]
//
// Font files are untrusted input: only parsed as bytes, never executed.
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { extractFont } from "./extract-glyphs.mjs";

const CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:;!?'\"\u2018\u2019\u201c\u201d-\u2013\u2014/&()#@%+=*\u2026\u2192\u2190~$";
const dir = process.argv[2];
if (!dir) { console.error("usage: node scripts/extract-hand.mjs <fontDir> [out.json]"); process.exit(1); }
const out = process.argv[3] || join(dirname(fileURLToPath(import.meta.url)), "lib", "glyphs-hand.json");
const { font, report } = extractFont(readFileSync(join(dir, "CoveredByYourGrace.ttf")), CHARSET, "CoveredByYourGrace.ttf");
console.log(`"${font.name}" upm ${font.upm} cap ${font.capHeight} x ${font.xHeight}  glyphs ${Object.keys(font.glyphs).length}/${[...CHARSET].length}  kerning ${report.kernSource}: ${report.kept} pairs`);
if (report.missing.length) console.log("missing:", report.missing.join(" "));
const json = JSON.stringify({ hand: font });
writeFileSync(out, json);
console.log(`wrote ${out}  ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB`);
