// Builds the animated coffee-cup art into assets/cups/: cup-1/2/3, cup-spilled, cup-trail and traits.
// Pure SVG + SMIL (no scripts, no external fonts or links) so it renders inside GitHub's <img> sandbox.
// Liquid colour comes from scripts/liquid.mjs (C.coffee): that is the single line to change for tea.
// Run: node scripts/build-cups.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { L } from "./liquid.mjs";
import { f, makeRnd, blob, pool, ring, splatter, stream, saucer, cup } from "./coffee-art.mjs";

const OUT = "assets/cups";
mkdirSync(OUT, { recursive: true });

const N = { bg: "#05060c", panel: "#0a0d18", line: "#1a2036", blue: "#2f7bff", blue2: "#5fbaff", red: "#ff2640", red2: "#ff6b7d", white: "#f4f7ff", dim: "#8a93ad", mute: "#566080" };
const DISPLAY = "'Arial Black','Helvetica Neue',Impact,Arial,sans-serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const mono = (x, y, t, { size = 10, fill = N.dim, weight = 600, anchor = "start", ls = 2 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" letter-spacing="${ls}" fill="${fill}">${esc(t)}</text>`;

const defs = (w) => `<defs>
<linearGradient id="rb" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${w}" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${N.red}"/><stop offset=".5" stop-color="${N.blue}"/><stop offset="1" stop-color="${N.blue2}"/><animate attributeName="x1" values="0;${w}" dur="9s" repeatCount="indefinite"/><animate attributeName="x2" values="${w};${w * 2}" dur="9s" repeatCount="indefinite"/></linearGradient>
<linearGradient id="fadeL" x1="0" x2="1"><stop offset="0" stop-color="${N.red}" stop-opacity="0"/><stop offset="1" stop-color="${N.red}"/></linearGradient>
<linearGradient id="fadeR" x1="0" x2="1"><stop offset="0" stop-color="${N.blue}"/><stop offset="1" stop-color="${N.blue}" stop-opacity="0"/></linearGradient>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter><filter id="glow2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>`;
const svg = (name, w, h, label, body) =>
  writeFileSync(`${OUT}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>\n${defs(w)}\n${body}\n</svg>\n`);

const glowFloor = (cx, cy, rx, c = N.blue) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="5" fill="${c}" opacity=".28" filter="url(#glow2)"/>`;

// ── cup-1: upright, steaming ────────────────────────────────────
svg("cup-1", 120, 146, "A white teacup with a red band on a saucer, steaming", `${glowFloor(60, 138, 40)}
<g transform="translate(60 128)">${saucer()}${cup("a", { phase: 0 })}</g>`);

// ── cup-2: tilted, a drop running off the lip ───────────────────
{
  const rnd = makeRnd(202);
  svg("cup-2", 120, 146, "A tilted teacup with a drop of coffee running off the lip", `${glowFloor(60, 138, 40, N.red)}
<g transform="translate(60 128)">${saucer()}
<path d="${blob(-39, 5, 11, 2.6, rnd, { n: 7, jit: 0.12 })}" fill="${L.deep}"/><path d="${blob(-39, 4.6, 9.5, 2, rnd, { n: 7, jit: 0.12 })}" fill="${L.base}"/>
${cup("b", { phase: 1.4, tilt: -11 })}
<circle cx="-42" cy="-36" r="2.3" fill="${L.base}" stroke="${L.deep}" stroke-width=".7" opacity="0"><animate attributeName="cy" values="-36;3;3" keyTimes="0;.35;1" dur="2.6s" repeatCount="indefinite"/><animate attributeName="opacity" values=".95;.95;0" keyTimes="0;.33;.4" dur="2.6s" repeatCount="indefinite"/></circle>
<ellipse cx="-42" cy="3.6" rx="2" ry=".8" fill="none" stroke="${L.light}" stroke-width=".8" opacity="0"><animate attributeName="rx" values="1;9" dur="2.6s" begin=".9s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="2.6s" begin=".9s" repeatCount="indefinite"/></ellipse></g>`);
}

// ── cup-3: stirring spoon ───────────────────────────────────────
svg("cup-3", 120, 146, "A teacup with a spoon stirring the coffee", `${glowFloor(60, 138, 40)}
<g transform="translate(60 128)">${saucer()}${cup("c", { phase: 2.2, spoon: true })}</g>`);

// ── cup-spilled: knocked-over cup, flowing pour, pool, ring ─────
{
  const rnd = makeRnd(404), W = 240, H = 98, deskY = 78;
  svg("cup-spilled", W, H, "A spilled cup of coffee: the cup lies on its side, coffee pooling across the desk", `<rect x="0" y="${deskY}" width="${W / 2}" height="1.8" fill="url(#fadeL)"/><rect x="${W / 2}" y="${deskY}" width="${W / 2}" height="1.8" fill="url(#fadeR)"/>
${ring(22, deskY + 4, 15, rnd, { op: 0.5, sy: 0.3 })}${ring(214, deskY + 5, 12, rnd, { op: 0.4, sy: 0.3, rot: 12 })}
<g transform="translate(88 ${deskY - 3}) scale(.62)">${saucer()}</g>
${pool(158, deskY + 6, 46, 9.5, rnd, { n: 13, jit: 0.24 })}
${stream(112, 62, 126, deskY - 1, [10, 3], 3)}
<g transform="translate(112 59) scale(-.62 .62) rotate(-103) translate(0 46)">${cup("sp", { steam: false, level: "empty" })}</g>
${splatter(138, deskY - 8, 24, 10, rnd, { maxR: 2, bias: 1 })}`);
}

// ── cup-trail: cups sliding along the desk, leaving ring stains ─
{
  const W = 860, H = 132, surfTop = 92, surfBot = 122, rnd = makeRnd(7);
  // each cup: lane y, scale, speed (seconds per crossing), start offset, direction, variant
  const cups = [
    { id: "ta", y: 113, s: 0.56, dur: 24, off: -6, dir: 1, o: { phase: 0 } },
    { id: "tb", y: 106, s: 0.46, dur: 31, off: -20, dir: -1, o: { phase: 1.3, spoon: true } },
    { id: "tc", y: 117, s: 0.62, dur: 38, off: -29, dir: 1, o: { phase: 2.4 } },
  ];
  let rings = "", movers = "";
  for (const c of cups) {
    // fresh rings are laid down at the exact moment the cup passes over them
    const xs = [0, 1, 2, 3].map((i) => 90 + i * 185 + rnd() * 70);
    for (const x of xs) {
      const frac = c.dir === 1 ? (x + 70) / 1000 : (930 - x) / 1000, k1 = f(Math.min(frac, 0.9)), k2 = f(Math.min(frac + 0.006, 0.92));
      const r = 23 * c.s, rr = makeRnd(Math.floor(x * 13 + c.s * 1000));
      rings += `<g opacity="0"><animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;${k1};${k2};.95;1" dur="${c.dur}s" begin="${c.off}s" repeatCount="indefinite"/>${ring(x, c.y + 2, r, rr, { op: 0.9, sy: 0.3 })}</g>`;
    }
    const path = c.dir === 1 ? "M-70 0H930" : "M930 0H-70";
    movers += `<g transform="translate(0 ${c.y})"><g><animateMotion path="${path}" dur="${c.dur}s" begin="${c.off}s" repeatCount="indefinite"/><g transform="scale(${c.s})">${saucer()}${cup(c.id, c.o)}</g></g></g>`;
  }
  // old, dried stains that are always on the desk
  const old = [[60, 100, 13], [250, 110, 11], [430, 98, 14], [640, 112, 12], [790, 101, 13]].map(([x, y, r], i) => ring(x, y, r, makeRnd(50 + i), { op: 0.34, sy: 0.3, rot: i * 30 })).join("");
  svg("cup-trail", W, H, "Coffee cups sliding across a desk, leaving ring stains", `<defs><linearGradient id="deskf" x1="0" x2="1"><stop offset="0" stop-color="#141a2e" stop-opacity="0"/><stop offset=".12" stop-color="#0e1222"/><stop offset=".88" stop-color="#0e1222"/><stop offset="1" stop-color="#141a2e" stop-opacity="0"/></linearGradient><linearGradient id="deskv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".02"/><stop offset="1" stop-color="#000000" stop-opacity=".35"/></linearGradient></defs>
<rect x="0" y="${surfTop}" width="${W}" height="${surfBot - surfTop}" fill="url(#deskf)"/><rect x="0" y="${surfTop}" width="${W}" height="${surfBot - surfTop}" fill="url(#deskv)"/>
<rect x="0" y="${surfTop - 0.5}" width="${W}" height="1.2" fill="${N.line}" opacity=".9"/>
<rect x="30" y="${surfBot}" width="${W - 60}" height="5" fill="url(#rb)" opacity=".38" filter="url(#glow2)"/><rect x="30" y="${surfBot}" width="${W - 60}" height="2.2" fill="url(#rb)"/>
${old}${rings}${movers}`);
}

// ── traits: four steaming cups, each at a different phase ───────
{
  const W = 860, H = 262, cw = 197, gap = 22, x0 = 3;
  const items = [
    ["01", "OBSERVE", ["Read the sensor before", "you blame the code."], N.red, { phase: 0 }],
    ["02", "ANALYZE", ["Find the pattern in the", "noise, then test it."], N.blue2, { phase: 0.9, tilt: -8 }],
    ["03", "BUILD", ["The smallest thing that", "works, then make it hold."], N.red, { phase: 1.8, spoon: true }],
    ["04", "SHIP", ["If it needs a manual,", "it isn't finished."], N.blue2, { phase: 2.7 }],
  ];
  const cards = items.map(([n, name, lines, col, o], i) => {
    const x = x0 + i * (cw + gap), cx = x + cw / 2, id = `t${i}`;
    return `<rect x="${x + 0.5}" y="6.5" width="${cw - 1}" height="${H - 13}" rx="8" fill="${N.panel}" stroke="${N.line}"/>
<rect x="${x + 14}" y="6" width="${cw - 28}" height="3" rx="1.5" fill="${col}"><animate attributeName="opacity" values="1;.35;1" dur="2.8s" begin="${-i * 0.7}s" repeatCount="indefinite"/></rect>
${mono(x + 18, 36, n, { size: 10.5, fill: col, ls: 3, weight: 700 })}${mono(x + cw - 18, 36, "STEAMING", { size: 8, fill: N.mute, anchor: "end", ls: 2.4 })}
<ellipse cx="${cx}" cy="177" rx="62" ry="7" fill="${col}" opacity=".22" filter="url(#glow2)"/>
<g transform="translate(${cx} 168) scale(.9)">${saucer()}${cup(id, o)}</g>
<text x="${cx}" y="206" text-anchor="middle" font-family="${DISPLAY}" font-weight="900" font-size="21" letter-spacing="4.5" fill="${N.white}">${name}</text>
${lines.map((l, k) => mono(cx, 226 + k * 15, l, { size: 9.6, fill: N.dim, anchor: "middle", ls: 0.2, weight: 400 })).join("")}`;
  }).join("\n");
  svg("traits", W, H, "Four steaming cups labelled Observe, Analyze, Build and Ship", cards);
}

console.log("wrote assets/cups/*.svg");
