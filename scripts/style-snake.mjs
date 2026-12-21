// Puts the contribution snake on a dark panel with a red→blue glow border. Reads dist/snake-raw.svg, writes dist/snake.svg.
import { readFileSync, writeFileSync, rmSync } from "node:fs";
const raw = readFileSync("dist/snake-raw.svg", "utf8");
const open = raw.match(/<svg[^>]*>/)[0];
const vb = (open.match(/viewBox="([^"]+)"/) || [])[1]?.split(/[\s,]+/).map(Number) || [0, 0, 880, 192];
const [x, y, w, h] = vb;
const defs = `<defs><linearGradient id="snkb" gradientUnits="userSpaceOnUse" x1="${x}" y1="${y}" x2="${x + w}" y2="${y}"><stop offset="0" stop-color="#ff2640"/><stop offset=".5" stop-color="#2f7bff"/><stop offset="1" stop-color="#5fbaff"/></linearGradient><filter id="snkg" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="6"/></filter></defs>`;
const panel = `${defs}<rect x="${x - 2000}" y="${y - 2000}" width="${w + 4000}" height="${h + 4000}" fill="#070a14"/><rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="6" fill="none" stroke="url(#snkb)" stroke-width="6" opacity=".4" filter="url(#snkg)"/><rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" rx="6" fill="none" stroke="url(#snkb)" stroke-width="2.5"/>`;
writeFileSync("dist/snake.svg", raw.replace(open, open + panel));
rmSync("dist/snake-raw.svg");
console.log("dist/snake.svg", vb.join(" "));
