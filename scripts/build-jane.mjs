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

console.log("wrote assets/jane/*.svg");
