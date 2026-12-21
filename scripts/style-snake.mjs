// Puts the contribution snake on a dark panel so it matches the case-file theme. Reads dist/snake-raw.svg, writes dist/snake.svg.
import { readFileSync, writeFileSync, rmSync } from "node:fs";
const raw = readFileSync("dist/snake-raw.svg", "utf8");
const open = raw.match(/<svg[^>]*>/)[0];
const vb = (open.match(/viewBox="([^"]+)"/) || [])[1]?.split(/[\s,]+/).map(Number) || [0, 0, 880, 192];
const [x, y, w, h] = vb;
const panel = `<rect x="${x - 2000}" y="${y - 2000}" width="${w + 4000}" height="${h + 4000}" fill="#0c0c0c"/><rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" fill="none" stroke="#e4191d" stroke-width="2"/>`;
writeFileSync("dist/snake.svg", raw.replace(open, open + panel));
rmSync("dist/snake-raw.svg");
console.log("dist/snake.svg", vb.join(" "));
