// Specimen of scripts/lib/paper.mjs. node scripts/dev/paper-specimen.mjs <out.svg>
import { readFileSync } from "node:fs";
import { svgDoc, writeSvg } from "../lib/svg.mjs";
import { INK } from "../lib/tokens.mjs";
import { paperBg, sheet, tape, pin, string, halftoneDefs, fadeMaskDefs, gradeDefs, shadowDefs } from "../lib/paper.mjs";

const out = process.argv[2] || "paper-specimen.svg";
const img = (f) => "data:image/jpeg;base64," + readFileSync(new URL(`../../assets/jane/photos/${f}`, import.meta.url)).toString("base64");

const W = 860, H = 620;
const bg = paperBg({ id: "pb", w: W, h: 300, seed: "spec" });
const tornSheet = sheet({ id: "ts", x: 40, y: 330, w: 340, h: 250, rot: -1.6, tear: { top: true, bottom: true }, seed: "demo", content:
  `<text x="24" y="60" font-family="Courier New,monospace" font-size="20" fill="${INK.black}">torn top and bottom,</text><text x="24" y="88" font-family="Courier New,monospace" font-size="20" fill="${INK.black}">straight sides.</text><rect x="24" y="120" width="120" height="70" fill="url(#ht-ht)" mask="url(#ht-hm)"/>` });
const defs = `${bg.defs}${tornSheet.defs}${halftoneDefs("ht", { pitch: 5, r: 1.5 })}${fadeMaskDefs("ht", { x: 0, y: 0, w: 400, h: 400, dir: "right" })}${gradeDefs("g")}${shadowDefs("psh", { dy: 4, blur: 3, alpha: 0.5 })}`;

const photos = ["collage.jpg", "pop-art.jpg", "poster.jpg"].map((f, i) => {
  const mode = ["xerox", "warm", "xerox"][i];
  return `<g transform="translate(${420 + i * 150} 350) rotate(${[-2, 1.5, -1][i]})" filter="url(#psh)"><image href="${img(f)}" width="140" height="140" preserveAspectRatio="xMidYMid slice" filter="url(#g-${mode})"/></g>`;
}).join("");

const body = `<rect width="${W}" height="${H}" fill="${INK.coal}"/>
${bg.body}
<text x="40" y="60" font-family="Georgia,serif" font-size="34" fill="${INK.black}">paperBg: tooth, mottling, aged edge</text>
${tape({ x: 700, y: 60, rot: -8, seed: "a" })}${tape({ x: 770, y: 90, rot: 24, seed: "b", fill: "#e3d6a8" })}
${pin({ x: 110, y: 160 })}${pin({ x: 360, y: 220, color: INK.blue, edge: "#16295e" })}${string({ x1: 110, y1: 160, x2: 360, y2: 220, sag: 16 })}
${tornSheet.body}
${photos}
${tape({ x: 480, y: 355, rot: -4, seed: "c", w: 60 })}${tape({ x: 640, y: 350, rot: 6, seed: "d", w: 60 })}
<text x="420" y="540" font-family="Courier New,monospace" font-size="18" fill="${INK.paper}">xerox / warm / xerox</text>`;

writeSvg(out, svgDoc({ w: W, h: H, title: "paper specimen", defs, body }));
