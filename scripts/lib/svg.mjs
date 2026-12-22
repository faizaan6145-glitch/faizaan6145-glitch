// Tiny SVG document helpers shared by every builder. Output is GitHub-safe: no script, no foreignObject, no external refs.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { W } from "./tokens.mjs";

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
export const f1 = (n) => Number(n.toFixed(1));
export const f2 = (n) => Number(n.toFixed(2));

// `defs` is a string of <defs> children; give every id a prefix unique to the file (or use the lib helpers, which take an id prefix).
export function svgDoc({ w = W, h, title, desc = "", defs = "", body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${desc ? `<desc>${esc(desc)}</desc>` : ""}\n${defs ? `<defs>${defs}</defs>\n` : ""}${body}\n</svg>\n`;
}

export function writeSvg(file, doc) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, doc);
  console.log(file.padEnd(40), (Buffer.byteLength(doc) / 1024).toFixed(1).padStart(7), "KB");
  return doc;
}
