// Lints SVGs for GitHub's <img> sandbox: well-formed XML, and none of <script>, <foreignObject>, on*= handlers,
// external hrefs / url() references, @import or <link>. data: URIs and #fragments are allowed.
// Usage: node scripts/lint-svg.mjs [files or folders...]   (default: assets/cups assets/neon assets/projects dist)
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const targets = process.argv.slice(2).length ? process.argv.slice(2) : ["assets/cups", "assets/neon", "assets/projects", "dist"];
const files = [];
const walk = (p) => { if (!existsSync(p)) return; if (statSync(p).isDirectory()) readdirSync(p).forEach((n) => walk(join(p, n))); else if (p.endsWith(".svg")) files.push(p); };
targets.forEach(walk);

const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<\/([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
function wellFormed(src) {
  const stack = []; let roots = 0, last = 0, m, junk = "";
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(src))) {
    junk += src.slice(last, m.index); last = TOKEN.lastIndex;
    if (m[1]) { if (stack.pop() !== m[1]) return `mismatched </${m[1]}>`; }
    else if (m[2]) { if (!stack.length && ++roots > 1) return "more than one root element"; if (!m[4]) stack.push(m[2]); }
  }
  junk += src.slice(last);
  if (stack.length) return `unclosed <${stack.pop()}>`;
  if (!roots) return "no root element";
  if (/<|&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(junk.replace(/\s+/g, " "))) return "stray < or unescaped & in text";
  const attrs = [...src.matchAll(/<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*\/?>/g)];
  for (const [, tag, a] of attrs) { const names = [...a.replace(/"[^"]*"|'[^']*'/g, '""').matchAll(/([\w:.-]+)\s*=/g)].map((x) => x[1]); const dup = names.find((n, i) => names.indexOf(n) !== i); if (dup) return `duplicate attribute ${dup} on <${tag}>`; }
  return null;
}

let bad = 0;
for (const file of files) {
  const src = readFileSync(file, "utf8"), problems = [];
  const xml = wellFormed(src); if (xml) problems.push("not well-formed: " + xml);
  if (/<script\b/i.test(src)) problems.push("<script>");
  if (/<foreignObject\b/i.test(src)) problems.push("<foreignObject>");
  if (/<(link|iframe|object|embed)\b/i.test(src)) problems.push("<link/iframe/object/embed>");
  if (/\son[a-z]+\s*=/i.test(src.replace(/data:[^"')]*/g, "data:"))) problems.push("on*= handler");
  for (const [, v] of src.matchAll(/\b(?:xlink:)?href\s*=\s*["']([^"']*)["']/g)) if (!v.startsWith("#") && !v.startsWith("data:")) problems.push(`external href: ${v.slice(0, 60)}`);
  for (const [, v] of src.replace(/data:[^"')]*/g, "data:").matchAll(/url\(\s*["']?([^)"']*)/g)) if (!v.startsWith("#") && !v.startsWith("data:")) problems.push(`external url(): ${v.slice(0, 60)}`);
  if (/@import|@font-face/i.test(src)) problems.push("@import / @font-face (external font)");
  if (problems.length) { bad++; console.log(`FAIL ${file}\n   - ${problems.join("\n   - ")}`); }
}
console.log(`${files.length} SVGs checked, ${bad ? bad + " with problems" : "all clean"}`);
process.exit(bad ? 1 : 0);
