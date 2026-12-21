// Frames the supplied Patrick Jane images into README-ready SVGs (images embedded as data URIs).
// Source JPEGs live in assets/jane/photos/. Run: node scripts/build-photos.mjs
import { readFileSync, writeFileSync } from "node:fs";

const P = "assets/jane/photos";
const OUT = "assets/jane";
const C = { bg: "#0a0c10", card: "#0c0e13", red: "#d4232b", redDim: "#a31c23", t1: "#ecebe8", t3: "#6b7280", edge: "#2a1316" };
const SERIF = "Georgia,'Times New Roman','Noto Serif',serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const uri = (f) => `data:image/jpeg;base64,${readFileSync(`${P}/${f}`).toString("base64")}`;
const svg = (name, w, h, label, body) =>
  writeFileSync(`${OUT}/${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}"><title>${label}</title>\n${body}\n</svg>\n`);
const img = (f, x, y, w, h, extra = "") => `<image href="${uri(f)}" xlink:href="${uri(f)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" ${extra}/>`;

// Hero: collage (735x414 → 860x484, same 1.775 ratio so nothing is cropped)
svg("hero", 860, 484, "The Mentalist collage: Patrick Jane in a three-piece suit with the Red John smiley and evidence wall", `<defs>
  <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".8" stop-color="${C.bg}" stop-opacity="0"/><stop offset="1" stop-color="${C.bg}" stop-opacity=".55"/></linearGradient>
</defs>
${img("collage.jpg", 0, 0, 860, 484)}
<rect width="860" height="484" fill="url(#fade)"/>
<rect x=".5" y=".5" width="859" height="483" fill="none" stroke="${C.edge}"/>
<rect x="0" y="481" width="860" height="3" fill="${C.red}"/>`);

// Name strip under the hero
svg("title", 860, 112, "FAIZAAN: observe, analyze, build", `<text x="430" y="62" text-anchor="middle" font-family="${SERIF}" font-size="46" letter-spacing="14" fill="${C.t1}">FAIZAAN</text>
<rect x="400" y="78" width="60" height="2" fill="${C.red}"/>
<text x="430" y="102" text-anchor="middle" font-family="${MONO}" font-size="11" letter-spacing="5" fill="${C.redDim}">OBSERVE · ANALYZE · BUILD</text>`);

// About: pop-art portrait (square) with an exhibit caption
svg("about-photo", 320, 360, "Pop-art portrait of Patrick Jane in sunglasses on a red background", `<rect width="320" height="360" fill="${C.card}"/>
${img("pop-art.jpg", 0, 0, 320, 320)}
<rect x=".5" y=".5" width="319" height="359" fill="none" stroke="${C.edge}"/>
<rect x="0" y="320" width="320" height="2" fill="${C.red}"/>
<text x="16" y="346" font-family="${MONO}" font-size="9.5" letter-spacing="3" fill="${C.redDim}">EXHIBIT A</text>
<text x="304" y="346" text-anchor="end" font-family="${MONO}" font-size="9.5" letter-spacing="3" fill="${C.t3}">THE OBSERVER</text>`);

// Poster (735x410 → 860x480)
svg("poster", 860, 480, "The Mentalist poster: people lie, because the truth is harder to face", `${img("poster.jpg", 0, 0, 860, 480)}
<rect x=".5" y=".5" width="859" height="479" fill="none" stroke="${C.edge}"/>
<rect x="0" y="477" width="860" height="3" fill="${C.red}"/>`);

// Footer badge: anime portrait cropped to a circle (face + Red John smiley), red ring, caption
{
  const cx = 430, cy = 112, r = 96, scale = 0.37, srcCx = 340, srcCy = 250;
  const w = 736 * scale, x = cx - srcCx * scale, y = cy - srcCy * scale;
  svg("footer", 860, 280, "Anime portrait of Patrick Jane beside the Red John smiley. © Faizaan", `<defs><clipPath id="c"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath></defs>
<circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="none" stroke="${C.redDim}" stroke-width="1" stroke-dasharray="2 6"/>
<g clip-path="url(#c)"><rect x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" fill="#fff"/>
<image href="${uri("anime.jpg")}" xlink:href="${uri("anime.jpg")}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}"/></g>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.red}" stroke-width="3"/>
<text x="430" y="250" text-anchor="middle" font-family="${MONO}" font-size="10" letter-spacing="3" fill="${C.t3}">© FAIZAAN · ALWAYS PAYING ATTENTION</text>`);
}
console.log("wrote photo frames");
