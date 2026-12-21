// Builds the static "Patrick Jane" themed profile assets into assets/jane/. No dependencies.
// Run: node scripts/build-jane.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const OUT = "assets/jane";
mkdirSync(OUT, { recursive: true });

const C = {
  bg: "#0a0c10", card: "#0c0e13", line: "#1c2029", red: "#d4232b", redDim: "#a31c23", redDeep: "#4a0d10",
  t1: "#ecebe8", t2: "#a3a8b2", t3: "#6b7280", gold: "#e9c46f", goldDark: "#b98a35", skin: "#f3cba8", skinShade: "#dba583",
};
const SERIF = "Georgia,'Times New Roman','Noto Serif',serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const HAND = "'Segoe Script','Bradley Hand','Comic Sans MS','Brush Script MT',cursive";

const svg = (name, w, h, label, body) =>
  writeFileSync(`${OUT}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}"><title>${label}</title>\n${body}\n</svg>\n`);

// ── section headings ─────────────────────────────────────────────
const heading = (name, kicker, title) => {
  const W = 860, H = 104, cx = W / 2;
  const tw = title.length * 15.5;
  const gap = tw / 2 + 34;
  svg(name, W, H, title, `<defs>
  <linearGradient id="l" x1="0" x2="1"><stop offset="0" stop-color="${C.red}" stop-opacity="0"/><stop offset="1" stop-color="${C.red}" stop-opacity=".55"/></linearGradient>
  <linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="${C.red}" stop-opacity=".55"/><stop offset="1" stop-color="${C.red}" stop-opacity="0"/></linearGradient>
</defs>
<g transform="translate(0 30)"><text x="${cx}" y="14" text-anchor="middle" font-family="${MONO}" font-size="9.5" letter-spacing="4.5" fill="${C.redDim}">${kicker}</text>
<text x="${cx}" y="56" text-anchor="middle" font-family="${SERIF}" font-size="30" fill="${C.t1}">${title}</text>
<rect x="0" y="47.5" width="${cx - gap}" height="1" fill="url(#l)"/>
<rect x="${cx + gap}" y="47.5" width="${cx - gap}" height="1" fill="url(#r)"/>
<circle cx="${cx - gap + 8}" cy="48" r="3" fill="${C.red}"/>
<circle cx="${cx + gap - 8}" cy="48" r="3" fill="${C.red}"/></g>`);
};
heading("h-about", "ABOUT ME", "Who Am I");
heading("h-stack", "THE TOOLKIT", "What I Work With");
heading("h-activity", "ACTIVITY", "Contributions");
heading("h-numbers", "THE RECORD", "Numbers");
heading("h-contact", "CONTACT", "Find Me");

// ── divider: hand-drawn red line with x marks ────────────────────
{
  const W = 860, H = 26;
  const pts = [];
  for (let x = 30; x <= W - 30; x += 10) pts.push(`${x},${(13 + Math.sin(x / 23) * 1.6 + Math.sin(x / 7.3) * 0.7).toFixed(2)}`);
  const x = (cx) => `<path d="M${cx - 4} 9L${cx + 4} 17M${cx + 4} 9L${cx - 4} 17" stroke="${C.red}" stroke-width="1.4" stroke-linecap="round"/>`;
  svg("divider", W, H, "", `<defs><linearGradient id="f" x1="0" x2="1"><stop offset="0" stop-color="${C.red}" stop-opacity=".1"/><stop offset=".5" stop-color="${C.red}" stop-opacity=".7"/><stop offset="1" stop-color="${C.red}" stop-opacity=".1"/></linearGradient></defs>
<polyline points="${pts.join(" ")}" fill="none" stroke="url(#f)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
${x(50)}${x(W - 50)}`);
}

// ── chibi Patrick Jane hugging a teacup (About) ──────────────────
{
  const hairCurls = [[78, 62, 20], [104, 48, 22], [134, 44, 22], [162, 54, 21], [183, 76, 18], [64, 88, 17], [76, 108, 13], [186, 104, 14], [92, 70, 18], [150, 66, 18], [120, 62, 20]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#hair)" stroke="${C.goldDark}" stroke-width="1.2"/>`).join("");
  svg("jane-chibi", 380, 330, "Illustration of Patrick Jane, smiling and hugging a giant teacup", `<defs>
  <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8f"/><stop offset="1" stop-color="#d9a94c"/></linearGradient>
  <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f8d6b6"/><stop offset="1" stop-color="#eab994"/></linearGradient>
  <linearGradient id="cup" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a9fb2"/><stop offset=".45" stop-color="#5cc3d3"/><stop offset="1" stop-color="#2f8a9c"/></linearGradient>
  <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="${C.red}" stop-opacity=".22"/><stop offset="1" stop-color="${C.red}" stop-opacity="0"/></radialGradient>
</defs>
<ellipse cx="200" cy="170" rx="190" ry="150" fill="url(#glow)"/>
<ellipse cx="258" cy="312" rx="108" ry="12" fill="#000" opacity=".35"/>
<!-- cup handle + body -->
<path d="M338 200c36-6 46 26 22 48-14 13-34 19-52 18" fill="none" stroke="#3290a3" stroke-width="15" stroke-linecap="round"/>
<path d="M160 188C160 262 196 304 258 304S356 262 356 188Z" fill="url(#cup)"/>
<ellipse cx="258" cy="188" rx="98" ry="26" fill="#5cc3d3"/>
<ellipse cx="258" cy="190" rx="88" ry="20" fill="#1f6677"/>
<ellipse cx="258" cy="194" rx="80" ry="14" fill="#7a3a22" opacity=".9"/>
<path d="M184 232c10 24 30 42 56 50" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="7" stroke-linecap="round"/>
<ellipse cx="258" cy="309" rx="84" ry="9" fill="#2a2e38"/>
<!-- body -->
<path d="M82 196c-30 6-44 34-44 70v28h132v-28c0-34-14-62-44-70Z" fill="#23262f"/>
<path d="M84 196l32 52 32-52Z" fill="#f1eee8"/>
<path d="M108 204l8 14 8-14-8-6Z" fill="${C.redDim}"/><path d="M110 214l6 42 6-42Z" fill="${C.red}"/>
<path d="M96 292V262c0-24 10-40 20-52M136 292V262c0-24-10-40-20-52" fill="none" stroke="#32363f" stroke-width="3"/>
<rect x="64" y="288" width="40" height="14" rx="7" fill="#15171c"/><rect x="128" y="288" width="40" height="14" rx="7" fill="#15171c"/>
<!-- arms hugging cup -->
<path d="M52 232c-4 24 22 40 56 40 26 0 48-8 62-30" fill="none" stroke="#23262f" stroke-width="26" stroke-linecap="round"/>
<ellipse cx="168" cy="226" rx="16" ry="14" fill="url(#skin)"/>
<!-- head -->
<ellipse cx="120" cy="128" rx="60" ry="64" fill="url(#skin)"/>
<ellipse cx="62" cy="136" rx="9" ry="14" fill="#eab994"/><ellipse cx="178" cy="136" rx="9" ry="14" fill="#eab994"/>
${hairCurls}
<path d="M72 112c10-22 38-30 60-22 20 6 34 4 46 20-14-6-28-4-44-8-22-6-46 0-62 10Z" fill="url(#hair)"/>
<!-- face -->
<path d="M86 132c6-8 16-8 22 0M132 132c6-8 16-8 22 0" fill="none" stroke="#3a2619" stroke-width="4.5" stroke-linecap="round"/>
<path d="M84 116c8-6 18-6 26-2M130 114c8-4 18-4 26 2" fill="none" stroke="#a37a34" stroke-width="3.5" stroke-linecap="round"/>
<ellipse cx="88" cy="154" rx="11" ry="7" fill="#f08a7a" opacity=".5"/><ellipse cx="152" cy="154" rx="11" ry="7" fill="#f08a7a" opacity=".5"/>
<path d="M120 138c-3 8-2 12 3 14" fill="none" stroke="#c88f6b" stroke-width="3" stroke-linecap="round"/>
<path d="M92 158c8 30 48 30 58 0Z" fill="#7b2230"/>
<path d="M96 160c10 6 40 6 50 0l-2 8c-14 4-32 4-46 0Z" fill="#fff"/>
<path d="M108 182c8 5 20 5 28-1" fill="none" stroke="#c4566a" stroke-width="3" stroke-linecap="round" opacity=".7"/>
<!-- steam -->
<path d="M230 150c-10-14 10-22 0-38M262 144c-10-14 10-22 0-38M294 150c-10-14 10-22 0-38" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="4" stroke-linecap="round"/>`);
}

// ── banner ───────────────────────────────────────────────────────
{
  const W = 860, H = 300;
  // evidence wall
  const polaroids = [[24, 26, -6], [112, 70, 4], [38, 150, 3], [140, 176, -5], [226, 30, 5], [248, 140, -3], [330, 78, 6], [350, 190, -4], [420, 24, 3], [428, 150, -6]];
  const pol = polaroids.map(([x, y, r], i) => `<g transform="rotate(${r} ${x + 34} ${y + 40})"><rect x="${x}" y="${y}" width="68" height="82" fill="#171116" stroke="#3a1c20"/><rect x="${x + 6}" y="${y + 6}" width="56" height="56" fill="${i % 3 === 0 ? "#2a1013" : "#1b1519"}"/><circle cx="${x + 34}" cy="${y + 34}" r="${8 + (i % 4) * 3}" fill="${C.redDeep}" opacity=".7"/><circle cx="${x + 34}" cy="${y + 3}" r="3" fill="${C.red}"/></g>`).join("");
  const strings = `<path d="M58 29L146 73L72 153L174 179L260 33L282 143L364 81L384 193L454 27L462 153" fill="none" stroke="${C.red}" stroke-width="1.1" opacity=".5"/>`;
  svg("banner", W, H, "FAIZAAN — I just pay attention. An evidence wall and Patrick Jane in a three-piece suit.", `<defs>
  <radialGradient id="glow" cx="640" cy="130" r="300" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#c8281f"/><stop offset=".45" stop-color="#6b1512"/><stop offset="1" stop-color="#0a0c10" stop-opacity="0"/></radialGradient>
  <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="${C.bg}" stop-opacity=".25"/><stop offset=".55" stop-color="${C.bg}" stop-opacity=".92"/><stop offset="1" stop-color="${C.bg}" stop-opacity="0"/></linearGradient>
  <linearGradient id="hair" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8f"/><stop offset="1" stop-color="#c99637"/></linearGradient>
  <linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8d7b8"/><stop offset="1" stop-color="#d89f7c"/></linearGradient>
  <linearGradient id="jacket" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1f222a"/><stop offset="1" stop-color="#101216"/></linearGradient>
  <linearGradient id="vig" x1="0" y1="0" x2="0" y2="1"><stop offset=".7" stop-color="${C.bg}" stop-opacity="0"/><stop offset="1" stop-color="${C.bg}" stop-opacity=".85"/></linearGradient>
  <clipPath id="clip"><rect width="${W}" height="${H}"/></clipPath>
</defs>
<g clip-path="url(#clip)">
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect width="${W}" height="${H}" fill="url(#glow)"/>
<g opacity=".55">${strings}${pol}</g>
<rect width="${W}" height="${H}" fill="url(#fade)"/>
<!-- Jane bust -->
<g transform="translate(0 6)">
  <path d="M470 300c14-46 64-68 118-78h104c54 10 104 32 118 78Z" fill="url(#jacket)"/>
  <path d="M588 224L640 304L692 224Z" fill="#2c2f3a"/>
  <path d="M606 222L640 272L674 222Z" fill="#ece8e0"/>
  <path d="M630 230h20l4 30-14 22-14-22Z" fill="${C.red}"/><path d="M630 230h20l-2 8h-16Z" fill="${C.redDim}"/>
  <path d="M556 226l46-6 26 84-48 6-48-40Z" fill="#191b22" stroke="#2c2f39"/><path d="M724 226l-46-6-26 84 48 6 48-40Z" fill="#191b22" stroke="#2c2f39"/>
  <path d="M608 168v58q32 22 64 0v-58Z" fill="#d89f7c"/>
  <path d="M608 196q32 18 64 0v18q-32 18-64 0Z" fill="#b9805f" opacity=".6"/>
  <ellipse cx="591" cy="142" rx="8" ry="13" fill="#e2ac88"/><ellipse cx="689" cy="142" rx="8" ry="13" fill="#d09874"/>
  <ellipse cx="640" cy="138" rx="49" ry="59" fill="url(#face)"/>
  <path d="M598 160q6 46 42 48q36-2 42-48q-8 30-42 32q-34-2-42-32Z" fill="#b9805f" opacity=".35"/>
  <!-- hair -->
  <path d="M588 134c-8-46 16-76 52-76s60 30 52 76c-4-22-12-34-28-40-16 8-42 8-60-2-12 10-14 24-16 42Z" fill="url(#hair)"/>
  ${[[604, 84, 17], [626, 70, 18], [654, 68, 18], [678, 80, 17], [596, 108, 12], [686, 108, 12], [616, 90, 14], [664, 90, 14], [640, 80, 17]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#hair)" stroke="#b98a35" stroke-opacity=".6"/>`).join("")}
  <!-- features -->
  <path d="M613 126q10-6 20-1M647 125q10-5 20 1" fill="none" stroke="#8a6526" stroke-width="3.2" stroke-linecap="round"/>
  <ellipse cx="623" cy="137" rx="4.2" ry="3.2" fill="#2a1d14"/><ellipse cx="657" cy="137" rx="4.2" ry="3.2" fill="#2a1d14"/>
  <circle cx="624.5" cy="136" r="1.1" fill="#fff"/><circle cx="658.5" cy="136" r="1.1" fill="#fff"/>
  <path d="M640 142q-5 14 2 18" fill="none" stroke="#bd8660" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M621 175q20 9 42-5" fill="none" stroke="#8d3b34" stroke-width="3" stroke-linecap="round"/>
  <path d="M663 170l4-3" stroke="#8d3b34" stroke-width="2.4" stroke-linecap="round"/>
</g>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
<!-- title -->
<text x="52" y="132" font-family="${SERIF}" font-size="62" letter-spacing="10" fill="${C.t1}">FAIZAAN</text>
<rect x="54" y="152" width="64" height="2" fill="${C.red}"/>
<text x="54" y="182" font-family="${MONO}" font-size="12" letter-spacing="4" fill="${C.red}">BUILDS · BREAKS · PAYS ATTENTION</text>
<text x="54" y="214" font-family="${SERIF}" font-size="17" font-style="italic" fill="${C.t2}">Building intelligent systems.</text>
<text x="54" y="238" font-family="${SERIF}" font-size="17" font-style="italic" fill="${C.t2}">Engineering digital experiences.</text>
</g>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="none" stroke="#2a1316"/>`);
}

// ── quote card ───────────────────────────────────────────────────
{
  const W = 860, H = 104;
  svg("quote", W, H, "“I'm not a psychic. I just pay attention.” — Patrick Jane, The Mentalist", `<rect width="${W}" height="${H}" fill="${C.card}"/>
<rect width="3" height="${H}" fill="${C.red}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="none" stroke="${C.line}"/>
<text x="40" y="44" font-family="${SERIF}" font-size="25" font-style="italic" fill="${C.t1}">“I’m not a psychic. I just pay attention.”</text>
<text x="40" y="66" font-family="${MONO}" font-size="9.5" letter-spacing="3" fill="${C.redDim}">PATRICK JANE · THE MENTALIST</text>
<rect x="40" y="76" width="560" height="1" fill="${C.line}"/>
<text x="40" y="94" font-family="${MONO}" font-size="11" fill="${C.t3}">Same rule applies to hardware: read the sensor before you blame the code.</text>
<g transform="translate(756 52)" fill="none" stroke="${C.red}" opacity=".55" stroke-linecap="round">
  <circle r="38" stroke-width="2"/><circle r="30" stroke-width="1" opacity=".6"/>
  <circle cx="-13" cy="-9" r="3.2" fill="${C.red}" stroke="none"/><circle cx="13" cy="-9" r="3.2" fill="${C.red}" stroke="none"/>
  <path d="M-18 8q18 16 36 0" stroke-width="2.4"/>
</g>`);
}

// ── contact: handwritten note + arrow ────────────────────────────
{
  const W = 860, H = 96;
  svg("contact-note", W, H, "No forms, just say hi", `<text x="404" y="38" text-anchor="end" font-family="${HAND}" font-size="22" fill="${C.t1}">no forms,</text>
<text x="420" y="64" text-anchor="end" font-family="${HAND}" font-size="22" fill="${C.t1}">just say hi</text>
<path d="M452 28c40-6 62 10 40 32c-10 10-26 18-40 24" fill="none" stroke="${C.red}" stroke-width="2.2" stroke-linecap="round"/>
<path d="M452 84l12-12M452 84l-2-16" fill="none" stroke="${C.red}" stroke-width="2.2" stroke-linecap="round"/>`);
}

// ── contact buttons ──────────────────────────────────────────────
const button = (name, text, w) => svg(name, w, 40, text, `<rect x=".5" y=".5" width="${w - 1}" height="39" fill="${C.card}" stroke="${C.redDim}"/>
<path d="M${w / 2 - 4} 5l4-3 4 3" fill="none" stroke="${C.red}" stroke-width="1.2"/>
<text x="${w / 2}" y="25" text-anchor="middle" font-family="${MONO}" font-size="11" letter-spacing="3.5" fill="${C.t1}">${text}</text>`);
button("btn-github", "GITHUB", 150);
button("btn-repos", "REPOSITORIES", 170);
button("btn-voltguard", "VOLTGUARD LIVE", 190);

// ── pixel Patrick Jane + footer ──────────────────────────────────
{
  const rows = [
    "....HHHHHH....",
    "...HHHHHHHH...",
    "..HHHHHHHHHH..",
    "..HHSSSSSSHH..",
    "..HSSSSSSSSH..",
    "..HSESSSSESH..",
    "...SSSSSSSS...",
    "...SSSMMSSS...",
    "....SSSSSS....",
    ".....WSSW.....",
    "...JJWWWWJJ...",
    "..JJJWTWWJJJ..",
    "..JJVVTVVJJ...",
    "..SJJVVVVJJS..",
    "..SJJVVVVJJS..",
    "...JVVVVVVJ...",
    "...JJJJJJJJ...",
    "....PPPPPP....",
    "....PP..PP....",
    "....PP..PP....",
    "...BBB..BBB...",
  ];
  const pal = { H: "#e9c46f", S: "#f3cba8", E: "#1a1410", M: "#8d3b34", W: "#ece8e0", T: C.red, J: "#2a2d37", V: "#3a3e4b", P: "#1d2027", B: "#0e0f12" };
  const px = 6, ox = 430 - (14 * px) / 2;
  let g = "";
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") g += `<rect x="${ox + x * px}" y="${34 + y * px}" width="${px}" height="${px}" fill="${pal[ch]}"/>`; }));
  svg("footer", 860, 200, "Pixel-art Patrick Jane. © Faizaan", `${g}
<text x="430" y="190" text-anchor="middle" font-family="${MONO}" font-size="10" letter-spacing="2" fill="${C.t3}">© FAIZAAN · ALWAYS PAYING ATTENTION</text>`);
}

console.log("wrote assets/jane/*.svg");
