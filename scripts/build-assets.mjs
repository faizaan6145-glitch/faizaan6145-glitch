// Generates the custom SVGs used by README.md  ->  node scripts/build-assets.mjs
// Pure SVG + SMIL animation: renders inside GitHub's <img> sandbox (no JS, no external fonts).
import { writeFileSync, mkdirSync } from "node:fs";

mkdirSync("assets", { recursive: true });

const C = { bg: "#080B10", panel: "#0b1019", blue: "#3b82f6", purple: "#8b5cf6", cyan: "#22d3ee", orange: "#ff7a1a", text: "#e6edf7", muted: "#8b95a7" };
const SANS = "'Segoe UI','SF Pro Display','Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'SF Mono','Courier New',monospace";

// deterministic RNG so rebuilds don't churn the diff
let seed = 20260613;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + rnd() * (b - a);
const f = (n) => Number(n.toFixed(1));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const svg = (w, h, body, title = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${body}</svg>\n`;
const out = (name, s) => { writeFileSync(`assets/${name}`, s); console.log(name, (s.length / 1024).toFixed(1) + " KB"); };

const holo = (id, x1, x2, shift, dur) => `
<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="0" x2="${x2}" y2="0" spreadMethod="reflect">
  <stop offset="0" stop-color="${C.cyan}"/><stop offset=".35" stop-color="${C.blue}"/><stop offset=".65" stop-color="${C.purple}"/><stop offset="1" stop-color="${C.orange}"/>
  <animate attributeName="x1" values="${x1};${x1 + shift}" dur="${dur}s" repeatCount="indefinite"/>
  <animate attributeName="x2" values="${x2};${x2 + shift}" dur="${dur}s" repeatCount="indefinite"/>
</linearGradient>`;

const stars = (n, w, h, { yMax = h, big = 0.1 } = {}) => {
  let s = "";
  for (let i = 0; i < n; i++) {
    const r = rnd() < big ? R(1.1, 1.7) : R(0.35, 0.9);
    const o = R(0.3, 0.85), d = R(3, 7), b = -R(0, 7);
    const col = rnd() < 0.15 ? "#ffd9b0" : rnd() < 0.25 ? "#bfe3ff" : "#ffffff";
    s += `<circle cx="${f(R(0, w))}" cy="${f(R(0, yMax))}" r="${f(r)}" fill="${col}" opacity="${f(o)}"><animate attributeName="opacity" values="${f(o)};${f(o * 0.2)};${f(o)}" dur="${f(d)}s" begin="${f(b)}s" repeatCount="indefinite"/></circle>`;
  }
  return s;
};
// big user-space region so blurred thin shapes are never clipped into hard bands
const blur = (id, d) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="-300" y="-300" width="2000" height="1600"><feGaussianBlur stdDeviation="${d}"/></filter>`;

/* ───────────────────────── BANNER ───────────────────────── */
function banner() {
  const W = 1200, H = 380;
  const a = "M-60 262 C 200 232, 380 292, 640 256 S 1000 226, 1260 262";
  const b = "M-60 270 C 220 296, 420 236, 660 270 S 960 300, 1260 250";
  const morph = `<animate attributeName="d" values="${a};${b};${a}" dur="18s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" keyTimes="0;.5;1"/>`;
  const body = `
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070b"/><stop offset="1" stop-color="#0a0f1b"/></linearGradient>
  ${blur("b60", 60)}${blur("b12", 12)}${blur("b3", 3)}
  ${holo("aur", 0, 1200, 1200, 20)}
  <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#fff" opacity=".07"/></pattern>
  <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <mask id="gridmask"><rect width="${W}" height="${H}" fill="url(#fade)"/></mask>
  <linearGradient id="title" gradientUnits="userSpaceOnUse" x1="250" y1="0" x2="950" y2="0" spreadMethod="reflect">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#cfe9ff"/><stop offset=".65" stop-color="#b9a4ff"/><stop offset="1" stop-color="#ffffff"/>
    <animate attributeName="x1" values="250;950" dur="10s" repeatCount="indefinite"/><animate attributeName="x2" values="950;1650" dur="10s" repeatCount="indefinite"/>
  </linearGradient>
  <radialGradient id="starGlow"><stop offset="0" stop-color="#fff"/><stop offset=".15" stop-color="#ffe2c2" stop-opacity=".8"/><stop offset=".5" stop-color="${C.orange}" stop-opacity=".18"/><stop offset="1" stop-color="${C.orange}" stop-opacity="0"/></radialGradient>
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#dots)" mask="url(#gridmask)"/>
<g filter="url(#b60)">
  <ellipse cx="300" cy="140" rx="300" ry="110" fill="${C.blue}" opacity=".26"><animateTransform attributeName="transform" type="translate" values="0 0;40 -10;0 0" dur="28s" repeatCount="indefinite"/></ellipse>
  <ellipse cx="900" cy="150" rx="300" ry="110" fill="${C.purple}" opacity=".26"><animateTransform attributeName="transform" type="translate" values="0 0;-40 12;0 0" dur="32s" repeatCount="indefinite"/></ellipse>
</g>
${stars(80, W, H, { yMax: 300 })}
<g transform="translate(1040 92)"><circle r="70" fill="url(#starGlow)"><animate attributeName="r" values="64;78;64" dur="6s" repeatCount="indefinite"/></circle><circle r="3.5" fill="#fff"/></g>
<path d="${a}" fill="none" stroke="url(#aur)" stroke-width="14" opacity=".35" filter="url(#b12)">${morph}</path>
<path d="${a}" fill="none" stroke="url(#aur)" stroke-width="1.6" opacity=".95" stroke-linecap="round">${morph}</path>
<g fill="none" stroke="${C.cyan}" stroke-width="1.2" opacity=".45"><path d="M28 54V28h26"/><path d="M${W - 28} 54V28h-26"/></g>
<g font-family="${MONO}" font-size="12" fill="${C.muted}" letter-spacing="3"><circle cx="40" cy="42" r="3.2" fill="${C.cyan}"><animate attributeName="opacity" values="1;.2;1" dur="2s" repeatCount="indefinite"/></circle><text x="56" y="46">SOFTWARE · AI · IOT</text></g>
<g filter="url(#b12)" opacity=".55"><text x="${W / 2 + 9}" y="196" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="112" letter-spacing="18" fill="url(#title)">FAIZAAN</text></g>
<text x="${W / 2 + 9}" y="196" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="112" letter-spacing="18" fill="url(#title)">FAIZAAN</text>
<text x="${W / 2}" y="318" text-anchor="middle" font-family="${SANS}" font-weight="300" font-size="21" letter-spacing="2" fill="${C.text}" opacity=".9">Building intelligent systems. Engineering digital experiences.</text>
<circle cx="${W / 2}" cy="1560" r="1260" fill="none" stroke="url(#aur)" stroke-width="1.5" opacity=".6"/>
</g>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="18" fill="none" stroke="url(#aur)" stroke-width="1.2" opacity=".55"/>`;
  out("banner.svg", svg(W, H, body, "FAIZAAN — building intelligent systems, engineering digital experiences"));
}

/* ───────────────────────── TYPING ───────────────────────── */
function typing() {
  const lines = ["IoT & embedded systems.", "Full-stack web interfaces.", "AI agents & automation.", "Interactive 3D on the web."];
  const W = 640, H = 56, cw = 14, x0 = 34, N = lines.length, T = N * 4;
  const r3 = (v) => Math.round(Math.min(1, v) * 1000) / 1000;
  const kt = (a, e) => [0, a, a + 0.32 / N, a + 0.86 / N, e, 1].map(r3).join(";");
  let defs = "", txt = "";
  lines.forEach((l, i) => {
    const w = l.length * cw, a = i / N, e = (i + 1) / N;
    defs += `<clipPath id="c${i}"><rect x="${x0}" y="8" height="40" width="0"><animate attributeName="width" values="0;0;${w};${w};0;0" keyTimes="${kt(a, e)}" dur="${T}s" repeatCount="indefinite"/></rect></clipPath>`;
    txt += `<text x="${x0}" y="35" font-family="${MONO}" font-size="23" fill="url(#tg)" textLength="${w}" lengthAdjust="spacingAndGlyphs" clip-path="url(#c${i})">${esc(l)}</text>`;
  });
  const keyTimes = ["0"], vals = [x0];
  lines.forEach((l, i) => {
    const w = l.length * cw, a = i / N, e = (i + 1) / N;
    [a, a + 0.32 / N, a + 0.86 / N, e].forEach((t, k) => { keyTimes.push(String(r3(t))); vals.push(k === 1 || k === 2 ? x0 + w : x0); });
  });
  keyTimes.push("1"); vals.push(x0);
  const body = `<defs><linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="0" x2="640"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".6" stop-color="#b79cff"/><stop offset="1" stop-color="#ffab6b"/></linearGradient>${defs}</defs>
<rect width="${W}" height="${H}" rx="10" fill="${C.bg}"/>
<text x="12" y="35" font-family="${MONO}" font-size="23" fill="${C.orange}">›</text>${txt}
<rect y="12" width="2.5" height="32" rx="1.2" fill="#fff"><animate attributeName="x" values="${vals.join(";")}" keyTimes="${keyTimes.join(";")}" dur="${T}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.45;.5;.95;1" dur="1s" repeatCount="indefinite"/></rect>`;
  out("typing.svg", svg(W, H, body, "Animated line: IoT and embedded systems, full-stack web interfaces, AI agents and automation, interactive 3D on the web"));
}

/* ───────────────────────── BADGES ───────────────────────── */
const ICON = {
  github: `<path transform="translate(-12 -12)" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" stroke="none"/>`,
  repo: `<path d="M-8 -9h13a3 3 0 0 1 3 3v13h-13a3 3 0 0 0 -3 3z M-8 9a3 3 0 0 1 3 -3h13" fill="none" stroke-width="2" stroke-linejoin="round"/>`,
  live: `<circle r="9" fill="none" stroke-width="2"/><ellipse rx="4" ry="9" fill="none" stroke-width="1.6"/><path d="M-9 0h18" stroke-width="1.6"/>`,
};
function badge(file, label, icon, color) {
  const tl = label.length * 11.2, W = Math.ceil(58 + tl + 28), H = 52;
  const fillIcon = icon.includes('stroke="none"');
  const body = `<defs>${holo("h", 0, W, W, 6)}</defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="${(H - 6) / 2}" fill="${C.panel}"/>
<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="${(H - 6) / 2}" fill="none" stroke="url(#h)" stroke-width="1.5"/>
<g transform="translate(34 26)" fill="${fillIcon ? color : "none"}" stroke="${color}">${icon}</g>
<text x="58" y="31" font-family="${SANS}" font-weight="600" font-size="14" letter-spacing="2" fill="${C.text}" textLength="${tl}" lengthAdjust="spacing">${label}</text>`;
  out(file, svg(W, H, body, label));
}

/* ───────────────────────── DIVIDER ───────────────────────── */
function divider() {
  const W = 1000, H = 24;
  const body = `<defs><linearGradient id="d" x1="0" x2="1"><stop offset="0" stop-color="${C.purple}" stop-opacity="0"/><stop offset=".25" stop-color="${C.blue}"/><stop offset=".5" stop-color="${C.cyan}"/><stop offset=".75" stop-color="${C.purple}"/><stop offset="1" stop-color="${C.purple}" stop-opacity="0"/></linearGradient>${blur("b", 3)}</defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="120" y="11.3" width="760" height="1.4" fill="url(#d)" opacity=".75"/>
<circle cy="12" r="2.6" fill="#fff" filter="url(#b)"><animate attributeName="cx" values="120;880;120" dur="10s" repeatCount="indefinite"/></circle>
<rect x="496" y="8" width="8" height="8" fill="${C.bg}" stroke="${C.cyan}" stroke-width="1.2" transform="rotate(45 500 12)"/>`;
  out("divider.svg", svg(W, H, body, ""));
}

/* ───────────────────────── PROJECT CARDS ───────────────────────── */
const art = {
  voltguard: (cx, cy) => `<g transform="translate(${cx} ${cy})"><g fill="none" stroke="${C.cyan}">${[0, 1, 2].map((i) => `<circle r="14" stroke-width="1.2" opacity="0"><animate attributeName="r" values="14;60" dur="3.6s" begin="${i * 1.2}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".6;0" dur="3.6s" begin="${i * 1.2}s" repeatCount="indefinite"/></circle>`).join("")}</g>
  <path d="M0 -38 L30 -26 V4 C30 24 14 36 0 42 C-14 36 -30 24 -30 4 V-26 Z" fill="${C.cyan}" fill-opacity=".1" stroke="${C.cyan}" stroke-width="2"/>
  <path d="M5 -20 L-10 4 H0 L-5 24 L12 -4 H2 Z" fill="${C.orange}"><animate attributeName="opacity" values="1;.4;1" dur="1.8s" repeatCount="indefinite"/></path>
  <rect x="-28" y="-30" width="56" height="3" fill="${C.cyan}" opacity=".7"><animate attributeName="y" values="-30;38;-30" dur="3.2s" repeatCount="indefinite"/></rect></g>`,
  kisan: (cx, cy) => `<g transform="translate(${cx} ${cy})"><path d="M-50 22h100" stroke="${C.muted}" stroke-width="1.5" stroke-dasharray="3 5" opacity=".6"/><rect x="34" y="-6" width="22" height="28" rx="3" fill="none" stroke="${C.cyan}" stroke-width="2"/><path d="M45 -6v-14" stroke="${C.cyan}" stroke-width="2"/><circle cx="45" cy="-24" r="4" fill="${C.orange}"><animate attributeName="opacity" values="1;.2;1" dur="1.4s" repeatCount="indefinite"/></circle>
  ${[0, 1, 2, 3, 4].map((i) => `<circle cy="14" r="6" fill="${[C.cyan, C.blue, C.purple, C.cyan, C.blue][i]}"><animate attributeName="cx" values="-52;30" dur="7s" begin="${-i * 1.4}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="7s" begin="${-i * 1.4}s" repeatCount="indefinite"/></circle>`).join("")}
  <path d="M-30 -8c0 -22 14 -34 14 -34 0 0 14 12 14 34z M-16 -8v-34" fill="none" stroke="#7ee787" stroke-width="2" stroke-linecap="round"/></g>`,
  world: (cx, cy) => `<g transform="translate(${cx} ${cy})"><circle r="15" fill="${C.purple}" fill-opacity=".35" stroke="${C.purple}" stroke-width="2"/><circle r="6" fill="#fff"><animate attributeName="r" values="5;8;5" dur="3s" repeatCount="indefinite"/></circle>
  ${[[56, 20, 0, C.cyan, 6], [42, 36, 60, C.orange, 9], [30, 50, -35, C.blue, 12]].map(([rx, ry, rot, col, d]) => `<g transform="rotate(${rot})"><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="${col}" stroke-opacity=".45"/><circle r="4.5" fill="${col}"><animateMotion dur="${d}s" repeatCount="indefinite" path="M${rx} 0 A${rx} ${ry} 0 1 1 ${-rx} 0 A${rx} ${ry} 0 1 1 ${rx} 0"/></circle></g>`).join("")}</g>`,
  clinic: (cx, cy) => `<g transform="translate(${cx} ${cy})"><path d="M-56 18h22l7 -22 10 44 9 -34 6 12h38" fill="none" stroke="${C.cyan}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="170" stroke-dashoffset="170"><animate attributeName="stroke-dashoffset" values="170;0;0;-170" keyTimes="0;.5;.75;1" dur="3.4s" repeatCount="indefinite"/></path>
  <g transform="translate(0 -26)"><path d="M-5 -14h10v9h9v10h-9v9h-10v-9h-9v-10h9z" fill="${C.orange}" opacity=".9"><animate attributeName="opacity" values=".9;.35;.9" dur="2.4s" repeatCount="indefinite"/></path></g></g>`,
  next: (cx, cy) => `<g transform="translate(${cx} ${cy})"><rect x="-52" y="-34" width="104" height="72" rx="7" fill="none" stroke="${C.blue}" stroke-width="2"/><path d="M-52 -18h104" stroke="${C.blue}" stroke-width="1.5"/>
  <g fill="${C.orange}"><circle cx="-43" cy="-26" r="2.2"/><circle cx="-35" cy="-26" r="2.2"/><circle cx="-27" cy="-26" r="2.2"/></g>
  ${[0, 1, 2].map((i) => `<rect x="-42" y="${-8 + i * 14}" height="6" rx="3" fill="${[C.cyan, C.purple, C.blue][i]}" opacity=".85" width="20"><animate attributeName="width" values="20;${70 - i * 12};20" dur="${3 + i}s" repeatCount="indefinite"/></rect>`).join("")}</g>`,
  astro: (cx, cy) => `<g transform="translate(${cx} ${cy})"><path d="M0 -40 L9 -12 L38 -8 L16 10 L22 38 L0 24 L-22 38 L-16 10 L-38 -8 L-9 -12 Z" fill="${C.purple}" fill-opacity=".25" stroke="${C.purple}" stroke-width="2" stroke-linejoin="round"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="24s" repeatCount="indefinite"/></path>
  <circle r="6" fill="${C.orange}"><animate attributeName="r" values="5;8;5" dur="2.6s" repeatCount="indefinite"/></circle>
  ${[0, 1, 2, 3].map((i) => `<circle cx="${[-52, 50, -44, 46][i]}" cy="${[-24, -30, 30, 26][i]}" r="2" fill="#fff"><animate attributeName="opacity" values="1;.1;1" dur="${2 + i * 0.7}s" repeatCount="indefinite"/></circle>`).join("")}</g>`,
  agent: (cx, cy) => `<g transform="translate(${cx} ${cy})"><circle r="13" fill="${C.cyan}" fill-opacity=".18" stroke="${C.cyan}" stroke-width="2"><animate attributeName="r" values="12;15;12" dur="3s" repeatCount="indefinite"/></circle>
  ${[[-46, -26], [46, -26], [-46, 28], [46, 28]].map(([x, y], i) => `<path d="M0 0L${x} ${y}" stroke="${C.purple}" stroke-opacity=".55"/><circle cx="${x}" cy="${y}" r="7" fill="${C.bg}" stroke="${[C.orange, C.blue, C.purple, C.orange][i]}" stroke-width="2"/><circle r="3" fill="${C.cyan}"><animateMotion dur="${2.4 + i * 0.5}s" repeatCount="indefinite" path="M0 0L${x} ${y}"/></circle>`).join("")}</g>`,
};
function card(file, i, { name, lines, stack, status, art: a }) {
  const W = 560, H = 250;
  let chips = "", x = 32;
  stack.forEach((s) => { const w = s.length * 8 + 24; chips += `<rect x="${f(x)}" y="176" width="${f(w)}" height="28" rx="14" fill="${C.cyan}" fill-opacity=".08" stroke="${C.cyan}" stroke-opacity=".35"/><text x="${f(x + w / 2)}" y="195" text-anchor="middle" font-family="${MONO}" font-size="12.5" fill="#bfe9ff">${esc(s)}</text>`; x += w + 8; });
  const body = `<defs>${holo("b", 0, W, W, 8)}<linearGradient id="bgc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e1626"/><stop offset="1" stop-color="#090d15"/></linearGradient><radialGradient id="aura" cx=".85" cy=".3" r=".55"><stop offset="0" stop-color="${C.purple}" stop-opacity=".24"/><stop offset="1" stop-color="${C.purple}" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="url(#bgc)"/><rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="url(#aura)"/>
<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="none" stroke="url(#b)" stroke-width="1.4"/>
${stars(10, W - 20, 150, { big: 0.2 })}
<text x="32" y="44" font-family="${MONO}" font-size="12" letter-spacing="4" fill="${C.cyan}">PROJECT ${String(i).padStart(2, "0")}</text>
${status ? `<g transform="translate(${W - 32} 44)"><text text-anchor="end" font-family="${MONO}" font-size="12" letter-spacing="2" fill="#7ee787">LIVE</text><circle cx="-42" cy="-4" r="3.5" fill="#7ee787"><animate attributeName="opacity" values="1;.2;1" dur="1.8s" repeatCount="indefinite"/></circle></g>` : ""}
<text x="32" y="86" font-family="${SANS}" font-weight="700" font-size="28" fill="#fff">${esc(name)}</text>
${lines.map((l, k) => `<text x="32" y="${116 + k * 22}" font-family="${SANS}" font-size="16" fill="${C.muted}">${esc(l)}</text>`).join("")}
<g>${a(474, 118)}</g>
${chips}
<text x="32" y="232" font-family="${MONO}" font-size="12" letter-spacing="3" fill="${C.orange}">VIEW REPOSITORY →</text>`;
  out(file, svg(W, H, body, name));
}

/* ───────────────────────── FOOTER ───────────────────────── */
function footer() {
  const W = 1200, H = 360;
  const body = `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0f1b"/><stop offset="1" stop-color="#05070b"/></linearGradient>
  ${blur("b60", 60)}${blur("b4", 4)}
  ${holo("aur", 0, 1200, 1200, 18)}
  <linearGradient id="sig" gradientUnits="userSpaceOnUse" x1="400" y1="0" x2="800" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".5" stop-color="#d9c8ff"/><stop offset="1" stop-color="${C.orange}"/><animate attributeName="x1" values="400;800" dur="9s" repeatCount="indefinite"/><animate attributeName="x2" values="800;1200" dur="9s" repeatCount="indefinite"/></linearGradient>
  <linearGradient id="pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb37a"/><stop offset=".45" stop-color="#d4619c"/><stop offset="1" stop-color="#3b2a8f"/></linearGradient>
  <linearGradient id="ring" x1="0" x2="1"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".5" stop-color="#ffe2c2"/><stop offset="1" stop-color="${C.orange}"/></linearGradient>
  <clipPath id="fr"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<g clip-path="url(#fr)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<g filter="url(#b60)"><ellipse cx="260" cy="170" rx="300" ry="100" fill="${C.blue}" opacity=".22"/><ellipse cx="920" cy="140" rx="280" ry="100" fill="${C.purple}" opacity=".22"/></g>
${stars(90, W, H, { yMax: 260 })}
<g><g transform="translate(1010 112)"><circle r="40" fill="url(#pl)"/><circle r="40" fill="#000" opacity=".28" cx="12" cy="9"/>
  <ellipse rx="86" ry="19" fill="none" stroke="url(#ring)" stroke-width="4" opacity=".8" transform="rotate(-18)"/></g>
  <animateTransform attributeName="transform" type="translate" values="0 0;0 -8;0 0" dur="10s" repeatCount="indefinite"/></g>
<g opacity="0"><line x1="0" y1="0" x2="-110" y2="36" stroke="#fff" stroke-width="2" stroke-linecap="round"/><line x1="0" y1="0" x2="-240" y2="80" stroke="${C.cyan}" stroke-width="1" opacity=".5"/>
  <animateTransform attributeName="transform" type="translate" values="640 20;1100 170" dur="3s" begin="1s;shoot.end+9s" id="shoot"/><animate attributeName="opacity" values="0;1;0" dur="3s" begin="1s;shoot.end+9s"/></g>
<circle cx="${W / 2}" cy="1520" r="1210" fill="none" stroke="url(#aur)" stroke-width="1.5" opacity=".7"/>
<text x="${W / 2}" y="170" text-anchor="middle" font-family="${SANS}" font-weight="300" font-size="26" letter-spacing="2" fill="${C.text}">Always building. Always exploring. <tspan fill="url(#sig)" font-weight="600">Beyond the ordinary.</tspan></text>
<text x="${W / 2 + 8}" y="248" text-anchor="middle" font-family="${SANS}" font-weight="200" font-size="50" letter-spacing="16" fill="url(#sig)">FAIZAAN</text>
<rect x="520" y="268" width="160" height="1.5" rx=".75" fill="url(#sig)" opacity=".8"><animate attributeName="width" values="40;160;40" dur="6s" repeatCount="indefinite"/><animate attributeName="x" values="580;520;580" dur="6s" repeatCount="indefinite"/></rect>
</g>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="18" fill="none" stroke="url(#aur)" stroke-width="1.2" opacity=".55"/>`;
  out("footer.svg", svg(W, H, body, "FAIZAAN — Always building. Always exploring. Beyond the ordinary."));
}


/* ───────────────────────── TECH CHIPS (match skillicons look) ───────────────────────── */
function chip(file, label, color, glyph) {
  const tl = label.length * 9.2, W = Math.ceil(52 + tl + 20), H = 48;
  const body = `<rect width="${W}" height="${H}" rx="12" fill="#1f2430"/><rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" rx="11.5" fill="none" stroke="#2a3140"/>
<g transform="translate(26 24)" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${glyph}</g>
<text x="48" y="29.5" font-family="${MONO}" font-weight="600" font-size="14" letter-spacing=".5" fill="${C.text}" textLength="${tl}" lengthAdjust="spacingAndGlyphs">${esc(label)}</text>`;
  out(file, svg(W, H, body, label));
}
chip("tech-esp32.svg", "ESP32", C.orange, '<rect x="-7" y="-7" width="14" height="14" rx="2"/><path d="M-3 -11v4M3 -11v4M-3 7v4M3 7v4M-11 -3h4M-11 3h4M7 -3h4M7 3h4"/><circle r="2" fill="#ff7a1a" stroke="none"/>');
chip("tech-langchain.svg", "LangChain", C.cyan, '<path d="M-3 3l6 -6"/><path d="M-1 -6l2 -2a4.5 4.5 0 0 1 6.4 6.4l-2 2"/><path d="M1 6l-2 2a4.5 4.5 0 0 1 -6.4 -6.4l2 -2"/>');
chip("tech-mpu6050.svg", "MPU6050", C.purple, '<path d="M0 8V-8M-8 0h16"/><path d="M-3 -5l3 -3 3 3M5 -3l3 3 -3 3"/>');

banner(); typing(); divider(); footer();
badge("badge-github.svg", "GITHUB", ICON.github, C.text);
badge("badge-repos.svg", "REPOSITORIES", ICON.repo, C.cyan);
badge("badge-live.svg", "VOLTGUARD LIVE", ICON.live, C.orange);
[
  { name: "VOLTGUARD", lines: ["IoT EV anti-theft intelligence", "system: ESP32 telemetry, MPU6050", "motion sensing, security console."], stack: ["ESP32", "React", "TypeScript"], status: true, art: art.voltguard },
  { name: "KisanSetu", lines: ["Farmer procurement and queue", "management platform.", "SIH 2026 prototype."], stack: ["Next.js", "TypeScript", "Tailwind"], art: art.kisan },
  { name: "3D Portfolio World", lines: ["Scroll flies a camera through", "connected 3D zones. Everything is", "procedural, with no model files."], stack: ["React", "three.js", "Vite"], art: art.world },
  { name: "DIVI Speciality Clinics", lines: ["Clinic website prototype,", "deployed on Vercel."], stack: ["HTML", "CSS", "JavaScript"], status: true, art: art.clinic },
  { name: "DIVI Clinic App", lines: ["Next.js clinic application", "written in TypeScript."], stack: ["Next.js", "TypeScript", "Tailwind"], art: art.next },
  { name: "LangChain Agent API", lines: ["Tool-calling agent served over", "FastAPI and LangServe, powered", "by Google Gemini."], stack: ["Python", "LangChain", "FastAPI"], art: art.agent },
  { name: "Astro Portfolio", lines: ["Minimal, placeholder-first", "portfolio with a newsletter CTA."], stack: ["Astro", "Tailwind"], art: art.astro },
].forEach((p, i) => card(`project-${i + 1}.svg`, i + 1, p));
