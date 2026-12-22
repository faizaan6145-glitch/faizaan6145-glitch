// Lints SVGs for GitHub's <img> sandbox: well-formed XML, and none of <script>, <foreignObject>, on*= handlers,
// external hrefs / url() references, @import or <link>. data: URIs and #fragments are allowed.
// Also checks that every #fragment reference (url(#x), href="#x", begin="x.end") points at an id in the same file, that ids are unique,
// that the root has a viewBox matching width/height, and that every <animate*> has dur and repeatCount or fill.
// Also prints each file's size and warns (does not fail) when it is over its budget: headings and buttons 15 KB,
// live files in dist/ 100 KB, everything else 160 KB. Pass --strict to make a size warning fail the run.
// Usage: node scripts/lint-svg.mjs [--strict] [files or folders...]   (default: assets/case dist)
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2), strict = args.includes("--strict"), given = args.filter((a) => a !== "--strict");
const targets = given.length ? given : ["assets/case", "dist"];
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

const budgetKb = (file) => (/(^|[\\/])(h-|btn-)[^\\/]*$/.test(file) ? 15 : /(^|[\\/])dist[\\/]/.test(file) ? 100 : 160);
let bad = 0, heavy = 0, total = 0;
for (const file of files) {
  const src = readFileSync(file, "utf8"), problems = [];
  const kb = Buffer.byteLength(src) / 1024; total += kb;
  if (kb > budgetKb(file)) { heavy++; console.log(`SIZE ${file} is ${kb.toFixed(1)} KB, budget ${budgetKb(file)} KB`); }
  const xml = wellFormed(src); if (xml) problems.push("not well-formed: " + xml);
  if (/<script\b/i.test(src)) problems.push("<script>");
  if (/<foreignObject\b/i.test(src)) problems.push("<foreignObject>");
  if (/<(link|iframe|object|embed)\b/i.test(src)) problems.push("<link/iframe/object/embed>");
  if (/\son[a-z]+\s*=/i.test(src.replace(/data:[^"')]*/g, "data:"))) problems.push("on*= handler");
  for (const [, v] of src.matchAll(/\b(?:xlink:)?href\s*=\s*["']([^"']*)["']/g)) if (!v.startsWith("#") && !v.startsWith("data:")) problems.push(`external href: ${v.slice(0, 60)}`);
  for (const [, v] of src.replace(/data:[^"')]*/g, "data:").matchAll(/url\(\s*["']?([^)"']*)/g)) if (!v.startsWith("#") && !v.startsWith("data:")) problems.push(`external url(): ${v.slice(0, 60)}`);
  const ids = [...src.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]), idSet = new Set(ids);
  const dupId = ids.find((v, i) => ids.indexOf(v) !== i); if (dupId) problems.push(`duplicate id "${dupId}"`);
  const flat = src.replace(/data:[^"')]*/g, "data:");
  const refs = new Set([...flat.matchAll(/url\(\s*["']?#([^)"'\s]+)/g)].map((m) => m[1]));
  for (const m of flat.matchAll(/\b(?:xlink:)?href\s*=\s*"#([^"]+)"/g)) refs.add(m[1]);
  for (const m of flat.matchAll(/\b(?:begin|end)\s*=\s*"([^"]+)"/g)) for (const t of m[1].split(";")) { const id = t.trim().match(/^([A-Za-z_][\w.-]*?)\.(?:begin|end|repeat)/); if (id) refs.add(id[1]); }
  for (const r of refs) if (!idSet.has(r)) problems.push(`unresolved reference #${r}`);
  const root = src.match(/<svg\b[^>]*>/); 
  if (root) { const vb = root[0].match(/viewBox="([\d.\s-]+)"/), w = root[0].match(/\swidth="([\d.]+)"/), h = root[0].match(/\sheight="([\d.]+)"/);
    if (!vb) problems.push("root has no viewBox"); else { const [, , vw, vh] = vb[1].trim().split(/\s+/).map(Number); if ((w && +w[1] !== vw) || (h && +h[1] !== vh)) problems.push("root width/height differ from viewBox"); } }
  for (const m of src.matchAll(/<(animate|animateTransform|animateMotion|set)\b[^>]*>/g)) if (!/\sdur="/.test(m[0]) || (m[1] !== "set" && !/\s(repeatCount|fill)="/.test(m[0]))) { problems.push(`<${m[1]}> without dur or repeatCount/fill`); break; }
  if (/@import|@font-face/i.test(src)) problems.push("@import / @font-face (external font)");
  if (problems.length) { bad++; console.log(`FAIL ${file}\n   - ${problems.join("\n   - ")}`); }
}
console.log(`${files.length} SVGs checked (${total.toFixed(0)} KB), ${bad ? bad + " with problems" : "all clean"}${heavy ? `, ${heavy} over budget` : ""}`);
process.exit(bad || (strict && heavy) ? 1 : 0);
