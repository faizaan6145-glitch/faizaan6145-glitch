// FAIZAAN identity system — generates every custom SVG used by README.md
//   node scripts/build-assets.mjs
// Pure SVG + SMIL (no JS, no CSS, no external fonts) so it renders inside GitHub's <img> sandbox.
// Every animation is decorative: the first frame is a complete, finished composition (static fallback).
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { dirname } from "node:path";

/* ── design tokens ─────────────────────────────────────────────── */
const T = {
  bg: "#07090D", s1: "#0B0F15", s2: "#111722", s3: "#171F2B",
  t1: "#F4F6FA", t2: "#A0A9B7", t3: "#707C8D",
  blue: "#538FFF", cyan: "#56E5DC", purple: "#9676FF", line: "#252D39",
};
const SANS = "'Segoe UI','SF Pro Display','Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'SF Mono','Courier New',monospace";

/* ── helpers ───────────────────────────────────────────────────── */
let seed = 20261213;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const R = (a, b) => a + rnd() * (b - a);
const f = (n) => Number(n.toFixed(1));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const svg = (w, h, body, title) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title)}"><title>${esc(title)}</title>${body}</svg>\n`;
const out = (path, s) => { path = `assets/${path}`; mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, s); console.log(path.padEnd(42), (s.length / 1024).toFixed(1).padStart(6), "KB"); };
const blur = (id, d) => `<filter id="${id}" filterUnits="userSpaceOnUse" x="-400" y="-400" width="2400" height="1800"><feGaussianBlur stdDeviation="${d}"/></filter>`;
const aur = (id, x1, x2, shift, dur) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="0" x2="${x2}" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${T.cyan}"/><stop offset=".4" stop-color="${T.blue}"/><stop offset=".78" stop-color="${T.purple}"/><stop offset="1" stop-color="${T.cyan}"/><animate attributeName="x1" values="${x1};${x1 + shift}" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="x2" values="${x2};${x2 + shift}" dur="${dur}s" repeatCount="indefinite"/></linearGradient>`;
const starfield = (n, w, yMax, { twinkle = 0.45 } = {}) => {
  let s = "";
  for (let i = 0; i < n; i++) {
    const big = rnd() < 0.09, r = big ? R(1.1, 1.7) : R(0.35, 0.95), o = R(0.28, 0.85);
    const c = rnd() < 0.2 ? T.cyan : rnd() < 0.3 ? "#BCD2FF" : T.t1;
    const anim = rnd() < twinkle ? `<animate attributeName="opacity" values="${f(o)};${f(o * 0.2)};${f(o)}" dur="${f(R(3, 8))}s" begin="${f(-R(0, 8))}s" repeatCount="indefinite"/>` : "";
    s += `<circle cx="${f(R(0, w))}" cy="${f(R(0, yMax))}" r="${f(r)}" fill="${c}" opacity="${f(o)}">${anim}</circle>`;
  }
  return s;
};

/* ── bespoke wordmark: FAIZAAN drawn as monoline geometry (font independent) ── */
const GLYPH = {
  F: { w: 62, d: "M0 0V100M0 0H62M0 46H50" },
  A: { w: 68, d: "M0 100L34 0L68 100M11 68H57" },
  I: { w: 0, d: "M0 0V100" },
  Z: { w: 62, d: "M0 0H62L0 100H62" },
  N: { w: 62, d: "M0 100V0L62 100V0" },
};
const GAP = 36;
function wordmark(id) {
  let x = 0, d = "";
  for (const ch of "FAIZAAN") { const g = GLYPH[ch]; d += `<path transform="translate(${x} 0)" d="${g.d}"/>`; x += g.w + GAP; }
  const width = x - GAP;
  const grad = `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${T.t1}"/><stop offset=".38" stop-color="#BFD4FF"/><stop offset=".68" stop-color="#C9BBFF"/><stop offset="1" stop-color="${T.t1}"/><animate attributeName="x1" values="0;${width}" dur="12s" repeatCount="indefinite"/><animate attributeName="x2" values="${width};${width * 2}" dur="12s" repeatCount="indefinite"/></linearGradient>`;
  return { width, height: 100, d, grad };
}

/* ── signature mark: orbit ring + constructed F + orbiting node ── */
function mark(cx, cy, s, id) {
  return `<g transform="translate(${cx} ${cy}) scale(${s})">
  <circle r="54" fill="${T.bg}" fill-opacity=".55" stroke="url(#${id})" stroke-width="1.6"/>
  <circle r="40" fill="none" stroke="${T.t3}" stroke-opacity=".7" stroke-width="1" stroke-dasharray="2 7"><animateTransform attributeName="transform" type="rotate" values="0;360" dur="90s" repeatCount="indefinite"/></circle>
  <g fill="none" stroke="${T.t1}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M-13 22V-22H17M-13 -1H8"/></g>
  <circle cx="17" cy="22" r="3" fill="${T.cyan}"/>
  <circle r="3.4" fill="${T.cyan}"><animateMotion dur="16s" repeatCount="indefinite" path="M54 0A54 54 0 1 1 -54 0A54 54 0 1 1 54 0"/></circle>
  <g stroke="${T.t3}" stroke-width="1.4" stroke-linecap="round"><path d="M0 -62v-6M0 62v6M-62 0h-6M62 0h6"/></g>
</g>`;
}

/* ── shared cosmic limb geometry (hero + footer use the same planet) ── */
const limbY = (cx, cy, r, x) => cy - Math.sqrt(r * r - (x - cx) ** 2);


/* ── liquid aurora ribbons: hug the planet's limb, converge on the star, then fan out ── */
function ribbonSet(sx, sy, W, limb, dir, specs) {
  const cr = (p) => { let d = `M${f(p[0][0])} ${f(p[0][1])}`; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; d += ` C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`; } return d; };
  const sxm = dir === 1 ? sx : W - sx, X = (xm) => (dir === 1 ? xm : W - xm);
  const path = (i, ph) => {
    const [amp, spread] = specs[i], P = [];
    [-90, 110, 320, 540].forEach((xm) => { const t = Math.max(0, (sxm - xm) / (sxm + 90)); P.push([X(xm), limb(X(xm)) - 6 - amp * t * (1 + 0.3 * ph * Math.sin(t * 5 + i))]); });
    P.push([sx, sy]);
    [160, 340, 540, W + 90 - sxm].forEach((dx) => { const u = Math.min(1, dx / (W + 90 - sxm)); P.push([X(sxm + dx), sy - spread * Math.pow(u, 1.2) + ph * 14 * Math.sin(u * 5 + i)]); });
    return cr(P);
  };
  let svgOut = "";
  specs.forEach(([, , w, op, dur], i) => {
    const a = path(i, 1), b = path(i, -1);
    const m = `<animate attributeName="d" values="${a};${b};${a}" dur="${dur}s" repeatCount="indefinite" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1" keyTimes="0;.5;1"/>`;
    svgOut += `<path d="${a}" fill="none" stroke="url(#a${i % 2})" stroke-width="${w}" stroke-linecap="round" opacity="${op}" filter="url(#b16)">${m}</path><path d="${a}" fill="none" stroke="url(#a${i % 2})" stroke-width="${i === 0 ? 1.8 : 1.2}" stroke-linecap="round" opacity=".9">${m}</path>`;
  });
  return { svg: svgOut, center: path(0, 1) };
}

/* ═══════════════════════ HERO: THE STELLAR ENGINE ═══════════════════════ */
function hero() {
  const W = 1200, H = 560, cx = 600, cy = 1560, r = 1226;
  const sx = 780, sy = f(limbY(cx, cy, r, sx)); // star sits exactly on the limb
  const wm = wordmark("wm"), ws = 1.18, wx = f(600 - (wm.width * ws) / 2), wy = 112;
  const rs = ribbonSet(sx, sy, W, (x) => limbY(cx, cy, r, x), 1, [[0, 70, 46, 0.4, 22], [34, 132, 28, 0.42, 18], [-22, 36, 18, 0.42, 26], [58, 190, 12, 0.4, 20], [-54, -26, 10, 0.38, 24]]);
  const ribbons = rs.svg;
  const trail = rs.center;
  const tail = [[170, 0.12, 5], [100, 0.32, 3.6], [34, 0.95, 2.6]].map(([len, op, w]) => `<path d="${trail}" pathLength="1000" fill="none" stroke="${T.t1}" stroke-opacity="${op}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${len} 3000" stroke-dashoffset="${len}"><animate attributeName="stroke-dashoffset" values="${len};${len - 1250}" dur="9s" begin="1.5s" repeatCount="indefinite"/></path>`).join("");
  // planet surface geometry (meridians + parallels), clipped to the disc
  let geo = "";
  [200, 420, 700].forEach((rx) => (geo += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${r}" fill="none" stroke="${T.line}" stroke-width="1" opacity=".5"/>`));
  [140, 300, 520].forEach((dy) => (geo += `<ellipse cx="${cx}" cy="${cy - r + dy}" rx="${Math.sqrt(r * r - (r - dy) ** 2)}" ry="${dy * 0.16}" fill="none" stroke="${T.line}" stroke-width="1" opacity=".45"/>`));
  const body = `
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.bg}"/><stop offset=".7" stop-color="${T.s1}"/><stop offset="1" stop-color="#0E1522"/></linearGradient>
  ${blur("b60", 60)}${blur("b16", 16)}${blur("b6", 6)}${blur("b3", 3)}
  ${aur("a0", 0, 1200, 1200, 22)}${aur("a1", 0, 1200, -900, 26)}${aur("a2", 0, 1200, 1200, 12)}
  <radialGradient id="core"><stop offset="0" stop-color="#fff"/><stop offset=".1" stop-color="#EAF3FF" stop-opacity=".95"/><stop offset=".3" stop-color="${T.blue}" stop-opacity=".42"/><stop offset=".65" stop-color="${T.purple}" stop-opacity=".12"/><stop offset="1" stop-color="${T.purple}" stop-opacity="0"/></radialGradient>
  <linearGradient id="streak" x1="0" x2="1"><stop offset="0" stop-color="${T.cyan}" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="${T.purple}" stop-opacity="0"/></linearGradient>
  <linearGradient id="ray" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="planet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F1624"/><stop offset=".25" stop-color="${T.s1}"/><stop offset="1" stop-color="${T.bg}"/></linearGradient>
  <radialGradient id="limbGlow" cx=".5" cy="0" r=".5"><stop offset="0" stop-color="${T.blue}" stop-opacity=".5"/><stop offset="1" stop-color="${T.blue}" stop-opacity="0"/></radialGradient>
  ${wm.grad}
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="20"/></clipPath>
  <clipPath id="disc"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<g filter="url(#b60)">
  <ellipse cx="760" cy="330" rx="520" ry="190" fill="${T.blue}" opacity=".2"><animateTransform attributeName="transform" type="translate" values="0 0;30 -8;0 0" dur="34s" repeatCount="indefinite"/></ellipse>
  <ellipse cx="260" cy="250" rx="330" ry="150" fill="${T.purple}" opacity=".17"><animateTransform attributeName="transform" type="translate" values="0 0;-30 10;0 0" dur="40s" repeatCount="indefinite"/></ellipse>
  <ellipse cx="1040" cy="380" rx="240" ry="90" fill="${T.cyan}" opacity=".11"/>
</g>
${starfield(130, W, 340)}
<g transform="translate(${sx} ${sy}) rotate(-9)" fill="none">
  <ellipse rx="250" ry="58" stroke="${T.t3}" stroke-opacity=".5" stroke-dasharray="1.5 7"/>
  <ellipse rx="430" ry="104" stroke="${T.t3}" stroke-opacity=".32" stroke-dasharray="1.5 9"/>
  <ellipse rx="620" ry="150" stroke="${T.line}" stroke-opacity=".9"/>
  <circle r="4" fill="${T.cyan}"><animateMotion dur="46s" repeatCount="indefinite" path="M250 0A250 58 0 1 1 -250 0A250 58 0 1 1 250 0"/></circle>
  <circle r="3" fill="${T.purple}"><animateMotion dur="82s" repeatCount="indefinite" path="M-430 0A430 104 0 1 1 430 0A430 104 0 1 1 -430 0"/></circle>
</g>
<circle cx="${sx}" cy="${sy}" r="150" fill="url(#core)"><animate attributeName="r" values="138;166;138" dur="7s" repeatCount="indefinite"/></circle>
<rect x="${sx - 330}" y="${sy - 1}" width="660" height="2" fill="url(#streak)" opacity=".8"><animate attributeName="opacity" values=".8;.4;.8" dur="7s" repeatCount="indefinite"/></rect>
<rect x="${sx - 1}" y="${sy - 120}" width="2" height="120" fill="url(#ray)" opacity=".55"><animate attributeName="opacity" values=".55;.2;.55" dur="7s" repeatCount="indefinite"/></rect>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#planet)"/>
<g clip-path="url(#disc)">${geo}</g>
<ellipse cx="${sx}" cy="${sy + 6}" rx="520" ry="46" fill="url(#limbGlow)" opacity=".8"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#a0)" stroke-width="7" opacity=".55" filter="url(#b6)"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#a0)" stroke-width="1.6"/>
<g style="mix-blend-mode:screen">${ribbons}</g>
<circle cx="${sx}" cy="${sy}" r="5.2" fill="#fff"/><circle cx="${sx}" cy="${sy}" r="11" fill="#fff" opacity=".35" filter="url(#b3)"/>
${tail}
<g fill="none" stroke="${T.cyan}" stroke-opacity=".5" stroke-width="1.2" stroke-linecap="round"><path d="M30 58V32h26"/><path d="M${W - 30} 58V32h-26"/></g>
${mark(600, 62, 0.44, "a2")}
<g transform="translate(${wx} ${wy}) scale(${ws})" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <g stroke="url(#wm)" stroke-width="15" opacity=".4" filter="url(#b16)">${wm.d}</g>
  <g stroke="url(#wm)" stroke-width="8.5">${wm.d}</g>
</g>
<text x="600" y="276" text-anchor="middle" font-family="${SANS}" font-weight="300" font-size="20" letter-spacing="3" fill="${T.t2}">Building intelligent systems. Engineering digital experiences.</text>
</g>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="19.5" fill="none" stroke="${T.line}" stroke-width="1.5"/>
<path d="M120 .75H1080" stroke="url(#a2)" stroke-width="1.5" opacity=".8"/>`;
  out("identity/hero-banner.svg", svg(W, H, body, "FAIZAAN — a distant star rising over a planetary horizon, wrapped in flowing aurora ribbons"));
}

/* ═══════════════════════ COSMIC FOOTER (mirrors the hero) ═══════════════════════ */
function footer() {
  const W = 1200, H = 420, cx = 600, cy = 1520, r = 1220;
  const sx = 420, sy = f(limbY(cx, cy, r, sx));
  const wm = wordmark("wf"), ws = 0.46, wx = f(600 - (wm.width * ws) / 2);
  const ribbons = ribbonSet(sx, sy, W, (x) => limbY(cx, cy, r, x), -1, [[0, 60, 34, 0.2, 26], [28, 110, 18, 0.26, 22], [-20, 30, 12, 0.28, 28]]).svg;
  const body = `
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${T.s1}"/><stop offset="1" stop-color="${T.bg}"/></linearGradient>
  ${blur("b60", 60)}${blur("b16", 16)}${blur("b6", 6)}${blur("b3", 3)}
  ${aur("a0", 0, 1200, 1200, 26)}${aur("a1", 0, 1200, -900, 30)}
  <radialGradient id="core"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="#EAF3FF" stop-opacity=".9"/><stop offset=".35" stop-color="${T.blue}" stop-opacity=".36"/><stop offset="1" stop-color="${T.purple}" stop-opacity="0"/></radialGradient>
  <linearGradient id="streak" x1="0" x2="1"><stop offset="0" stop-color="${T.cyan}" stop-opacity="0"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="${T.purple}" stop-opacity="0"/></linearGradient>
  <linearGradient id="planet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F1624"/><stop offset=".3" stop-color="${T.s1}"/><stop offset="1" stop-color="${T.bg}"/></linearGradient>
  <radialGradient id="limbGlow" cx=".5" cy="0" r=".5"><stop offset="0" stop-color="${T.blue}" stop-opacity=".45"/><stop offset="1" stop-color="${T.blue}" stop-opacity="0"/></radialGradient>
  ${wm.grad}
  <clipPath id="frame"><rect width="${W}" height="${H}" rx="20"/></clipPath>
</defs>
<g clip-path="url(#frame)">
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<g filter="url(#b60)"><ellipse cx="420" cy="300" rx="420" ry="130" fill="${T.blue}" opacity=".18"/><ellipse cx="900" cy="200" rx="300" ry="120" fill="${T.purple}" opacity=".15"/></g>
${starfield(90, W, 260)}
<g transform="translate(${sx} ${sy}) rotate(9)" fill="none"><ellipse rx="230" ry="52" stroke="${T.t3}" stroke-opacity=".45" stroke-dasharray="1.5 7"/><ellipse rx="420" ry="98" stroke="${T.line}"/><circle r="3.6" fill="${T.cyan}"><animateMotion dur="52s" repeatCount="indefinite" path="M230 0A230 52 0 1 1 -230 0A230 52 0 1 1 230 0"/></circle></g>
<circle cx="${sx}" cy="${sy}" r="120" fill="url(#core)"><animate attributeName="r" values="110;132;110" dur="8s" repeatCount="indefinite"/></circle>
<rect x="${sx - 260}" y="${sy - 1}" width="520" height="2" fill="url(#streak)" opacity=".7"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#planet)"/>
<ellipse cx="${sx}" cy="${sy + 6}" rx="420" ry="40" fill="url(#limbGlow)" opacity=".8"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#a0)" stroke-width="6" opacity=".5" filter="url(#b6)"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#a0)" stroke-width="1.5"/>
<g style="mix-blend-mode:screen">${ribbons}</g>
<circle cx="${sx}" cy="${sy}" r="4.4" fill="#fff"/><circle cx="${sx}" cy="${sy}" r="9" fill="#fff" opacity=".35" filter="url(#b3)"/>
${mark(600, 74, 0.6, "a1")}
<text x="600" y="168" text-anchor="middle" font-family="${SANS}" font-weight="300" font-size="25" letter-spacing="2" fill="${T.t1}">Always building. Always exploring. Beyond the ordinary.</text>
<g transform="translate(${wx} 200) scale(${ws})" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="url(#wf)" stroke-width="15" opacity=".35" filter="url(#b16)">${wm.d}</g><g stroke="url(#wf)" stroke-width="8">${wm.d}</g></g>
</g>
<rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="19.5" fill="none" stroke="${T.line}" stroke-width="1.5"/>`;
  out("artwork/cosmic-footer.svg", svg(W, H, body, "FAIZAAN — Always building. Always exploring. Beyond the ordinary."));
}

/* ═══════════════════════ TAGLINE (typing) ═══════════════════════ */
function tagline() {
  const lines = ["IoT & embedded systems.", "Full-stack web interfaces.", "AI agents & automation.", "Interactive 3D on the web."];
  const W = 640, H = 52, cw = 14, x0 = 36, N = lines.length, Tm = N * 4;
  const r3 = (v) => Math.round(Math.min(1, v) * 1000) / 1000;
  const kt = (a, e) => [0, a, a + 0.32 / N, a + 0.86 / N, e, 1].map(r3).join(";");
  let defs = "", txt = "";
  lines.forEach((l, i) => {
    const w = l.length * cw, a = i / N, e = (i + 1) / N;
    defs += `<clipPath id="c${i}"><rect x="${x0}" y="6" height="40" width="0"><animate attributeName="width" values="0;0;${w};${w};0;0" keyTimes="${kt(a, e)}" dur="${Tm}s" repeatCount="indefinite"/></rect></clipPath>`;
    txt += `<text x="${x0}" y="33" font-family="${MONO}" font-size="22" fill="${T.t1}" textLength="${w}" lengthAdjust="spacingAndGlyphs" clip-path="url(#c${i})">${esc(l)}</text>`;
  });
  const kts = ["0"], vals = [x0];
  lines.forEach((l, i) => { const w = l.length * cw, a = i / N, e = (i + 1) / N; [a, a + 0.32 / N, a + 0.86 / N, e].forEach((t, k) => { kts.push(String(r3(t))); vals.push(k === 1 || k === 2 ? x0 + w : x0); }); });
  kts.push("1"); vals.push(x0);
  const body = `<rect width="${W}" height="${H}" rx="10" fill="${T.s1}" stroke="${T.line}"/>
<text x="14" y="33" font-family="${MONO}" font-size="22" fill="${T.cyan}">›</text>${txt}
<rect y="11" width="2.5" height="30" rx="1.2" fill="${T.cyan}"><animate attributeName="x" values="${vals.join(";")}" keyTimes="${kts.join(";")}" dur="${Tm}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;.45;.5;.95;1" dur="1s" repeatCount="indefinite"/></rect><defs>${defs}</defs>`;
  out("identity/tagline.svg", svg(W, H, body, "IoT and embedded systems. Full-stack web interfaces. AI agents and automation. Interactive 3D on the web."));
}

/* ═══════════════════════ DIVIDER ═══════════════════════ */
function divider() {
  const W = 1000, H = 28;
  const body = `<defs><linearGradient id="d" x1="0" x2="1"><stop offset="0" stop-color="${T.purple}" stop-opacity="0"/><stop offset=".22" stop-color="${T.blue}"/><stop offset=".5" stop-color="${T.cyan}"/><stop offset=".78" stop-color="${T.purple}"/><stop offset="1" stop-color="${T.purple}" stop-opacity="0"/></linearGradient>${blur("b", 3)}</defs>
<rect x="100" y="13.3" width="800" height="1.4" fill="url(#d)" opacity=".7"/>
<rect x="100" y="12" width="800" height="4" fill="url(#d)" opacity=".18" filter="url(#b)"/>
<circle cy="14" r="2.4" fill="#fff" filter="url(#b)"><animate attributeName="cx" values="100;900;100" dur="12s" repeatCount="indefinite"/></circle>
<g transform="translate(500 14)"><circle r="5.5" fill="${T.bg}" stroke="${T.cyan}" stroke-width="1.2"/><circle r="1.8" fill="${T.t1}"/></g>`;
  out("dividers/aurora-divider.svg", svg(W, H, body, ""));
}

/* ═══════════════════════ BUTTONS + CHIPS ═══════════════════════ */
const GL = {
  github: `<path transform="translate(-12 -12) scale(.9)" fill="${T.t1}" stroke="none" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>`,
  repo: `<path d="M-7 -8h12a2.5 2.5 0 0 1 2.5 2.5v12.5h-12a2.5 2.5 0 0 0 -2.5 2.5z M-7 9a2.5 2.5 0 0 1 2.5 -2.5h12" fill="none" stroke="${T.cyan}" stroke-width="1.8" stroke-linejoin="round"/>`,
  live: `<circle r="8" fill="none" stroke="${T.cyan}" stroke-width="1.8"/><ellipse rx="3.6" ry="8" fill="none" stroke="${T.cyan}" stroke-width="1.4"/><path d="M-8 0h16" stroke="${T.cyan}" stroke-width="1.4"/>`,
  link: `<g fill="none" stroke="${T.cyan}" stroke-width="1.8" stroke-linecap="round"><path d="M-3 3l6 -6"/><path d="M-1 -6l2 -2a4.5 4.5 0 0 1 6.4 6.4l-2 2"/><path d="M1 6l-2 2a4.5 4.5 0 0 1 -6.4 -6.4l2 -2"/></g>`,
  spark: `<path d="M0 -9C1 -3 3 -1 9 0C3 1 1 3 0 9C-1 3 -3 1 -9 0C-3 -1 -1 -3 0 -9Z" fill="${T.purple}"/>`,
  esp: `<g fill="none" stroke="${T.blue}" stroke-width="1.8" stroke-linecap="round"><rect x="-6" y="-6" width="12" height="12" rx="2"/><path d="M-3 -10v4M3 -10v4M-3 6v4M3 6v4M-10 -3h4M-10 3h4M6 -3h4M6 3h4"/></g>`,
  axes: `<g fill="none" stroke="${T.purple}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M0 8V-8M-8 0h16M-3 -5l3 -3 3 3M5 -3l3 3 -3 3"/></g>`,
  bars: `<g fill="${T.cyan}"><rect x="-8" y="0" width="4" height="8" rx="1"/><rect x="-2" y="-6" width="4" height="14" rx="1"/><rect x="4" y="-2" width="4" height="10" rx="1"/></g>`,
  r3f: `<g fill="none" stroke="${T.blue}" stroke-width="1.7" stroke-linejoin="round"><path d="M0 -9L8 -4.5V4.5L0 9L-8 4.5V-4.5Z"/><path d="M0 0V9M0 0L8 -4.5M0 0L-8 -4.5"/></g>`,
  motion: `<g fill="none" stroke="${T.purple}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M-7 8V-8l14 0M-7 0h9"/></g>`,
  gsap: `<g fill="none" stroke="${T.cyan}" stroke-width="1.8" stroke-linecap="round"><path d="M-8 4C-4 -10 4 -10 8 4"/><circle cx="-8" cy="4" r="1.6" fill="${T.cyan}"/><circle cx="8" cy="4" r="1.6" fill="${T.cyan}"/></g>`,
  store: `<g fill="none" stroke="${T.blue}" stroke-width="1.8" stroke-linejoin="round"><ellipse cy="-5" rx="7" ry="3"/><path d="M-7 -5V5c0 1.7 3.1 3 7 3s7 -1.3 7 -3V-5"/></g>`,
};
function button(file, label, glyph) {
  const tl = label.length * 10.6, W = Math.ceil(60 + tl + 28), H = 48;
  const body = `<defs>${aur("h", 0, W, W, 8)}</defs>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="${T.s1}"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="none" stroke="${T.line}" stroke-width="1.2"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="12" fill="none" stroke="url(#h)" stroke-width="1.2" opacity=".5"/>
<g transform="translate(30 24)">${glyph}</g>
<text x="54" y="29.5" font-family="${SANS}" font-weight="600" font-size="13" letter-spacing="1.8" fill="${T.t1}" textLength="${tl}" lengthAdjust="spacing">${label}</text>`;
  out(`ui/${file}`, svg(W, H, body, label));
}
function chip(file, label, glyph) {
  const tl = label.length * 8.6, W = Math.ceil(46 + tl + 18), H = 48;
  const body = `<rect width="${W}" height="${H}" rx="11" fill="${T.s3}"/>
<g transform="translate(25 24)">${glyph}</g>
<text x="44" y="29.5" font-family="${MONO}" font-weight="600" font-size="13" fill="${T.t1}" textLength="${tl}" lengthAdjust="spacingAndGlyphs">${esc(label)}</text>`;
  out(`ui/${file}`, svg(W, H, body, label));
}

/* ═══════════════════════ PROJECT SHOWCASES ═══════════════════════ */
const emblem = {
  voltguard: `<g><g fill="none" stroke="${T.cyan}">${[0, 1, 2].map((i) => `<circle r="14" stroke-width="1.1" opacity="0"><animate attributeName="r" values="14;58" dur="3.6s" begin="${i * 1.2}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".55;0" dur="3.6s" begin="${i * 1.2}s" repeatCount="indefinite"/></circle>`).join("")}</g><path d="M0 -36L28 -24V4C28 23 13 34 0 40C-13 34 -28 23 -28 4V-24Z" fill="${T.cyan}" fill-opacity=".08" stroke="${T.cyan}" stroke-width="1.8"/><path d="M5 -18L-9 4H0L-5 22L11 -4H2Z" fill="${T.t1}"><animate attributeName="opacity" values="1;.45;1" dur="2.2s" repeatCount="indefinite"/></path></g>`,
  kisan: `<g><path d="M-52 22h104" stroke="${T.t3}" stroke-width="1.2" stroke-dasharray="2 6"/><rect x="34" y="-6" width="22" height="28" rx="3" fill="none" stroke="${T.cyan}" stroke-width="1.8"/><path d="M45 -6v-14" stroke="${T.cyan}" stroke-width="1.8"/><circle cx="45" cy="-24" r="3.6" fill="${T.t1}"><animate attributeName="opacity" values="1;.25;1" dur="1.6s" repeatCount="indefinite"/></circle>${[0, 1, 2, 3, 4].map((i) => `<circle cy="14" r="5.5" fill="${[T.cyan, T.blue, T.purple, T.cyan, T.blue][i]}"><animate attributeName="cx" values="-54;30" dur="7s" begin="${-i * 1.4}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="7s" begin="${-i * 1.4}s" repeatCount="indefinite"/></circle>`).join("")}<path d="M-30 -8c0 -22 14 -34 14 -34 0 0 14 12 14 34zM-16 -8v-34" fill="none" stroke="${T.cyan}" stroke-opacity=".8" stroke-width="1.8" stroke-linecap="round"/></g>`,
  world: `<g><circle r="14" fill="${T.purple}" fill-opacity=".25" stroke="${T.purple}" stroke-width="1.8"/><circle r="5" fill="${T.t1}"><animate attributeName="r" values="4.5;7;4.5" dur="3s" repeatCount="indefinite"/></circle>${[[56, 20, 0, T.cyan, 7], [42, 36, 60, T.blue, 10], [30, 50, -35, T.purple, 13]].map(([rx, ry, rot, col, d]) => `<g transform="rotate(${rot})"><ellipse rx="${rx}" ry="${ry}" fill="none" stroke="${col}" stroke-opacity=".5"/><circle r="4" fill="${col}"><animateMotion dur="${d}s" repeatCount="indefinite" path="M${rx} 0A${rx} ${ry} 0 1 1 ${-rx} 0A${rx} ${ry} 0 1 1 ${rx} 0"/></circle></g>`).join("")}</g>`,
  next: `<g><rect x="-50" y="-34" width="100" height="70" rx="7" fill="none" stroke="${T.blue}" stroke-width="1.8"/><path d="M-50 -18h100" stroke="${T.blue}" stroke-width="1.4"/><g fill="${T.t3}"><circle cx="-41" cy="-26" r="2"/><circle cx="-34" cy="-26" r="2"/><circle cx="-27" cy="-26" r="2"/></g>${[0, 1, 2].map((i) => `<rect x="-40" y="${-8 + i * 14}" height="6" rx="3" width="20" fill="${[T.cyan, T.purple, T.blue][i]}" opacity=".85"><animate attributeName="width" values="20;${68 - i * 12};20" dur="${3 + i}s" repeatCount="indefinite"/></rect>`).join("")}</g>`,
  desk: `<g><path d="M-30 4v-12a30 30 0 0 1 60 0v12" fill="none" stroke="${T.cyan}" stroke-width="2.2" stroke-linecap="round"/><rect x="-38" y="-2" width="12" height="22" rx="5" fill="${T.s1}" stroke="${T.cyan}" stroke-width="1.8"/><rect x="26" y="-2" width="12" height="22" rx="5" fill="${T.s1}" stroke="${T.cyan}" stroke-width="1.8"/><path d="M32 20q0 14-22 14" fill="none" stroke="${T.t3}" stroke-width="1.6" stroke-linecap="round"/><circle cx="8" cy="34" r="3.4" fill="${T.t1}"/>${[0, 1, 2].map((i) => `<rect x="-22" y="${-22 + i * 11}" width="${[44, 34, 24][i]}" height="5" rx="2.5" fill="${[T.purple, T.blue, T.cyan][i]}" opacity=".85"><animate attributeName="opacity" values=".85;.35;.85" dur="2.4s" begin="${-i * 0.7}s" repeatCount="indefinite"/></rect>`).join("")}</g>`,
  agent: `<g><circle r="12" fill="${T.cyan}" fill-opacity=".14" stroke="${T.cyan}" stroke-width="1.8"><animate attributeName="r" values="11;14;11" dur="3s" repeatCount="indefinite"/></circle>${[[-46, -26], [46, -26], [-46, 28], [46, 28]].map(([x, y], i) => `<path d="M0 0L${x} ${y}" stroke="${T.t3}" stroke-opacity=".6"/><circle cx="${x}" cy="${y}" r="7" fill="${T.s1}" stroke="${[T.purple, T.blue, T.blue, T.purple][i]}" stroke-width="1.8"/><circle r="2.8" fill="${T.cyan}"><animateMotion dur="${2.4 + i * 0.5}s" repeatCount="indefinite" path="M0 0L${x} ${y}"/></circle>`).join("")}</g>`,
};
const shot = (name) => (existsSync(`assets/shots/${name}.jpg`) ? readFileSync(`assets/shots/${name}.jpg`).toString("base64") : null);
const chipsRow = (stack, y) => { let x = 28, s = ""; for (const t of stack) { const w = t.length * 8 + 24; s += `<rect x="${f(x)}" y="${y}" width="${f(w)}" height="26" rx="13" fill="${T.s2}" stroke="${T.line}"/><text x="${f(x + w / 2)}" y="${y + 17.5}" text-anchor="middle" font-family="${MONO}" font-size="12" fill="${T.t2}">${esc(t)}</text>`; x += w + 8; } return s; };
const frame = (W, H, id) => `<defs>${aur(id, 0, W, W, 10)}<linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${T.s2}"/><stop offset="1" stop-color="${T.s1}"/></linearGradient></defs><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="url(#face)"/><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="none" stroke="${T.line}" stroke-width="1.4"/><path d="M40 1H${W - 40}" stroke="url(#${id})" stroke-width="1.4" opacity=".85"/>`;
const statusTag = (x, y, text) => `<g transform="translate(${x} ${y})"><rect x="${-(text.length * 8.6 + 34)}" y="-14" width="${text.length * 8.6 + 34}" height="22" rx="11" fill="${T.bg}" fill-opacity=".72" stroke="${T.cyan}" stroke-opacity=".45"/><circle cx="${-(text.length * 8.6 + 20)}" cy="-3" r="3" fill="${T.cyan}"><animate attributeName="opacity" values="1;.3;1" dur="2s" repeatCount="indefinite"/></circle><text x="-10" y="1" text-anchor="end" font-family="${MONO}" font-size="11" letter-spacing="1.5" fill="${T.cyan}">${text}</text></g>`;

function flagship(file, p) {
  const W = 560, H = 496, img = shot(p.shot);
  const media = img
    ? `<clipPath id="m"><rect x="24" y="24" width="512" height="236" rx="12"/></clipPath><g clip-path="url(#m)"><rect x="24" y="24" width="512" height="236" fill="${T.bg}"/><image x="24" y="24" width="512" height="236" preserveAspectRatio="xMidYMin slice" xlink:href="data:image/jpeg;base64,${img}"/><rect x="24" y="24" width="512" height="236" fill="url(#fade)"/></g><rect x="24.5" y="24.5" width="511" height="235" rx="11.5" fill="none" stroke="${T.line}"/>`
    : `<rect x="24" y="24" width="512" height="236" rx="12" fill="${T.bg}" stroke="${T.line}"/><g transform="translate(280 142) scale(1.5)">${p.emblem}</g>`;
  const body = `${frame(W, H, "ha")}<defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".6" stop-color="${T.bg}" stop-opacity="0"/><stop offset="1" stop-color="${T.bg}" stop-opacity=".75"/></linearGradient></defs>
${media}${p.status ? statusTag(520, 52, p.status) : ""}
<text x="28" y="296" font-family="${MONO}" font-size="11" letter-spacing="3.5" fill="${T.t3}">${p.index} · FLAGSHIP PROJECT</text>
<text x="28" y="330" font-family="${SANS}" font-weight="700" font-size="28" fill="${T.t1}">${esc(p.name)}</text>
${p.lines.map((l, k) => `<text x="28" y="${358 + k * 21}" font-family="${SANS}" font-size="15" fill="${T.t2}">${esc(l)}</text>`).join("")}
${chipsRow(p.stack, 416)}
<text x="28" y="468" font-family="${MONO}" font-size="12" letter-spacing="2.5" fill="${T.cyan}">VIEW REPOSITORY →</text>`;
  out(`projects/${file}`, svg(W, H, body, `${p.name}: ${p.lines.join(" ")}`));
}
function compact(file, p) {
  const W = 560, H = 246, img = shot(p.shot);
  const mx = 340, my = 34, mw = 192, mh = 126;
  const media = img
    ? `<clipPath id="m"><rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="10"/></clipPath><g clip-path="url(#m)"><rect x="${mx}" y="${my}" width="${mw}" height="${mh}" fill="${T.bg}"/><image x="${mx}" y="${my}" width="${mw}" height="${mh}" preserveAspectRatio="xMidYMin slice" xlink:href="data:image/jpeg;base64,${img}"/></g><rect x="${mx + .5}" y="${my + .5}" width="${mw - 1}" height="${mh - 1}" rx="9.5" fill="none" stroke="${T.line}"/>`
    : `<rect x="${mx}" y="${my}" width="${mw}" height="${mh}" rx="10" fill="${T.bg}" stroke="${T.line}"/><g transform="translate(${mx + mw / 2} ${my + mh / 2})">${p.emblem}</g>`;
  const body = `${frame(W, H, "ha")}${media}${p.status ? statusTag(mx + mw - 8, my + 22, p.status) : ""}
<text x="28" y="50" font-family="${MONO}" font-size="11" letter-spacing="2" fill="${T.t3}">${p.index}</text>
<text x="28" y="86" font-family="${SANS}" font-weight="700" font-size="25" fill="${T.t1}">${esc(p.name)}</text>
${p.lines.map((l, k) => `<text x="28" y="${114 + k * 21}" font-family="${SANS}" font-size="15" fill="${T.t2}">${esc(l)}</text>`).join("")}
${chipsRow(p.stack, 174)}
<text x="28" y="224" font-family="${MONO}" font-size="12" letter-spacing="2.5" fill="${T.cyan}">VIEW REPOSITORY →</text>`;
  out(`projects/${file}`, svg(W, H, body, `${p.name}: ${p.lines.join(" ")}`));
}

/* ═══════════════════════ BUILD ═══════════════════════ */
hero(); footer(); tagline(); divider();
button("button-github.svg", "GITHUB", GL.github);
button("button-repositories.svg", "REPOSITORIES", GL.repo);
button("button-voltguard-live.svg", "VOLTGUARD LIVE", GL.live);
chip("chip-langchain.svg", "LangChain", GL.link);
chip("chip-gemini.svg", "Gemini", GL.spark);
chip("chip-esp32.svg", "ESP32", GL.esp);
chip("chip-mpu6050.svg", "MPU6050", GL.axes);
chip("chip-r3f.svg", "React Three Fiber", GL.r3f);
chip("chip-framer-motion.svg", "Framer Motion", GL.motion);
chip("chip-gsap.svg", "GSAP", GL.gsap);
chip("chip-zustand.svg", "Zustand", GL.store);
chip("chip-recharts.svg", "Recharts", GL.bars);

flagship("voltguard.svg", { index: "01", name: "VOLTGUARD", status: "LIVE DEMO", shot: "voltguard", emblem: emblem.voltguard, lines: ["IoT-based EV anti-theft intelligence system: ESP32 edge", "telemetry, MPU6050 motion sensing and a real-time", "cybersecurity command center."], stack: ["ESP32", "React", "TypeScript", "Three.js", "Recharts"] });
compact("kisansetu.svg", { index: "02", name: "KisanSetu", emblem: emblem.kisan, lines: ["Farmer procurement and queue", "management platform.", "SIH 2026 prototype."], stack: ["Next.js", "TypeScript", "Zustand", "Recharts"] });
compact("portfolio-world.svg", { index: "03", name: "3D Portfolio World", emblem: emblem.world, lines: ["Scrolling flies a camera through", "connected 3D zones. Everything is", "procedural, with no model files."], stack: ["React", "three.js", "R3F", "Vite"] });
compact("divi-clinics.svg", { index: "04", name: "DIVI Speciality Clinics", status: "LIVE", shot: "divi", emblem: emblem.next, lines: ["Clinic website prototype,", "deployed on Vercel."], stack: ["HTML", "CSS", "JavaScript"] });
compact("divi-clinic-app.svg", { index: "05", name: "DIVI Clinic App", emblem: emblem.next, lines: ["Next.js clinic application", "written in TypeScript."], stack: ["Next.js", "TypeScript", "Tailwind"] });
compact("airtel-care.svg", { index: "07", name: "Airtel Care Desk", emblem: emblem.desk, lines: ["Offline care and retention pipeline", "on synthetic telecom data: SQL,", "stats, a churn model, a care console."], stack: ["Python", "SQLite", "Streamlit"] });
compact("langchain-agent.svg", { index: "06", name: "LangChain Agent API", emblem: emblem.agent, lines: ["Tool-calling agent served over", "FastAPI and LangServe, powered", "by Google Gemini."], stack: ["Python", "LangChain", "FastAPI"] });
