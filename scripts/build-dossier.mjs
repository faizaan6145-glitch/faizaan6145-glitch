// Builds the static "case file" themed profile assets (cream paper, black ink, red accent) into assets/dossier/.
// Patrick Jane images are read from assets/jane/photos/ and embedded as data URIs. No dependencies.
// Run: node scripts/build-dossier.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const OUT = "assets/dossier";
mkdirSync(OUT, { recursive: true });

const K = { paper: "#ebe8de", ink: "#0c0c0c", red: "#e4191d", dim: "#6f6b60", soft: "#cfcabc", white: "#fbfaf6" };
const DISPLAY = "'Arial Black','Helvetica Neue',Impact,Arial,sans-serif";
const MONO = "'Courier New',Consolas,Menlo,monospace";
const uri = (f) => `data:image/jpeg;base64,${readFileSync(`assets/jane/photos/${f}`).toString("base64")}`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const mono = (x, y, t, { size = 10, fill = K.ink, weight = 700, anchor = "start", ls = 1 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" letter-spacing="${ls}" fill="${fill}">${esc(t)}</text>`;
const disp = (x, y, t, { size = 18, fill = K.ink, anchor = "start", ls = 0 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${DISPLAY}" font-weight="900" font-size="${size}" letter-spacing="${ls}" fill="${fill}">${esc(t)}</text>`;

const W = 860;
const doc = (name, h, label, body, { bg = true } = {}) =>
  writeFileSync(`${OUT}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>
<defs><filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .05  0 0 0 .22 0"/></filter></defs>
${bg ? `<rect width="${W}" height="${h}" fill="${K.paper}"/><rect width="${W}" height="${h}" filter="url(#grain)" opacity=".55"/>` : ""}
${body}
${bg ? `<rect x="1" y="1" width="${W - 2}" height="${h - 2}" fill="none" stroke="${K.ink}" stroke-width="2"/>` : ""}
</svg>\n`);

const barcode = (x, y, w, h, seed = 3) => {
  let out = "", cx = x, i = seed;
  while (cx < x + w) {
    i = (i * 37 + 11) % 97;
    const bw = 1 + (i % 4), gap = 1 + ((i >> 2) % 3);
    out += `<rect x="${cx}" y="${y}" width="${bw}" height="${h}" fill="${K.ink}"/>`;
    cx += bw + gap;
  }
  return out;
};
const header = (num, title, right) => `<rect x="0" y="0" width="64" height="40" fill="${K.red}"/>${disp(32, 27, num, { size: 17, fill: K.white, anchor: "middle" })}
${disp(80, 27, title, { size: 17, ls: 1 })}${mono(W - 16, 25, right, { size: 8.5, fill: K.dim, anchor: "end", ls: 1.2 })}
<rect x="0" y="40" width="${W}" height="2" fill="${K.ink}"/>`;

// ── 1. title card ───────────────────────────────────────────────
{
  const H = 252, L = 920;
  const msg = "SHIPPING END TO END /// BUILT IN PUBLIC /// FULL-STACK /// IOT AND EMBEDDED /// AGENTIC AI /// 3D ON THE WEB /// ";
  const tick = [0, 1].map((k) => `<text x="${k * L}" y="0" textLength="${L - 10}" lengthAdjust="spacing" font-family="${MONO}" font-size="11" font-weight="700" fill="${K.white}">${msg}</text>`).join("");
  doc("header", H, "FAIZAAN — full-stack developer, IoT, agentic AI and 3D on the web", `
<rect x="0" y="34" width="${W}" height="1.5" fill="${K.ink}"/>
${mono(16, 22, "[ UNIT / FZN-26 ]", { size: 9, ls: 1.4 })}${mono(250, 22, "PROFILE.README", { size: 9, fill: K.dim, ls: 1.4 })}${mono(470, 22, "REV 2026.12", { size: 9, fill: K.dim, ls: 1.4 })}
<rect x="${W - 168}" y="14" width="9" height="9" fill="${K.red}"><animate attributeName="opacity" values="1;.25;1" dur="1.6s" repeatCount="indefinite"/></rect>${mono(W - 152, 22, "STATUS: SHIPPING", { size: 9, ls: 1.4 })}
<text x="26" y="150" textLength="${W - 90}" lengthAdjust="spacingAndGlyphs" font-family="${DISPLAY}" font-weight="900" font-size="132" fill="${K.ink}">FAIZAAN</text>
<circle cx="${W - 30}" cy="62" r="11" fill="none" stroke="${K.red}" stroke-width="2"/>${mono(W - 30, 66.5, "R", { size: 12, fill: K.red, anchor: "middle", ls: 0 })}
<rect x="0" y="164" width="${W}" height="26" fill="${K.red}"/>
<clipPath id="tk"><rect x="0" y="164" width="${W}" height="26"/></clipPath>
<g clip-path="url(#tk)"><g transform="translate(0 182)"><g><animateTransform attributeName="transform" type="translate" from="0 0" to="-${L} 0" dur="26s" repeatCount="indefinite"/>${tick}</g></g></g>
<rect x="0" y="190" width="${W}" height="2" fill="${K.ink}"/>
${[["01 / ROLE", "FULL-STACK DEVELOPER", 0], ["02 / STACK", "REACT · NEXT · PYTHON · FASTAPI", 205], ["03 / FOCUS", "IOT · AI AGENTS · 3D WEB", 450]].map(([a, b, x]) => `${mono(x + 16, 212, a, { size: 8.5, fill: K.red, ls: 1.3 })}${mono(x + 16, 232, b, { size: 10.5, ls: 0.8 })}${x ? `<rect x="${x}" y="192" width="1.5" height="58" fill="${K.ink}"/>` : ""}`).join("")}
<rect x="690" y="192" width="1.5" height="58" fill="${K.ink}"/>
${barcode(708, 204, 128, 30)}`);
}

// ── 2. link chips ───────────────────────────────────────────────
const chipSvg = (name, text, tri = true) => {
  const w = Math.round(text.length * 9.2 + 58), h = 34;
  writeFileSync(`${OUT}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${text}"><title>${text}</title>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="${K.paper}" stroke="${K.ink}" stroke-width="2"/>
<rect x="1" y="1" width="30" height="${h - 2}" fill="${K.red}"/><path d="M10 ${h / 2 + 6}L16 ${h / 2 - 7}L22 ${h / 2 + 6}Z" fill="${K.white}"/>
<text x="${w / 2 + 14}" y="${h / 2 + 4}" text-anchor="middle" font-family="${MONO}" font-size="12" font-weight="700" letter-spacing="2.2" fill="${K.ink}">${text}</text>
</svg>\n`);
};
chipSvg("btn-github", "GITHUB");
chipSvg("btn-repos", "REPOSITORIES");
chipSvg("btn-voltguard", "VOLTGUARD LIVE");

// ── 3. hero photo (collage) ─────────────────────────────────────
{
  const iw = 836, ih = Math.round((836 * 414) / 735), pad = 12, H = pad + ih + 44;
  doc("hero-photo", H, "The Mentalist collage: Patrick Jane with the Red John smiley and an evidence wall", `
<image href="${uri("collage.jpg")}" xlink:href="${uri("collage.jpg")}" x="${pad}" y="${pad}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>
<rect x="${pad}" y="${pad}" width="${iw}" height="${ih}" fill="none" stroke="${K.ink}" stroke-width="2"/>
<rect x="0" y="${pad + ih + 10}" width="${W}" height="2" fill="${K.ink}"/>
${mono(pad + 2, pad + ih + 32, "PLATE 00", { size: 9, fill: K.red, ls: 1.6 })}${mono(pad + 84, pad + ih + 32, "THE OBSERVER'S WALL /// CASE FILE FZN-26", { size: 9, ls: 1.6 })}
${mono(W - pad - 2, pad + ih + 32, "DISPOSITION: OBSERVANT", { size: 9, fill: K.dim, anchor: "end", ls: 1.6 })}`);
}

// ── 4. dossier ──────────────────────────────────────────────────
{
  const rows = [["NAME", "FAIZAAN"], ["ROLE", "FULL-STACK DEVELOPER"], ["BUILDS", "PRODUCTS END TO END"], ["SHIPS WITH", "REACT · NEXT · PYTHON · FASTAPI"], ["FOCUS", "IOT SECURITY · AI AGENTS · 3D WEB"], ["STATUS", "BUILDING IN PUBLIC"]];
  const rh = 48, top = 42, H = top + rows.length * rh + 2;
  const r = rows.map(([a, b], i) => {
    const y = top + i * rh;
    return `<rect x="0" y="${y + rh - 1}" width="540" height="1" fill="${K.soft}"/>${mono(16, y + 29, a, { size: 9.5, fill: K.dim, ls: 1.5 })}
<text x="${16 + a.length * 9.6 + 4}" y="${y + 29}" font-family="${MONO}" font-size="9" fill="${K.dim}">${"· ".repeat(Math.max(2, Math.floor((150 - a.length * 9.6) / 9)))}</text>
${i === 5 ? `<rect x="168" y="${y + 19}" width="10" height="10" fill="${K.red}"/>${mono(186, y + 29, b, { size: 11.5, ls: 1 })}` : mono(168, y + 29, b, { size: 11.5, ls: 1 })}`;
  }).join("");
  const plate = (x, f, tag, cap, alt) => `<image href="${uri(f)}" xlink:href="${uri(f)}" x="${x}" y="${top + 16}" width="140" height="140" preserveAspectRatio="xMidYMid slice"/>
<rect x="${x}" y="${top + 16}" width="140" height="140" fill="none" stroke="${K.ink}" stroke-width="2"/>${mono(x, top + 176, tag, { size: 8.5, fill: K.red, ls: 1.4 })}${mono(x, top + 190, cap, { size: 8, fill: K.dim, ls: 1 })}`;
  doc("dossier", H, "Dossier: Faizaan, full-stack developer, with portraits of Patrick Jane", `${header("01", "DOSSIER", "FILE NO. FZN-26-001 /// CLASSIFICATION: PUBLIC")}
<rect x="540" y="42" width="2" height="${H - 44}" fill="${K.ink}"/>
${r}
${plate(558, "pop-art.jpg", "PLATE A", "DISPOSITION: OBSERVANT")}${plate(712, "anime.jpg", "PLATE B", "EXHIBIT: RED JOHN")}
<g transform="rotate(-6 700 ${top + 250})"><rect x="600" y="${top + 224}" width="200" height="40" fill="none" stroke="${K.red}" stroke-width="3"/>${disp(700, top + 252, "CASE OPEN", { size: 20, fill: K.red, anchor: "middle", ls: 3 })}</g>`);
}

// ── 5. inventory ────────────────────────────────────────────────
{
  const cols = [
    ["A", "LANGUAGES", [["PYTHON", 1], ["JAVASCRIPT", 1], ["TYPESCRIPT", 1], ["HTML", 1], ["CSS", 1]]],
    ["B", "WEB / 3D", [["REACT", 1], ["NEXT.JS", 1], ["VITE", 1], ["THREE.JS", 1], ["TAILWIND", 0], ["ASTRO", 0], ["GSAP", 0]]],
    ["C", "BACK / AI", [["FASTAPI", 1], ["LANGCHAIN", 1], ["LANGSERVE", 1], ["GEMINI", 1]]],
    ["D", "HARDWARE / OPS", [["ESP32", 1], ["MPU6050", 1], ["GIT", 1], ["GITHUB", 1], ["VERCEL", 1]]],
  ];
  const cw = W / 4, top = 42, hh = 34, rh = 30, rowsN = 7, H = top + hh + rowsN * rh + 44;
  const units = cols.reduce((s, c) => s + c[2].length, 0);
  let body = header("02", "INVENTORY", `${units} UNITS LOGGED /// REV 2026.12`);
  cols.forEach(([id, title, items], c) => {
    const x = c * cw;
    if (c) body += `<rect x="${x}" y="${top}" width="1.5" height="${hh + rowsN * rh}" fill="${K.ink}"/>`;
    body += `<rect x="${x + 14}" y="${top + 9}" width="16" height="16" fill="${K.red}"/>${mono(x + 22, top + 21, id, { size: 10, fill: K.white, anchor: "middle", ls: 0 })}${mono(x + 38, top + 21, title, { size: 9.5, ls: 1.4 })}
<rect x="${x}" y="${top + hh - 1}" width="${cw}" height="1.5" fill="${K.ink}"/>`;
    items.forEach(([n, on], i) => {
      const y = top + hh + i * rh;
      body += `<rect x="${x + 12}" y="${y + rh - 1}" width="${cw - 24}" height="1" fill="${K.soft}"/>${mono(x + 14, y + 20, `${id}-0${i + 1}`, { size: 8, fill: K.dim, ls: 1 })}${mono(x + 58, y + 20, n, { size: 10.5, ls: 1 })}
<rect x="${x + cw - 28}" y="${y + 9}" width="11" height="11" fill="${on ? K.red : "none"}" stroke="${on ? K.red : K.ink}" stroke-width="1.5"/>`;
    });
  });
  const ly = top + hh + rowsN * rh;
  body += `<rect x="0" y="${ly}" width="${W}" height="2" fill="${K.ink}"/><rect x="16" y="${ly + 17}" width="11" height="11" fill="${K.red}"/>${mono(34, ly + 27, "SHIPPED IN A PROJECT", { size: 8.5, fill: K.dim, ls: 1.4 })}
<rect x="190" y="${ly + 17}" width="11" height="11" fill="none" stroke="${K.ink}" stroke-width="1.5"/>${mono(208, ly + 27, "IN ROTATION", { size: 8.5, fill: K.dim, ls: 1.4 })}${mono(W - 16, ly + 27, ">>> ALWAYS EXPANDING", { size: 8.5, fill: K.red, anchor: "end", ls: 1.4 })}`;
  doc("inventory", H, "Inventory of languages, web and 3D tools, back-end and AI tools, hardware and ops", body);
}

// ── 6. quote ────────────────────────────────────────────────────
{
  const H = 110;
  doc("quote", H, "“I'm not a psychic. I just pay attention.” — Patrick Jane, The Mentalist", `
<rect x="0" y="0" width="12" height="${H}" fill="${K.red}"/>
${disp(40, 52, "“I’M NOT A PSYCHIC. I JUST PAY ATTENTION.”", { size: 22 })}
${mono(40, 74, "PATRICK JANE /// THE MENTALIST", { size: 9, fill: K.red, ls: 2 })}
${mono(40, 96, "Same rule applies to hardware: read the sensor before you blame the code.", { size: 10, fill: K.dim, ls: 0.4, weight: 400 })}
<g transform="translate(790 55)" fill="none" stroke="${K.red}" stroke-linecap="round"><circle r="36" stroke-width="5"/><circle cx="-13" cy="-9" r="4" fill="${K.red}" stroke="none"/><circle cx="13" cy="-9" r="4" fill="${K.red}" stroke="none"/><path d="M-18 8q18 15 36 0" stroke-width="5"/></g>`);
}

// ── 7. poster + contact ─────────────────────────────────────────
{
  const iw = 836, ih = Math.round((836 * 410) / 735), pad = 12, H = pad + ih + pad;
  doc("poster", H, "The Mentalist poster: people lie, because the truth is harder to face", `
<image href="${uri("poster.jpg")}" xlink:href="${uri("poster.jpg")}" x="${pad}" y="${pad}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>
<rect x="${pad}" y="${pad}" width="${iw}" height="${ih}" fill="none" stroke="${K.ink}" stroke-width="2"/>`);
}
{
  const H = 150;
  doc("contact", H, "Contact: no forms, just say hi", `${header("04", "CONTACT", "OPEN CHANNEL /// REPLIES FAST")}
${disp(40, 96, "NO FORMS.", { size: 30 })}${disp(40, 130, "JUST SAY HI.", { size: 30, fill: K.red })}
<path d="M360 108c60-30 120-30 188-4" fill="none" stroke="${K.ink}" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="2 7"/>
<path d="M538 92l16 10-18 8" fill="none" stroke="${K.ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
${mono(600, 100, "PICK A CHANNEL BELOW", { size: 9.5, fill: K.dim, ls: 1.6 })}${mono(600, 116, "///  RESPONSE: OBSERVANT", { size: 9.5, fill: K.red, ls: 1.6 })}`);
}
{
  const H = 56;
  doc("footer", H, "© Faizaan — always paying attention", `<rect x="0" y="0" width="${W}" height="${H}" fill="${K.ink}"/>
${mono(20, 34, "© 2026 FAIZAAN /// ALWAYS PAYING ATTENTION", { size: 10, fill: K.paper, ls: 2 })}
<g fill="${K.paper}"><rect x="680" y="14" width="1" height="0"/></g>${barcode(700, 14, 140, 28, 5).replaceAll(K.ink, K.paper)}`, { bg: false });
}
console.log("wrote assets/dossier/*.svg");
