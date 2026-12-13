// Generates every custom SVG used by README.md  ->  node scripts/build-assets.mjs
// Pure SVG + SMIL animation so it renders inside GitHub's <img> sandbox (no JS, no external fonts).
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

const holo = (id, x1 = 0, x2 = 1000, shift = 1000, dur = 8) => `
<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="0" x2="${x2}" y2="0" spreadMethod="reflect">
  <stop offset="0" stop-color="${C.cyan}"/><stop offset=".35" stop-color="${C.blue}"/><stop offset=".65" stop-color="${C.purple}"/><stop offset="1" stop-color="${C.orange}"/>
  <animate attributeName="x1" values="${x1};${x1 + shift}" dur="${dur}s" repeatCount="indefinite"/>
  <animate attributeName="x2" values="${x2};${x2 + shift}" dur="${dur}s" repeatCount="indefinite"/>
</linearGradient>`;

const stars = (n, w, h, { yMax = h, big = 0.12 } = {}) => {
  let s = "";
  for (let i = 0; i < n; i++) {
    const r = rnd() < big ? R(1.1, 1.8) : R(0.35, 0.95);
    const o = R(0.35, 0.95), d = R(2.2, 6.5), b = -R(0, 6);
    const col = rnd() < 0.15 ? "#ffd9b0" : rnd() < 0.25 ? "#bfe3ff" : "#ffffff";
    s += `<circle cx="${f(R(0, w))}" cy="${f(R(0, yMax))}" r="${f(r)}" fill="${col}" opacity="${f(o)}"><animate attributeName="opacity" values="${f(o)};${f(o * 0.15)};${f(o)}" dur="${f(d)}s" begin="${f(b)}s" repeatCount="indefinite"/></circle>`;
  }
  return s;
};

const glowFilter = (id, d = 6) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="-300" y="-300" width="2000" height="1600"><feGaussianBlur stdDeviation="${d}"/></filter>`;

/* ───────────────────────── BANNER ───────────────────────── */
function banner() {
  const W = 1200, H = 440;
  const ribbon = (y, amp, k) => {
    const a = `M-60 ${y} C 180 ${y - amp}, 360 ${y + amp}, 620 ${y - amp * 0.3} S 980 ${y - amp}, 1260 ${y + amp * 0.4}`;
    const b = `M-60 ${y + k} C 220 ${y + amp * 0.6}, 420 ${y - amp}, 640 ${y + amp * 0.5} S 940 ${y + amp * 0.9}, 1260 ${y - amp * 0.5}`;
    return [a, b];
  };
  const rib = [ribbon(235, 70, 30), ribbon(262, 55, -26), ribbon(210, 90, 40)];
  const morph = (a, b, dur) => `<animate attributeName="d" values="${a};${b};${a}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" keyTimes="0;.5;1"/>`;
  let ribbons = "";
  rib.forEach(([a, b], i) => {
    const w = [48, 30, 18][i], dur = [14, 18, 11][i];
    ribbons += `<path d="${a}" fill="none" stroke="url(#aur${i})" stroke-width="${w}" stroke-linecap="round" opacity="${[0.85, 0.75, 0.9][i]}" filter="url(#blur14)">${morph(a, b, dur)}</path>`;
    ribbons += `<path d="${a}" fill="none" stroke="url(#aur${i})" stroke-width="${i === 0 ? 3 : 2}" stroke-linecap="round" opacity=".9">${morph(a, b, dur)}</path>`;
  });
  let particles = "";
  for (let i = 0; i < 16; i++) {
    const x = f(R(40, 1160)), y = f(R(230, 400)), d = f(R(7, 14)), r = f(R(1.2, 2.6)), b = f(-R(0, d));
    particles += `<circle cx="${x}" cy="${y}" r="${r}" fill="${rnd() < 0.5 ? C.cyan : "#ffb37a"}" opacity="0"><animate attributeName="opacity" values="0;.85;0" dur="${d}s" begin="${b}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="translate" values="0 0;${f(R(-20, 20))} -70" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></circle>`;
  }
  const body = `
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#04060a"/><stop offset=".6" stop-color="${C.bg}"/><stop offset="1" stop-color="#0c1224"/></linearGradient>
  ${glowFilter("blur60", 60)}${glowFilter("blur14", 14)}${glowFilter("blur3", 3)}
  ${["0", "1", "2"].map((i, n) => holo("aur" + i, 0, 1200, [1200, -900, 700][n], [16, 20, 13][n])).join("")}
  <radialGradient id="starGlow"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="#ffe2c2" stop-opacity=".9"/><stop offset=".4" stop-color="${C.orange}" stop-opacity=".28"/><stop offset="1" stop-color="${C.orange}" stop-opacity="0"/></radialGradient>
  <linearGradient id="flareH" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="flareV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="title" gradientUnits="userSpaceOnUse" x1="230" y1="0" x2="970" y2="0" spreadMethod="reflect">
    <stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#bfe9ff"/><stop offset=".55" stop-color="#b79cff"/><stop offset=".8" stop-color="#ffab6b"/><stop offset="1" stop-color="#ffffff"/>
    <animate attributeName="x1" values="230;970" dur="9s" repeatCount="indefinite"/><animate attributeName="x2" values="970;1710" dur="9s" repeatCount="indefinite"/>
  </linearGradient>
  <radialGradient id="planet" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#101a33"/><stop offset=".35" stop-color="#090e1b"/><stop offset="1" stop-color="#05070c"/></radialGradient>
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<g filter="url(#blur60)">
  <ellipse cx="260" cy="150" rx="340" ry="120" fill="#6d28d9" opacity=".34"><animateTransform attributeName="transform" type="translate" values="0 0;50 -12;0 0" dur="26s" repeatCount="indefinite"/></ellipse>
  <ellipse cx="720" cy="110" rx="330" ry="100" fill="#1d4ed8" opacity=".36"><animateTransform attributeName="transform" type="translate" values="0 0;-60 14;0 0" dur="30s" repeatCount="indefinite"/></ellipse>
  <ellipse cx="1000" cy="210" rx="260" ry="110" fill="${C.orange}" opacity=".2"><animateTransform attributeName="transform" type="translate" values="0 0;-30 -10;0 0" dur="22s" repeatCount="indefinite"/></ellipse>
  <ellipse cx="560" cy="330" rx="420" ry="70" fill="${C.cyan}" opacity=".13"/>
</g>
${stars(150, W, H, { yMax: 330 })}
<g transform="translate(965 112)">
  <circle r="95" fill="url(#starGlow)"><animate attributeName="r" values="88;108;88" dur="5s" repeatCount="indefinite"/></circle>
  <rect x="-150" y="-1" width="300" height="2" fill="url(#flareH)" opacity=".9"><animate attributeName="opacity" values=".9;.35;.9" dur="5s" repeatCount="indefinite"/></rect>
  <rect x="-1" y="-70" width="2" height="140" fill="url(#flareV)" opacity=".8"><animate attributeName="opacity" values=".8;.3;.8" dur="5s" repeatCount="indefinite"/></rect>
  <circle r="4.5" fill="#fff"/>
</g>
<g style="mix-blend-mode:screen">${ribbons}</g>
<g>${particles}</g>
<g fill="none" stroke="${C.cyan}" stroke-width="1.2" opacity=".5"><path d="M28 56V30h26"/><path d="M${W - 28} 56V30h-26"/></g>
<g font-family="${MONO}" font-size="12" fill="${C.muted}" letter-spacing="3"><circle cx="40" cy="44" r="3.5" fill="${C.cyan}"><animate attributeName="opacity" values="1;.15;1" dur="1.6s" repeatCount="indefinite"/></circle><text x="56" y="48">TRANSMISSION</text><text x="${W - 56}" y="48" text-anchor="end">SIGNAL // 2026</text></g>
<g filter="url(#blur14)" opacity=".7"><text x="${W / 2 + 11}" y="222" text-anchor="middle" font-family="${SANS}" font-weight="800" font-size="132" letter-spacing="22" fill="url(#title)">FAIZAAN</text></g>
<text x="${W / 2 + 11}" y="222" text-anchor="middle" font-family="${SANS}" font-weight="800" font-size="132" letter-spacing="22" fill="url(#title)">FAIZAAN</text>
<text x="${W / 2}" y="278" text-anchor="middle" font-family="${SANS}" font-weight="300" font-size="21" letter-spacing="6" fill="${C.text}" opacity=".92">BUILDING INTELLIGENT SYSTEMS<tspan fill="${C.orange}"> · </tspan>ENGINEERING DIGITAL EXPERIENCES</text>
<ellipse cx="${W / 2}" cy="372" rx="560" ry="40" fill="${C.purple}" opacity=".22" filter="url(#blur14)"/>
<circle cx="${W / 2}" cy="1500" r="1130" fill="${C.cyan}" opacity=".28" filter="url(#blur14)"/>
<circle cx="${W / 2}" cy="1500" r="1130" fill="url(#planet)"/>
<circle cx="${W / 2}" cy="1500" r="1130" fill="none" stroke="url(#aur0)" stroke-width="3" filter="url(#blur3)"/>
<circle cx="${W / 2}" cy="1500" r="1130" fill="none" stroke="url(#aur0)" stroke-width="1.5"/>
</g>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="18" fill="none" stroke="url(#aur1)" stroke-width="1.5" opacity=".7"/>`;
  out("banner.svg", svg(W, H, body, "FAIZAAN — cosmic banner"));
}

/* ───────────────────────── GREETING + TYPING ───────────────────────── */
function greeting() {
  const W = 640, H = 96;
  const body = `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" x2="640" spreadMethod="reflect"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".5" stop-color="#b79cff"/><stop offset="1" stop-color="${C.orange}"/><animate attributeName="x1" values="0;640" dur="7s" repeatCount="indefinite"/><animate attributeName="x2" values="640;1280" dur="7s" repeatCount="indefinite"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<g transform="translate(78 62)"><g><text font-size="46" text-anchor="middle" font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">👋</text><animateTransform attributeName="transform" type="rotate" values="0 0 0;16 0 0;-10 0 0;16 0 0;-6 0 0;12 0 0;0 0 0;0 0 0" keyTimes="0;.1;.2;.3;.4;.5;.6;1" dur="2.8s" repeatCount="indefinite"/></g></g>
<text x="124" y="62" font-family="${SANS}" font-weight="700" font-size="42" fill="url(#g)" textLength="486" lengthAdjust="spacingAndGlyphs">Hey there, I'm FAIZAAN</text>`;
  out("greeting.svg", svg(W, H, body, "Hey there, I'm FAIZAAN"));
}

function typing() {
  const lines = ["Building intelligent systems.", "Engineering digital experiences.", "IoT · AI · Full-stack · Automation", "Always building. Always exploring."];
  const W = 760, H = 64, cw = 15, x0 = 40, N = lines.length, T = N * 4.2;
  const kt = (a, e) => [0, a, a + 0.32 / N, a + 0.86 / N, e, 1].map((v) => Math.round(Math.min(1, v) * 1000) / 1000).join(";");
  let defs = "", txt = "";
  lines.forEach((l, i) => {
    const w = l.length * cw, a = i / N, e = (i + 1) / N;
    defs += `<clipPath id="c${i}"><rect x="${x0}" y="10" height="44" width="0"><animate attributeName="width" values="0;0;${w};${w};0;0" keyTimes="${kt(a, e)}" dur="${T}s" repeatCount="indefinite"/></rect></clipPath>`;
    txt += `<text x="${x0}" y="40" font-family="${MONO}" font-size="25" fill="url(#tg)" textLength="${w}" lengthAdjust="spacingAndGlyphs" clip-path="url(#c${i})">${esc(l)}</text>`;
  });
  const keyTimes = ["0"], vals = [x0];
  lines.forEach((l, i) => {
    const w = l.length * cw, a = i / N, e = (i + 1) / N;
    [a, a + 0.32 / N, a + 0.86 / N, e].forEach((t, k) => { keyTimes.push(String(Math.round(Math.min(1, t) * 1000) / 1000)); vals.push(k === 1 || k === 2 ? x0 + w : x0); });
  });
  keyTimes.push("1"); vals.push(x0);
  const body = `<defs><linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="0" x2="760"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".6" stop-color="#b79cff"/><stop offset="1" stop-color="#ffab6b"/></linearGradient>${defs}</defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<text x="14" y="40" font-family="${MONO}" font-size="25" fill="${C.orange}">›</text>${txt}
<rect y="14" width="3" height="36" rx="1.5" fill="#fff"><animate attributeName="x" values="${vals.join(";")}" keyTimes="${keyTimes.join(";")}" dur="${T}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.45;.5;.95;1" dur="1s" repeatCount="indefinite"/></rect>`;
  out("typing.svg", svg(W, H, body, "Animated tagline: Building intelligent systems. Engineering digital experiences."));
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
  const body = `<defs>${holo("h", 0, W, W, 5)}<linearGradient id="gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="${(H - 6) / 2}" fill="${C.panel}"/><rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="${(H - 6) / 2}" fill="url(#gl)"/>
<rect x="3" y="3" width="${W - 6}" height="${H - 6}" rx="${(H - 6) / 2}" fill="none" stroke="url(#h)" stroke-width="1.6"/>
<g transform="translate(34 26)" fill="${fillIcon ? color : "none"}" stroke="${color}">${icon}</g>
<text x="58" y="31" font-family="${SANS}" font-weight="600" font-size="14" letter-spacing="2" fill="${C.text}" textLength="${tl}" lengthAdjust="spacing">${label}</text>`;
  out(file, svg(W, H, body, label));
}

/* ───────────────────────── HEADINGS + DIVIDER ───────────────────────── */
function heading(file, n, title) {
  const W = 1000, H = 96;
  const body = `<defs>${holo("l", 300, 700, 400, 4)}<linearGradient id="t" gradientUnits="userSpaceOnUse" x1="0" x2="1000"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#cfe6ff"/><stop offset="1" stop-color="#d9c8ff"/></linearGradient>${glowFilter("b", 4)}</defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<text x="500" y="26" text-anchor="middle" font-family="${MONO}" font-size="13" letter-spacing="6" fill="${C.cyan}">// ${n}</text>
<text x="504" y="66" text-anchor="middle" font-family="${SANS}" font-weight="700" font-size="34" letter-spacing="9" fill="url(#t)">${esc(title)}</text>
<rect x="400" y="80" width="200" height="2" rx="1" fill="url(#l)" opacity=".9"/><rect x="400" y="79" width="200" height="4" fill="url(#l)" opacity=".5" filter="url(#b)"/>
<circle cy="81" r="3" fill="#fff" filter="url(#b)"><animate attributeName="cx" values="400;600;400" dur="4s" repeatCount="indefinite"/></circle>
<g fill="${C.orange}"><path d="M388 81l5 -4 5 4 -5 4z"><animate attributeName="opacity" values="1;.3;1" dur="3s" repeatCount="indefinite"/></path><path d="M602 81l5 -4 5 4 -5 4z"><animate attributeName="opacity" values=".3;1;.3" dur="3s" repeatCount="indefinite"/></path></g>`;
  out(file, svg(W, H, body, `${n} ${title}`));
}
function divider() {
  const W = 1000, H = 28;
  const body = `<defs><linearGradient id="d" x1="0" x2="1"><stop offset="0" stop-color="${C.purple}" stop-opacity="0"/><stop offset=".2" stop-color="${C.blue}"/><stop offset=".5" stop-color="${C.cyan}"/><stop offset=".8" stop-color="${C.orange}"/><stop offset="1" stop-color="${C.orange}" stop-opacity="0"/></linearGradient>${glowFilter("b", 3)}</defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="60" y="13" width="880" height="1.4" fill="url(#d)" opacity=".8"/><rect x="60" y="12" width="880" height="3.5" fill="url(#d)" opacity=".4" filter="url(#b)"/>
<circle cy="14" r="3.2" fill="#fff" filter="url(#b)"><animate attributeName="cx" values="60;940;60" dur="9s" repeatCount="indefinite"/></circle>
<g transform="translate(500 14)"><rect x="-6" y="-6" width="12" height="12" fill="${C.bg}" stroke="${C.cyan}" stroke-width="1.5"><animateTransform attributeName="transform" type="rotate" values="45;405" dur="14s" repeatCount="indefinite"/></rect><circle r="2" fill="${C.orange}"/></g>`;
  out("divider.svg", svg(W, H, body, "divider"));
}

/* ───────────────────────── PROJECT CARDS ───────────────────────── */
const art = {
  voltguard: (cx, cy) => `<g transform="translate(${cx} ${cy})"><g fill="none" stroke="${C.cyan}">${[0, 1, 2].map((i) => `<circle r="14" stroke-width="1.2" opacity="0"><animate attributeName="r" values="14;62" dur="3.6s" begin="${i * 1.2}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".7;0" dur="3.6s" begin="${i * 1.2}s" repeatCount="indefinite"/></circle>`).join("")}</g>
  <path d="M0 -38 L30 -26 V4 C30 24 14 36 0 42 C-14 36 -30 24 -30 4 V-26 Z" fill="${C.cyan}" fill-opacity=".1" stroke="${C.cyan}" stroke-width="2"/>
  <path d="M5 -20 L-10 4 H0 L-5 24 L12 -4 H2 Z" fill="${C.orange}"><animate attributeName="opacity" values="1;.4;1" dur="1.8s" repeatCount="indefinite"/></path>
  <rect x="-28" y="-30" width="56" height="3" fill="${C.cyan}" opacity=".7"><animate attributeName="y" values="-30;38;-30" dur="3.2s" repeatCount="indefinite"/></rect></g>`,
  kisan: (cx, cy) => `<g transform="translate(${cx} ${cy})"><path d="M-50 22h100" stroke="${C.muted}" stroke-width="1.5" stroke-dasharray="3 5" opacity=".6"/><rect x="34" y="-6" width="22" height="28" rx="3" fill="none" stroke="${C.cyan}" stroke-width="2"/><path d="M45 -6v-14" stroke="${C.cyan}" stroke-width="2"/><circle cx="45" cy="-24" r="4" fill="${C.orange}"><animate attributeName="opacity" values="1;.2;1" dur="1.4s" repeatCount="indefinite"/></circle>
  ${[0, 1, 2, 3, 4].map((i) => `<circle cy="14" r="6" fill="${[C.cyan, C.blue, C.purple, C.cyan, C.blue][i]}"><animate attributeName="cx" values="-52;30" dur="7s" begin="${-i * 1.4}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="7s" begin="${-i * 1.4}s" repeatCount="indefinite"/></circle>`).join("")}
  <path d="M-30 -8c0 -22 14 -34 14 -34 0 0 14 12 14 34z M-16 -8v-34" fill="none" stroke="#7ee787" stroke-width="2" stroke-linecap="round"/></g>`,
  world: (cx, cy) => `<g transform="translate(${cx} ${cy})"><circle r="15" fill="${C.purple}" fill-opacity=".35" stroke="${C.purple}" stroke-width="2"/><circle r="6" fill="#fff"><animate attributeName="r" values="5;8;5" dur="3s" repeatCount="indefinite"/></circle>
  ${[[60, 20, 0, C.cyan, 6], [44, 38, 60, C.orange, 9], [32, 52, -35, C.blue, 12]].map(([rx, ry, rot, col, d]) => `<g transform="rotate(${rot})"><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="${col}" stroke-opacity=".45"/><circle r="4.5" fill="${col}"><animateMotion dur="${d}s" repeatCount="indefinite" path="M${rx} 0 A${rx} ${ry} 0 1 1 ${-rx} 0 A${rx} ${ry} 0 1 1 ${rx} 0"/></circle></g>`).join("")}</g>`,
  clinic: (cx, cy) => `<g transform="translate(${cx} ${cy})"><path d="M-56 18h22l7 -22 10 44 9 -34 6 12h38" fill="none" stroke="${C.cyan}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="170" stroke-dashoffset="170"><animate attributeName="stroke-dashoffset" values="170;0;0;-170" keyTimes="0;.5;.75;1" dur="3.4s" repeatCount="indefinite"/></path>
  <g transform="translate(0 -26)"><path d="M-5 -14h10v9h9v10h-9v9h-10v-9h-9v-10h9z" fill="${C.orange}" opacity=".9"><animate attributeName="opacity" values=".9;.35;.9" dur="2.4s" repeatCount="indefinite"/></path></g></g>`,
  next: (cx, cy) => `<g transform="translate(${cx} ${cy})"><rect x="-52" y="-34" width="104" height="72" rx="7" fill="none" stroke="${C.blue}" stroke-width="2"/><path d="M-52 -18h104" stroke="${C.blue}" stroke-width="1.5"/>
  <g fill="${C.orange}"><circle cx="-43" cy="-26" r="2.2"/><circle cx="-35" cy="-26" r="2.2"/><circle cx="-27" cy="-26" r="2.2"/></g>
  ${[0, 1, 2].map((i) => `<rect x="-42" y="${-8 + i * 14}" height="6" rx="3" fill="${[C.cyan, C.purple, C.blue][i]}" opacity=".85" width="20"><animate attributeName="width" values="20;${70 - i * 12};20" dur="${3 + i}s" repeatCount="indefinite"/></rect>`).join("")}</g>`,
  astro: (cx, cy) => `<g transform="translate(${cx} ${cy})"><path d="M0 -40 L9 -12 L38 -8 L16 10 L22 38 L0 24 L-22 38 L-16 10 L-38 -8 L-9 -12 Z" fill="${C.purple}" fill-opacity=".25" stroke="${C.purple}" stroke-width="2" stroke-linejoin="round"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="24s" repeatCount="indefinite"/></path>
  <circle r="6" fill="${C.orange}"><animate attributeName="r" values="5;8;5" dur="2.6s" repeatCount="indefinite"/></circle>
  ${[0, 1, 2, 3].map((i) => `<circle cx="${[-52, 50, -44, 46][i]}" cy="${[-24, -30, 30, 26][i]}" r="2" fill="#fff"><animate attributeName="opacity" values="1;.1;1" dur="${2 + i * 0.7}s" repeatCount="indefinite"/></circle>`).join("")}</g>`,
};
function card(file, i, { name, lines, stack, status, art: a }) {
  const W = 500, H = 250;
  let chips = "", x = 28;
  stack.forEach((s) => { const w = s.length * 7.4 + 22; chips += `<rect x="${f(x)}" y="170" width="${f(w)}" height="26" rx="13" fill="${C.cyan}" fill-opacity=".08" stroke="${C.cyan}" stroke-opacity=".35"/><text x="${f(x + w / 2)}" y="187" text-anchor="middle" font-family="${MONO}" font-size="11.5" fill="#bfe9ff">${esc(s)}</text>`; x += w + 8; });
  const body = `<defs>${holo("b", 0, 500, 500, 7)}<linearGradient id="bgc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e1626"/><stop offset="1" stop-color="#090d15"/></linearGradient><radialGradient id="aura" cx=".8" cy=".25" r=".6"><stop offset="0" stop-color="${C.purple}" stop-opacity=".28"/><stop offset="1" stop-color="${C.purple}" stop-opacity="0"/></radialGradient></defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="url(#bgc)"/><rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="url(#aura)"/>
<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="none" stroke="url(#b)" stroke-width="1.5"/>
${stars(14, W - 20, 150, { big: 0.2 })}
<text x="28" y="40" font-family="${MONO}" font-size="12" letter-spacing="4" fill="${C.cyan}">PROJECT ${String(i).padStart(2, "0")}</text>
${status ? `<g transform="translate(${W - 28} 40)"><text text-anchor="end" font-family="${MONO}" font-size="11" letter-spacing="2" fill="#7ee787">LIVE</text><circle cx="-40" cy="-4" r="3.5" fill="#7ee787"><animate attributeName="opacity" values="1;.2;1" dur="1.6s" repeatCount="indefinite"/></circle></g>` : ""}
<text x="28" y="86" font-family="${SANS}" font-weight="700" font-size="26" fill="#fff">${esc(name)}</text>
${lines.map((l, k) => `<text x="28" y="${116 + k * 21}" font-family="${SANS}" font-size="14" fill="${C.muted}">${esc(l)}</text>`).join("")}
<g>${a(400, 132)}</g>
${chips}
<text x="28" y="227" font-family="${MONO}" font-size="12" letter-spacing="3" fill="${C.orange}">VIEW REPOSITORY →</text>`;
  out(file, svg(W, H, body, name));
}

/* ───────────────────────── FOOTER ───────────────────────── */
function footer() {
  const W = 1200, H = 420;
  const body = `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1224"/><stop offset=".5" stop-color="${C.bg}"/><stop offset="1" stop-color="#04060a"/></linearGradient>
  ${glowFilter("b60", 60)}${glowFilter("b14", 14)}${glowFilter("b4", 4)}
  ${holo("aur", 0, 1200, 1200, 14)}
  <linearGradient id="sig" gradientUnits="userSpaceOnUse" x1="380" y1="0" x2="820" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".5" stop-color="#d9c8ff"/><stop offset="1" stop-color="${C.orange}"/><animate attributeName="x1" values="380;820" dur="8s" repeatCount="indefinite"/><animate attributeName="x2" values="820;1260" dur="8s" repeatCount="indefinite"/></linearGradient>
  <linearGradient id="pl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb37a"/><stop offset=".45" stop-color="#d4619c"/><stop offset="1" stop-color="#3b2a8f"/></linearGradient>
  <linearGradient id="ring" x1="0" x2="1"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".5" stop-color="#ffe2c2"/><stop offset="1" stop-color="${C.orange}"/></linearGradient>
  <radialGradient id="ground" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#101a33"/><stop offset=".4" stop-color="#090e1b"/><stop offset="1" stop-color="#04060a"/></radialGradient>
  <clipPath id="fr"><rect width="${W}" height="${H}" rx="18"/></clipPath>
</defs>
<g clip-path="url(#fr)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<g filter="url(#b60)"><ellipse cx="260" cy="200" rx="320" ry="110" fill="#6d28d9" opacity=".3"/><ellipse cx="900" cy="150" rx="300" ry="100" fill="#1d4ed8" opacity=".3"/><ellipse cx="600" cy="330" rx="480" ry="60" fill="${C.orange}" opacity=".16"/></g>
${stars(120, W, H, { yMax: 300 })}
<g><g transform="translate(990 130)"><circle r="46" fill="url(#pl)"/><circle r="46" fill="#000" opacity=".28" cx="14" cy="10"/>
  <ellipse rx="98" ry="22" fill="none" stroke="url(#ring)" stroke-width="5" opacity=".8" transform="rotate(-18)"/><ellipse rx="98" ry="22" fill="none" stroke="url(#ring)" stroke-width="12" opacity=".14" transform="rotate(-18)" filter="url(#b4)"/></g>
  <animateTransform attributeName="transform" type="translate" values="0 0;0 -10;0 0" dur="9s" repeatCount="indefinite"/></g>
<g opacity="0"><line x1="0" y1="0" x2="-120" y2="40" stroke="#fff" stroke-width="2" stroke-linecap="round"/><line x1="0" y1="0" x2="-260" y2="88" stroke="${C.cyan}" stroke-width="1" opacity=".5"/>
  <animateTransform attributeName="transform" type="translate" values="700 20;1180 190" dur="3.2s" begin="1s;shoot.end+7s" id="shoot"/><animate attributeName="opacity" values="0;1;0" dur="3.2s" begin="1s;shoot.end+7s"/></g>
<circle cx="${W / 2}" cy="1040" r="690" fill="${C.cyan}" opacity=".25" filter="url(#b14)"/><circle cx="${W / 2}" cy="1040" r="690" fill="url(#ground)"/>
<circle cx="${W / 2}" cy="1040" r="690" fill="none" stroke="url(#aur)" stroke-width="3" filter="url(#b4)"/><circle cx="${W / 2}" cy="1040" r="690" fill="none" stroke="url(#aur)" stroke-width="1.5"/>
<text x="${W / 2}" y="212" text-anchor="middle" font-family="${SANS}" font-weight="300" font-size="27" letter-spacing="3" fill="${C.text}">Always building. Always exploring. <tspan fill="url(#sig)" font-weight="600">Beyond the ordinary.</tspan></text>
<text x="${W / 2 + 9}" y="296" text-anchor="middle" font-family="${SANS}" font-weight="200" font-size="54" letter-spacing="18" fill="url(#sig)" opacity=".95">FAIZAAN</text>
<rect x="520" y="316" width="160" height="1.5" rx=".75" fill="url(#sig)" opacity=".8"><animate attributeName="width" values="40;160;40" dur="6s" repeatCount="indefinite"/><animate attributeName="x" values="580;520;580" dur="6s" repeatCount="indefinite"/></rect>
</g>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="18" fill="none" stroke="url(#aur)" stroke-width="1.5" opacity=".7"/>`;
  out("footer.svg", svg(W, H, body, "FAIZAAN — Always building. Always exploring. Beyond the ordinary."));
}

banner(); greeting(); typing(); divider();
badge("badge-github.svg", "GITHUB", ICON.github, C.text);
badge("badge-repos.svg", "REPOSITORIES", ICON.repo, C.cyan);
badge("badge-live.svg", "VOLTGUARD LIVE", ICON.live, C.orange);
[["01", "ABOUT", "h-about"], ["02", "TECH STACK", "h-stack"], ["03", "FEATURED PROJECTS", "h-projects"], ["04", "GITHUB ANALYTICS", "h-analytics"], ["05", "CONTRIBUTION SNAKE", "h-snake"]].forEach(([n, t, file]) => heading(`${file}.svg`, n, t));
const P = [
  { name: "VOLTGUARD", lines: ["IoT EV anti-theft intelligence system:", "ESP32 telemetry, MPU6050 motion", "sensing, real-time security console."], stack: ["ESP32", "React", "TypeScript"], status: true, art: art.voltguard },
  { name: "KisanSetu", lines: ["Farmer procurement & queue", "management platform.", "SIH 2026 prototype."], stack: ["Next.js", "TypeScript"], art: art.kisan },
  { name: "3D Portfolio World", lines: ["Scroll flies a camera through", "connected 3D zones. Everything is", "procedural, no model files."], stack: ["React", "three.js", "Vite"], art: art.world },
  { name: "DIVI Speciality Clinics", lines: ["Clinic website prototype,", "deployed on Vercel."], stack: ["HTML", "CSS", "JavaScript"], status: true, art: art.clinic },
  { name: "DIVI Clinic App", lines: ["Next.js clinic application", "written in TypeScript."], stack: ["Next.js", "TypeScript"], art: art.next },
  { name: "Astro Portfolio", lines: ["Minimal, placeholder-first", "portfolio with a newsletter CTA."], stack: ["Astro", "Tailwind"], art: art.astro },
];
P.forEach((p, i) => card(`project-${i + 1}.svg`, i + 1, p));
footer();
