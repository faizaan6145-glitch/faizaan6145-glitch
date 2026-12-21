// Splashes a static coffee stain (cup, streams, pool, ring, droplets) onto the contribution snake graphics.
// The snake is third-party output (Platane/snk), so this script must never fail the job: if the SVG
// doesn't look the way we expect, it logs why and leaves the file exactly as it found it.
// Run after the snake step: node scripts/stain-snake.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { snakeSplash } from "./coffee-art.mjs";

const FILES = ["dist/snake.svg", "dist/snake-dark.svg", "dist/github-snake.svg", "dist/github-snake-dark.svg"];
const MARK = 'data-stain="coffee"';
const day = new Date().toISOString().slice(0, 10); // the splash is seeded by the date, so it shifts daily
let stained = 0;

for (const file of FILES) {
  try {
    if (!existsSync(file)) continue;
    const svg = readFileSync(file, "utf8");
    if (svg.includes(MARK)) { console.log(`stain-snake: ${file} is already stained, skipping`); continue; }
    const end = svg.lastIndexOf("</svg>");
    if (end === -1) { console.log(`stain-snake: marker </svg> not found in ${file}, left untouched`); continue; }
    const open = svg.match(/<svg[^>]*>/);
    const vb = open && (open[0].match(/viewBox="([^"]+)"/) || [])[1]?.split(/[\s,]+/).map(Number);
    const [x, y, w, h] = vb && vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0 ? vb : [0, 0, 880, 192];
    const splash = `<g ${MARK} pointer-events="none">${snakeSplash({ x, y, w, h, seedStr: day })}</g>\n`;
    writeFileSync(file, svg.slice(0, end) + splash + svg.slice(end));
    stained++;
    console.log(`stain-snake: stained ${file} (viewBox ${x} ${y} ${w} ${h})`);
  } catch (err) {
    console.log(`stain-snake: skipped ${file}: ${err.message}`);
  }
}
if (!stained) console.log("stain-snake: nothing stained");
