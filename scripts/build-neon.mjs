// Builds the static "siren" themed profile assets (near-black, electric blue, red, white) into assets/neon/.
// Patrick Jane images are read from assets/jane/photos/ and embedded as data URIs. No dependencies.
// Run: node scripts/build-neon.mjs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const OUT = "assets/neon";
mkdirSync(OUT, { recursive: true });

const N = { bg: "#05060c", panel: "#0a0d18", line: "#1a2036", blue: "#2f7bff", blue2: "#5fbaff", red: "#ff2640", red2: "#ff6b7d", white: "#f4f7ff", dim: "#8a93ad", mute: "#566080" };
const SERIF = "Georgia,'Times New Roman','Noto Serif',serif";
const DISPLAY = "'Arial Black','Helvetica Neue',Impact,Arial,sans-serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const W = 860;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const uri = (f) => `data:image/jpeg;base64,${readFileSync(`assets/jane/photos/${f}`).toString("base64")}`;
const mono = (x, y, t, { size = 10, fill = N.dim, weight = 600, anchor = "start", ls = 2 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" letter-spacing="${ls}" fill="${fill}">${esc(t)}</text>`;

// shared defs: animated red→blue gradient, glow filter
const defs = (w = W) => `<defs>
<linearGradient id="rb" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${w}" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${N.red}"/><stop offset=".5" stop-color="${N.blue}"/><stop offset="1" stop-color="${N.blue2}"/><animate attributeName="x1" values="0;${w}" dur="9s" repeatCount="indefinite"/><animate attributeName="x2" values="${w};${w * 2}" dur="9s" repeatCount="indefinite"/></linearGradient>
<linearGradient id="rbv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${N.red}"/><stop offset="1" stop-color="${N.blue}"/></linearGradient>
<linearGradient id="fadeL" x1="0" x2="1"><stop offset="0" stop-color="${N.red}" stop-opacity="0"/><stop offset="1" stop-color="${N.red}"/></linearGradient>
<linearGradient id="fadeR" x1="0" x2="1"><stop offset="0" stop-color="${N.blue}"/><stop offset="1" stop-color="${N.blue}" stop-opacity="0"/></linearGradient>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="glow2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>`;
const svg = (name, w, h, label, body) =>
  writeFileSync(`${OUT}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>\n${defs(w)}\n${body}\n</svg>\n`);
const frame = (x, y, w, h, sw = 3) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="url(#rb)" stroke-width="${sw + 6}" opacity=".4" filter="url(#glow)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="url(#rb)" stroke-width="${sw}"/>`;
const siren = (w, y = 0, h = 5) => `<rect x="0" y="${y}" width="${w / 2}" height="${h}" fill="${N.red}"><animate attributeName="opacity" values="1;.15;1" dur="1.4s" repeatCount="indefinite"/></rect>
<rect x="${w / 2}" y="${y}" width="${w / 2}" height="${h}" fill="${N.blue}"><animate attributeName="opacity" values=".15;1;.15" dur="1.4s" repeatCount="indefinite"/></rect>`;
const bracket = (x, y, s, dx, dy, c) => `<path d="M${x + dx * s} ${y}H${x}V${y + dy * s}" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="square"/>`;

// ── hero: collage in a glowing frame + name ─────────────────────
{
  const px = 14, py = 22, iw = 832, ih = Math.round((832 * 414) / 735), H = py + ih + 150;
  const cy = py + ih + 70;
  const name = (dx, fill) => `<text x="${430 + dx}" y="${cy}" text-anchor="middle" font-family="${DISPLAY}" font-weight="900" font-size="58" letter-spacing="14" fill="${fill}">FAIZAAN</text>`;
  svg("hero", W, H, "FAIZAAN — The Mentalist collage featuring Patrick Jane", `${siren(W, 0, 5)}
<rect x="0" y="0" width="${W}" height="5" fill="${N.white}" opacity="0"/>
<image href="${uri("collage.jpg")}" xlink:href="${uri("collage.jpg")}" x="${px}" y="${py}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>
<rect x="${px}" y="${py}" width="${iw}" height="${ih}" fill="${N.blue}" opacity=".07"/>
${frame(px, py, iw, ih)}
${bracket(px - 8, py - 8, 26, 1, 1, N.red)}${bracket(px + iw + 8, py - 8, 26, -1, 1, N.blue2)}${bracket(px - 8, py + ih + 8, 26, 1, -1, N.blue2)}${bracket(px + iw + 8, py + ih + 8, 26, -1, -1, N.red)}
${name(-3.5, N.red)}${name(3.5, N.blue)}${name(0, N.white)}
${mono(430, cy + 30, "BUILDS  ·  BREAKS  ·  PAYS ATTENTION", { size: 12, fill: N.blue2, anchor: "middle", ls: 5 })}
<text x="430" y="${cy + 58}" text-anchor="middle" font-family="${SERIF}" font-size="16" font-style="italic" fill="${N.dim}">Building intelligent systems. Engineering digital experiences.</text>`);
}

// ── section headings ────────────────────────────────────────────
const heading = (name, kicker, title) => {
  const H = 96, cx = W / 2, tw = title.length * 17, gap = tw / 2 + 36;
  svg(name, W, H, title, `${mono(cx, 30, kicker, { size: 9.5, fill: N.blue2, anchor: "middle", ls: 6 })}
<text x="${cx}" y="68" text-anchor="middle" font-family="${SERIF}" font-size="34" fill="${N.white}">${title}</text>
<rect x="0" y="62" width="${cx - gap}" height="2" fill="url(#fadeL)"/><rect x="${cx + gap}" y="62" width="${cx - gap}" height="2" fill="url(#fadeR)"/>
<circle cx="${cx - gap + 4}" cy="63" r="9" fill="${N.red}" opacity=".6" filter="url(#glow2)"/><circle cx="${cx - gap + 4}" cy="63" r="4" fill="${N.red}"/>
<circle cx="${cx + gap - 4}" cy="63" r="9" fill="${N.blue}" opacity=".7" filter="url(#glow2)"/><circle cx="${cx + gap - 4}" cy="63" r="4" fill="${N.blue2}"/>`);
};
heading("h-about", "ABOUT ME", "Who Am I");
heading("h-traits", "THE METHOD", "How I Work");
heading("h-stack", "THE TOOLKIT", "What I Work With");
heading("h-cases", "THE EVIDENCE ROOM", "Case Files");
heading("h-activity", "LIVE FROM GITHUB", "Telemetry");
heading("h-contact", "CONTACT", "Find Me");

// ── divider ─────────────────────────────────────────────────────
svg("divider", W, 30, "", `<rect x="0" y="14" width="${W / 2 - 20}" height="2" fill="url(#fadeL)"/><rect x="${W / 2 + 20}" y="14" width="${W / 2 - 20}" height="2" fill="url(#fadeR)"/>
<rect x="${W / 2 - 7}" y="8" width="14" height="14" transform="rotate(45 ${W / 2} 15)" fill="none" stroke="url(#rb)" stroke-width="2.4"/>
<rect x="${W / 2 - 3}" y="12" width="6" height="6" transform="rotate(45 ${W / 2} 15)" fill="${N.white}"/>`);

// ── about: pop-art portrait ─────────────────────────────────────
svg("about-photo", 330, 394, "Pop-art portrait of Patrick Jane in sunglasses on a red background", `<rect x="0" y="0" width="330" height="394" rx="6" fill="${N.panel}"/>
<image href="${uri("pop-art.jpg")}" xlink:href="${uri("pop-art.jpg")}" x="14" y="14" width="302" height="302" preserveAspectRatio="xMidYMid slice"/>
<rect x="14" y="14" width="302" height="302" fill="${N.blue}" opacity=".06"/>
${frame(14, 14, 302, 302, 3)}
${bracket(6, 6, 22, 1, 1, N.white)}${bracket(324, 6, 22, -1, 1, N.white)}${bracket(6, 388, 22, 1, -1, N.white)}${bracket(324, 388, 22, -1, -1, N.white)}
<circle cx="30" cy="351" r="9" fill="${N.red}" opacity=".6" filter="url(#glow2)"/><circle cx="30" cy="351" r="4.5" fill="${N.red}"><animate attributeName="opacity" values="1;.2;1" dur="1.4s" repeatCount="indefinite"/></circle>
${mono(46, 355, "EXHIBIT A", { size: 10.5, fill: N.white, ls: 3 })}${mono(310, 355, "THE OBSERVER", { size: 10.5, fill: N.blue2, anchor: "end", ls: 3 })}
<rect x="30" y="368" width="270" height="1.5" fill="url(#rb)"/>`);

// ── quote ───────────────────────────────────────────────────────
svg("quote", W, 128, "“I'm not a psychic. I just pay attention.” — Patrick Jane, The Mentalist", `<rect x=".5" y=".5" width="${W - 1}" height="127" rx="6" fill="${N.panel}" stroke="${N.line}"/>
<rect x="0" y="0" width="7" height="128" rx="3" fill="url(#rbv)"/>
<text x="38" y="92" font-family="${SERIF}" font-size="110" fill="${N.red}" opacity=".22">“</text>
<text x="64" y="58" font-family="${SERIF}" font-size="27" font-style="italic" fill="${N.white}">I’m not a psychic. I just pay attention.</text>
${mono(66, 82, "PATRICK JANE  ·  THE MENTALIST", { size: 10, fill: N.blue2, ls: 3.5 })}
${mono(66, 106, "Same rule applies to hardware: read the sensor before you blame the code.", { size: 11, fill: N.dim, weight: 400, ls: 0.3 })}
<g transform="translate(790 64)"><circle r="38" fill="none" stroke="url(#rb)" stroke-width="9" opacity=".4" filter="url(#glow2)"/><circle r="38" fill="none" stroke="url(#rb)" stroke-width="4"/>
<circle cx="-13" cy="-9" r="4.5" fill="${N.red}"/><circle cx="13" cy="-9" r="4.5" fill="${N.blue2}"/><path d="M-19 9q19 16 38 0" fill="none" stroke="${N.white}" stroke-width="4" stroke-linecap="round"/></g>`);

// ── stack category tags ─────────────────────────────────────────
[["tag-lang", "LANGUAGES", N.red], ["tag-web", "FRONTEND AND 3D", N.blue2], ["tag-ai", "BACKEND AND AI", N.red], ["tag-hw", "EMBEDDED AND PLATFORMS", N.blue2]].forEach(([n, t, c]) => {
  const w = t.length * 9.5 + 40, x = (W - w) / 2;
  svg(n, W, 38, t, `<rect x="0" y="18" width="${x - 12}" height="1.5" fill="url(#fadeL)" opacity=".8"/><rect x="${x + w + 12}" y="18" width="${W - x - w - 12}" height="1.5" fill="url(#fadeR)" opacity=".8"/>
<rect x="${x}" y="5" width="${w}" height="28" rx="14" fill="${N.panel}" stroke="${c}" stroke-width="1.5"/>${mono(W / 2, 24, t, { size: 10.5, fill: c, anchor: "middle", ls: 3.5, weight: 700 })}`);
});

// ── poster ──────────────────────────────────────────────────────
{
  const iw = 832, ih = Math.round((832 * 410) / 735), H = ih + 44;
  svg("poster", W, H, "The Mentalist poster: people lie, because the truth is harder to face", `<image href="${uri("poster.jpg")}" xlink:href="${uri("poster.jpg")}" x="14" y="22" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>
${frame(14, 22, iw, ih)}
${bracket(6, 14, 24, 1, 1, N.white)}${bracket(854, 14, 24, -1, 1, N.white)}${bracket(6, H - 14, 24, 1, -1, N.white)}${bracket(854, H - 14, 24, -1, -1, N.white)}`);
}

// ── contact headline ────────────────────────────────────────────
svg("contact", W, 150, "No forms. Just say hi.", `<defs><linearGradient id="tx" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="520" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${N.red}"/><stop offset="1" stop-color="${N.blue2}"/><animate attributeName="x1" values="0;520" dur="6s" repeatCount="indefinite"/><animate attributeName="x2" values="520;1040" dur="6s" repeatCount="indefinite"/></linearGradient></defs>
<text x="430" y="62" text-anchor="middle" font-family="${DISPLAY}" font-weight="900" font-size="44" letter-spacing="4" fill="${N.white}">NO FORMS.</text>
<text x="430" y="122" text-anchor="middle" font-family="${DISPLAY}" font-weight="900" font-size="44" letter-spacing="4" fill="url(#tx)">JUST SAY HI.</text>`);

// ── buttons ─────────────────────────────────────────────────────
const button = (name, text, kind) => {
  const w = Math.round(text.length * 10.4 + 70), h = 44;
  const fill = kind === "blue" ? "url(#b)" : kind === "red" ? "url(#r)" : N.panel;
  const stroke = kind === "ghost" ? N.white : "none";
  const glow = kind === "blue" ? N.blue : kind === "red" ? N.red : N.white;
  writeFileSync(`${OUT}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h + 12}" width="${w}" height="${h + 12}" role="img" aria-label="${text}"><title>${text}</title>
<defs><linearGradient id="b" x1="0" x2="1"><stop offset="0" stop-color="#2f7bff"/><stop offset="1" stop-color="#5fbaff"/></linearGradient><linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="#ff2640"/><stop offset="1" stop-color="#ff6b7d"/></linearGradient><filter id="g" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="7"/></filter></defs>
<rect x="6" y="12" width="${w - 12}" height="${h - 8}" rx="${h / 2}" fill="${glow}" opacity="${kind === "ghost" ? ".18" : ".55"}" filter="url(#g)"/>
<rect x="3" y="6" width="${w - 6}" height="${h - 4}" rx="${(h - 4) / 2}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
<text x="${w / 2}" y="${6 + (h - 4) / 2 + 4.5}" text-anchor="middle" font-family="${MONO}" font-size="13" font-weight="800" letter-spacing="3" fill="${kind === "ghost" ? N.white : "#05060c"}">${text}</text></svg>\n`);
};
button("btn-github", "GITHUB", "blue");
button("btn-repos", "REPOSITORIES", "ghost");
button("btn-voltguard", "VOLTGUARD LIVE", "red");

// ── footer: siren, anime badge, signature ───────────────────────
{
  const cx = 430, cy = 120, r = 82, scale = 0.31, sx = 340, sy = 250, w = 736 * scale;
  svg("footer", W, 300, "Anime portrait of Patrick Jane beside the Red John smiley. © Faizaan", `<defs><clipPath id="c"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>
<circle cx="${cx}" cy="${cy}" r="${r + 8}" fill="none" stroke="url(#rb)" stroke-width="10" opacity=".45" filter="url(#glow)"/>
<g clip-path="url(#c)"><rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" fill="#fff"/><image href="${uri("anime.jpg")}" xlink:href="${uri("anime.jpg")}" x="${(cx - sx * scale).toFixed(1)}" y="${(cy - sy * scale).toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}"/></g>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="url(#rb)" stroke-width="4"/>
${mono(cx, 242, "© 2026 FAIZAAN  ·  ALWAYS PAYING ATTENTION", { size: 10.5, fill: N.dim, anchor: "middle", ls: 4 })}
${siren(W, 281, 5)}`);
}

console.log("wrote assets/neon/*.svg");
