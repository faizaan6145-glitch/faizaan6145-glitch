// Dev tool: writes a specimen sheet of the ink-style cups (scripts/lib/cup.mjs).
//   top two panels: all five variants on paper and on the dark board, every cup with its own id (the "ten cups in one SVG
//   do not clash" test); bottom strip: five cups that share ONE cupDefs id, mixing scale, flip and seed.
//
//   node scripts/dev/cup-specimen.mjs <out.svg>
//   node scripts/dev/render.mjs <out.png> --w 860 --t 0,2 <out.svg>      (t=0 vs t=2 shows the steam moving)
import { tmpdir } from "node:os";
import { join } from "node:path";
import { svgDoc, writeSvg } from "../lib/svg.mjs";
import { INK, FONT, W } from "../lib/tokens.mjs";
import { makeRnd } from "../lib/rng.mjs";
import { cup, cupDefs, VARIANTS } from "../lib/cup.mjs";

const out = process.argv[2] || join(tmpdir(), "cup-specimen.svg");
const rnd = makeRnd(11);
const H = 270, H3 = 190;
const xs = { upright: 92, tilted: 232, spoon: 372, empty: 512, tipped: 742 };
const base = 214;

// a hand-ruled desk line: slightly uneven, never straight
const deskLine = (y, col) => {
  let d = `M26 ${y}`;
  for (let x = 26; x < 834; x += 96) d += `Q${x + 48} ${(y + (rnd() - 0.5) * 1.6).toFixed(1)} ${x + 96} ${(y + (rnd() - 0.5) * 1.4).toFixed(1)}`;
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="1.3" opacity=".55" stroke-linecap="round"/>`;
};
const label = (x, y, t, col) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT.mono}" font-size="12" letter-spacing="1.5" fill="${col}">${t}</text>`;

let defs = "", body = "";
const panels = [
  { key: "p", y: 0, bg: INK.paper, line: INK.mute, label: INK.mute, steam: INK.mute },
  { key: "d", y: H, bg: INK.coal, line: INK.grey, label: INK.grey, steam: INK.paper },
];
for (const p of panels) {
  body += `<rect x="0" y="${p.y}" width="${W}" height="${H}" fill="${p.bg}"/>` + deskLine(base + p.y, p.line);
  VARIANTS.forEach((v, i) => {
    const id = `${p.key}${i}`;
    defs += cupDefs(id);
    body += cup({ id, x: xs[v], y: base + p.y, variant: v, phase: i * 0.9, steamColor: p.steam });
    body += label(v === "tipped" ? 690 : xs[v], base + p.y + 30, v, p.label);
  });
}

// third strip: one id, one cupDefs(), five cups that differ by scale, flip and seed
const y3 = H * 2, b3 = 150;
body += `<rect x="0" y="${y3}" width="${W}" height="${H3}" fill="${INK.paper}"/>` + deskLine(b3 + y3, INK.mute);
defs += cupDefs("s");
const shared = [
  { x: 80, scale: 0.7, variant: "upright", note: "x.7" },
  { x: 205, scale: 0.9, variant: "upright", flip: true, seed: 7, note: "flip, seed 7" },
  { x: 350, scale: 1.1, variant: "tilted", phase: 1.5, note: "x1.1" },
  { x: 500, scale: 0.85, variant: "spoon", flip: true, phase: 2.5, note: "flip x.85" },
  { x: 735, scale: 0.75, variant: "tipped", flip: true, note: "tipped, flip x.75" },
];
for (const c of shared) {
  body += cup({ id: "s", y: b3 + y3, ...c });
  body += label(c.variant === "tipped" ? 690 : c.x, b3 + y3 + 28, c.note, INK.mute);
}
writeSvg(out, svgDoc({ w: W, h: H * 2 + H3, title: "Ink-style teacup specimen", desc: "Five cup variants on paper and on the dark board, plus cups sharing one defs id", defs, body }));
