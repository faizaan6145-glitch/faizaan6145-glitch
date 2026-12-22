// assets/case/h-*.svg : the six section headings, one family, six treatments that follow the story.
//   node scripts/case/headings.mjs [outDir = assets/case] [only = h-about,h-stack,...]
//
// One rule for the family: every title is Anton (the page's display face), the typewriter only ever speaks as a kicker, and a kicker
// exists only where it says something the title does not (LIVE FROM GITHUB, THE EVIDENCE ROOM). "ABOUT ME / Who Am I" said the same
// thing twice, which is what a landing page does, so it is gone from the other four. Six strips, six different anatomies:
//
//   h-about     Who Am I                         cream sheet. One strip of red tape, lettered, laid across it; nothing else.
//   h-traits    How I Work                       manila stock. The title and nothing else (the quote card above already has the red underline).
//   h-stack     What I Work With                 black crate lid. The title is stencilled (bridges), printed off-register in red.
//   h-cases     Case Files / THE EVIDENCE ROOM   cream sheet. The back edge of a manila folder with its tab, the kicker typed on the tab.
//   h-activity  Telemetry / LIVE FROM GITHUB     black desk. Ruled lines like a ledger header; the title on a taped paper label, ticked in red.
//   h-contact   Find Me                          kraft envelope. A memo slip taped on at the RIGHT, so it points at the memo that follows.
//
// Each strip is coloured against the blocks it sits between, and against the heading before it:
//   hero (black)            h-about    cream   prose (page)
//   quote (black desk)      h-traits   manila  traits (cream board)
//   traits (cream board)    h-stack    black   stack (black board)
//   stack (black board)     h-cases    cream   case cards (black desk)
//   links (page)            h-activity black   telemetry (cream sheet on a black desk)
//   poster (black desk)     h-contact  kraft   contact (memo on a black desk)
// so the page goes cream, manila, black, cream, black, kraft, and no strip melts into the block above it. (h-stack and h-activity do sit
// on the same black as the desk below them: there the strip is the lid's label, and the title reads as belonging to what follows.)
// Text starts at x = 48 (h-contact: ends at x = 812, the other margin). Every figure that must be read is outlined type (type.mjs);
// nothing here is live text. Strip heights run 108 to 130 px on purpose: neighbours never share a silhouette.
// Budget: each file under 15 KB. Three things keep it there: a local quantized grain tile (1.9 KB instead of paperBg's 6.7 KB, see
// grainQ), kickers outlined at prec 0 (integer pixels: reads as ink spread on a typewriter, 30 % fewer bytes), and titles written once
// into <defs> and drawn with <use> (an off-register copy or a dropout layer is 60 bytes).
// The paper tooth tile is turned a different angle on every strip (rot), so the 48 px repeat never runs the same way twice.
// Deterministic: seeded rng only.
import { svgDoc, writeSvg } from "../lib/svg.mjs";
import { INK, W } from "../lib/tokens.mjs";
import { makeRnd, range, jitter } from "../lib/rng.mjs";
import { tape, shadowDefs } from "../lib/paper.mjs";
import { textPath, measure, bbox, metrics } from "../lib/type.mjs";
import { typedLine } from "../lib/typed.mjs";
import { scrawlCheck, inkFilter } from "../lib/hand.mjs";
import { encodePng, pngDataUri } from "../lib/png.mjs";
import { poly } from "../lib/geom.mjs";

const OUTDIR = process.argv[2] || "assets/case";
const ONLY = process.argv[3] ? process.argv[3].split(",") : null;
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const X0 = 48, X1 = 812; // the left and right edges of the text column

// ── paper ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Value noise on a wrapping lattice (same maths as png.mjs grainTile, copied because that one is not exported).
function valueNoise(size, n, rnd) {
  const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd();
  const out = new Float32Array(size * size), cell = size / n;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = g[(y0 % n) * n + (x0 % n)], b = g[(y0 % n) * n + ((x0 + 1) % n)], c = g[((y0 + 1) % n) * n + (x0 % n)], d = g[((y0 + 1) % n) * n + ((x0 + 1) % n)];
    out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  return out;
}
// Paper tooth as a raster tile, alpha quantized to a few steps (the eye cannot tell, deflate can) and the pattern turned `rot` degrees
// so the repeat never lines up with the strip (or with the strip above it: every heading passes its own angle). 1.9 KB instead of 6.7 KB.
function grainQ(id, { seed = "paper", size = 48, dark = 0.11, light = 0.09, levels = 3, rot = 9 } = {}) {
  const rnd = makeRnd("gq:" + seed);
  const fine = valueNoise(size, size, rnd), mid = valueNoise(size, size / 4, rnd), broad = valueNoise(size, size / 8, rnd);
  const px = new Uint8Array(size * size * 2);
  for (let i = 0; i < fine.length; i++) {
    const v = (fine[i] - 0.5) + (mid[i] - 0.5) * 0.4 + (broad[i] - 0.5) * 0.2, t = Math.max(-1, Math.min(1, v * 1.5));
    const q = Math.round(Math.abs(t) * levels) / levels;
    px[i * 2] = t >= 0 ? 255 : 0; px[i * 2 + 1] = Math.round(255 * q * (t >= 0 ? light : dark));
  }
  return `<pattern id="${id}-grain" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})"><image width="${size}" height="${size}" href="${pngDataUri(encodePng(size, size, 2, px))}"/></pattern>`;
}
// Same recipe as paper.mjs paperBg (flat colour, slow mottling, aged edges, tooth) with the cheaper tile and clean numbers.
function paper({ id, h, fill = INK.paper, lo = INK.paperLo, hi = INK.paperHi, seed, mottle = 0.55, vignette = 0.5, dark, light, blobs, rot }) {
  const rnd = makeRnd("bg:" + seed);
  const defs = `${grainQ(id, { seed, dark, light, rot })}
<radialGradient id="${id}-lt"><stop offset="0" stop-color="${hi}" stop-opacity=".9"/><stop offset="1" stop-color="${hi}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-dk"><stop offset="0" stop-color="${lo}" stop-opacity=".95"/><stop offset="1" stop-color="${lo}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-vg" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="${lo}" stop-opacity="0"/><stop offset="1" stop-color="${lo}" stop-opacity="${r2(0.9 * vignette)}"/></radialGradient>`;
  let m = "";
  const n = blobs ?? Math.round(5 + (W * h) / 90000);
  for (let i = 0; i < n; i++) {
    const lightB = i % 2 === 0, rx = range(rnd, 0.18, 0.4) * W, ry = range(rnd, 0.25, 0.7) * h;
    m += `<ellipse cx="${r1(rnd() * W)}" cy="${r1(rnd() * h)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="url(#${id}-${lightB ? "lt" : "dk"})" opacity="${r2((lightB ? 0.55 : 0.5) * mottle)}"/>`;
  }
  const body = `<rect width="${W}" height="${h}" fill="${fill}"/>${m}<rect width="${W}" height="${h}" fill="url(#${id}-vg)"/><rect width="${W}" height="${h}" fill="url(#${id}-grain)"/>`;
  return { defs, body };
}
const DESK = "#161311";
const cream = (id, h, seed, o = {}) => paper({ id, h, seed, ...o });
const desk = (id, h, seed, o = {}) => paper({ id, h, seed, fill: DESK, hi: "#2b2622", lo: "#080706", mottle: 0.9, vignette: 0.95, ...o });
const kraft = (id, h, seed, o = {}) => paper({ id, h, seed, fill: INK.kraft, hi: "#dcc08a", lo: INK.kraftLo, mottle: 0.8, vignette: 0.6, ...o });

// Ink dropout: a sparse RGBA tile of paper-coloured specks laid over printed type, so the ink looks pressed into paper tooth.
function speck(id, { seed, color, size = 64, n = 40, rot = 17, a0 = 120 }) {
  const rnd = makeRnd("sp:" + seed), [R, G, B] = hexRgb(color), px = new Uint8Array(size * size * 4);
  const put = (x, y, a) => { const i = ((((y % size) + size) % size) * size + (((x % size) + size) % size)) * 4; px[i] = R; px[i + 1] = G; px[i + 2] = B; px[i + 3] = Math.max(px[i + 3], Math.round(a)); };
  for (let k = 0; k < n; k++) {
    const x = Math.floor(rnd() * size), y = Math.floor(rnd() * size), a = a0 + rnd() * (255 - a0);
    put(x, y, a); if (rnd() < 0.5) put(x + 1, y, a * 0.75); if (rnd() < 0.3) put(x, y + 1, a * 0.75);
  }
  return `<pattern id="${id}-sp" width="${size}" height="${size}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})"><image width="${size}" height="${size}" href="${pngDataUri(encodePng(size, size, 4, px))}"/></pattern>`;
}

// A strip of tape cut to carry lettering. paper.mjs tape() is made to hold things down: its two sheen streaks sit at 28 % and 62 % of the
// height, straight through anything printed on it (they cut the lower quarter of every letter of an earlier label), and its saw-tooth
// is 3 px whatever the width. Same look, with the streaks and the tooth as options: the streaks hug the edges by default, and the
// tooth scales with the tape, because torn masking tape has a tooth of about a ninth of its width. (shared-lib change not made on
// purpose: paper.mjs belongs to every other asset.) (x, y) is the centre.
function labelTape({ x, y, w, h, rot = 0, seed, fill = INK.red, opacity = 0.96, lines = [0.1, 0.9], tooth = h / 13, bite = h / 24, grain = "" }) {
  const rnd = makeRnd("tape:" + seed), n = Math.max(2, Math.round(h / tooth)), hw = w / 2, hh = h / 2, pts = [];
  const dy = (i) => (i === 0 || i === n ? 0 : jitter(rnd, tooth * 0.16));
  for (let i = 0; i <= n; i++) pts.push([-hw + (i % 2 ? bite : 0) + jitter(rnd, 0.6), -hh + (h * i) / n + dy(i)]);
  for (let i = n; i >= 0; i--) pts.push([hw - (i % 2 ? bite : 0) + jitter(rnd, 0.6), -hh + (h * i) / n + dy(i)]);
  const d = poly(pts);
  const streaks = lines.map((t, i) => `<path d="M${r1(-hw + 8)} ${r1(-hh + h * t)}H${r1(hw - 8 - i * 6)}" stroke="#fff" stroke-opacity=".2" stroke-width="1.2"/>`).join("");
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${rot})"><path d="${d}" transform="translate(1.2 2.2)" fill="#000" opacity=".2"/><path d="${d}" fill="${fill}" fill-opacity="${opacity}"/>${grain ? `<path d="${d}" fill="url(#${grain})"/>` : ""}${streaks}<path d="${d}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".8"/></g>`;
}

// ── type ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
const KS = 26, KT = 100; // kicker: typed bold caps, 26 px, tracked 0.1 em
const typedWidth = (text, size = KS, track = KT) => r1([...text].length * 0.6 * size + ([...text].length - 1) * (track / 1000) * size);
// A typewriter line: one path per character, struck by the shared machine (lib/typed.mjs): every letter keeps its own habit (this E always
// leans, that K always sits low), the line drifts a hair and the ink breathes. `lo` = how light the faintest strike prints, `dy` = the usual
// pixel of slop.
function typed(text, { x, y, size = KS, track = KT, fill, font = "typeBold", prec = 0, lo = 0.84, dy = 1 }) {
  return `<g fill="${fill}">${typedLine(font, text, { x, y, size, track, prec, dy: dy * 0.6, rot: 1, drift: 0.5, light: 1 - lo, breath: 0.04 })}</g>`;
}
// A title is written once into <defs> and drawn with <use>, so an off-register copy or a dropout layer costs 60 bytes, not 2 KB.
const titleDef = (id, font, text, o) => ({
  d: textPath(font, text, { prec: 1, ...o, attrs: `id="${id}"` }),
  w: measure(font, text, { size: o.size, track: o.track ?? 0 }),
  use: (fill, dx = 0, dy = 0) => `<use href="#${id}" fill="${fill}"${dx || dy ? ` transform="translate(${r1(dx)} ${r1(dy)})"` : ""}/>`,
});
// Baseline that puts the capitals of `size` px Anton in the middle of a band of height `h` that starts at y0.
const midBase = (size, h, y0 = 0) => r1(y0 + (h + metrics("anton", size).cap) / 2);

const MANILA = "#d5b87f"; // the lighter folder stock
const pageTitle = (t, k) => (k ? `${k}: ${t}` : t);

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 1. Who Am I : cream sheet, one strip of red tape with the title lettered on it
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function about() {
  const id = "ab", H = 108, T = "Who Am I";
  const bg = cream(id + "p", H, "h-about", { rot: 9 });
  const size = 60, track = -8, padX = 24, th = 78, cy = 55, tilt = -1.4;
  const tw = measure("anton", T, { size, track }), w = tw + padX * 2, cx = X0 - padX + w / 2;
  const base = midBase(size, th, cy - th / 2);
  const t = titleDef(id + "-t", "anton", T, { x: X0, y: base, size, track });
  const strip = labelTape({ x: cx, y: cy, w, h: th, seed: "ab", grain: id + "p-grain" });
  const sp = speck(id, { seed: "ab", color: INK.red, n: 22, a0: 150 });
  // lettered like label-maker tape: cream on red, with the red a hair darker just off the lower right
  const label = `<g transform="rotate(${tilt} ${r1(cx)} ${cy})">${strip}<g opacity=".55">${t.use(INK.redDeep, 1.4, 1.6)}</g>${t.use(INK.paperHi)}${t.use(`url(#${id}-sp)`)}</g>`;
  return { H, defs: bg.defs + sp + t.d, body: `${bg.body}${label}`, title: pageTitle(T) };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 2. How I Work : manila stock, the title and nothing else
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function traits() {
  const id = "tr", H = 122, T = "How I Work";
  const bg = kraft(id + "p", H, "h-traits", { fill: MANILA, rot: 23 });
  const size = 72, t = titleDef(id + "-t", "anton", T, { x: X0 - 2, y: midBase(size, H), size, track: -8 });
  const sp = speck(id, { seed: "tr", color: MANILA, n: 34, a0: 100 });
  return { H, defs: bg.defs + sp + t.d, body: `${bg.body}${t.use(INK.black)}${t.use(`url(#${id}-sp)`)}`, title: pageTitle(T) };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 3. What I Work With : black crate lid, stencilled title
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function stack() {
  const id = "st", H = 114, T = "What I Work With", rnd = makeRnd("h-stack");
  const bg = desk(id + "p", H, "h-stack", { rot: 37 });
  const size = 72, track = 4, base = midBase(size, H) - 1, t = titleDef(id + "-t", "anton", T, { x: X0, y: base, size, track });
  // Stencil bridges, only where a real stencil needs them: through the counter of a and o and the arch of h and k. Never through a W
  // (it turns into VV at 1x). Each one a little different, and thin: the paint filter below roughens their edges like the letters'.
  const m = metrics("anton", size), top = base - m.cap - 6, hh = m.cap + 12;
  let slits = "";
  const slit = (cx, sw) => { slits += `<rect x="${r1(cx - sw / 2)}" y="${r1(top)}" width="${r1(sw)}" height="${r1(hh)}"/>`; };
  [...T].forEach((ch, i) => {
    const pre = measure("anton", T.slice(0, i + 1), { size, track }), adv = measure("anton", ch, { size }), x0 = X0 + pre - adv;
    if (!"haok".includes(ch)) return;
    const bb = bbox("anton", ch, { x: x0, y: base, size });
    slit(bb.x + bb.w / 2 + jitter(rnd, bb.w * 0.05), 3.2 + rnd() * 0.8);
  });
  const mask = `<mask id="${id}-m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"/><g fill="#000">${slits}</g></mask>`;
  const defs = bg.defs + t.d + mask + inkFilter(id + "-f", { scale: 1.3, freq: 0.4, box: [0, 0, W, H] }); // paint soaks into the board: edges a hair rough
  // filter outside, mask inside: the bridges are cut first and the paint filter roughens every edge, theirs included
  const body = `${bg.body}<g filter="url(#${id}-f)"><g mask="url(#${id}-m)">${t.use(INK.red, 2.6, 2.3)}${t.use(INK.paperHi)}</g></g>`;
  return { H, defs, body, title: pageTitle(T) };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 4. THE EVIDENCE ROOM / Case Files : cream sheet, a manila folder's back edge and tab
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function cases() {
  const id = "cs", H = 130, K = "THE EVIDENCE ROOM", T = "Case Files";
  const bg = cream(id + "p", H, "h-cases", { rot: 52 });
  const base = 80, t = titleDef(id + "-t", "anton", T, { x: X0, y: base, size: 72, track: -8 });
  // folder, drawn flat then turned a little so it lies crooked on the desk
  const kw = typedWidth(K), tabW = kw + 56, tabR = 812, tabL = tabR - tabW, edge = 92, tabTop = 54, front = 104, slant = 16;
  const back = poly([[-20, edge], [tabL - slant, edge], [tabL, tabTop], [tabR - slant * 0.2, tabTop], [tabR + slant, edge], [W + 20, edge], [W + 20, H + 20], [-20, H + 20]]);
  const fr = poly([[-20, front], [W + 20, front], [W + 20, H + 20], [-20, H + 20]]);
  const folder = `<g transform="rotate(-0.7 430 ${H})" filter="url(#${id}-sh)"><path d="${back}" fill="${INK.kraft}"/><path d="${back}" fill="url(#${id}p-grain)"/>
<path d="${fr}" fill="#d3b27a"/><path d="${fr}" fill="url(#${id}p-grain)"/>
<path d="M-20 ${front}H${W + 20}" stroke="#000" stroke-opacity=".35" stroke-width="2.4"/><path d="M-20 ${edge + 1}H${r1(tabL - slant)}M${r1(tabR + slant)} ${edge + 1}H${W + 20}" stroke="#fff" stroke-opacity=".3" stroke-width="1.2"/>
${typed(K, { x: tabL + 28, y: tabTop + 27, fill: "#5e080d", lo: 0.92 })}</g>`;
  const sp = speck(id, { seed: "cs", color: INK.paper, n: 34, a0: 100 });
  const defs = bg.defs + sp + t.d + shadowDefs(id + "-sh", { dx: 0, dy: -1, blur: 3, alpha: 0.4 });
  const body = `${bg.body}${t.use(INK.black)}${t.use(`url(#${id}-sp)`)}${folder}`;
  return { H, defs, body, title: pageTitle(T, K) };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 5. LIVE FROM GITHUB / Telemetry : ledger header on the black desk, the title on a taped paper label
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function activity() {
  const id = "ac", H = 126, K = "LIVE FROM GITHUB", T = "Telemetry";
  const bg = desk(id + "p", H, "h-activity", { blobs: 4, rot: 64 });
  const size = 64, track = -8, tw = measure("anton", T, { size, track });
  const L = { x: 28, y: 13, h: 84, tilt: -0.9 }; L.w = X0 - L.x + tw + 62;
  const cx = L.x + L.w / 2, cy = L.y + L.h / 2, base = midBase(size, L.h, L.y);
  const t = titleDef(id + "-t", "anton", T, { x: X0, y: base, size, track });
  const sp = speck(id, { seed: "ac", color: INK.paperHi, n: 30, a0: 110 });
  const kicker = typed(K, { x: X1 - typedWidth(K, KS, 130), y: base, track: 130, fill: INK.paperLo });
  const rules = `<path d="M${X0} 26H${X1}" stroke="${INK.paperLo}" stroke-opacity=".75" stroke-width="3"/><path d="M${X0} 108H${X1}M${X0} 113.5H${X1}" stroke="${INK.paperLo}" stroke-opacity=".5" stroke-width="1.4"/>`;
  const tick = scrawlCheck(X0 + tw + 30, cy + 2, 42, { w: 4.6, fill: INK.red, rough: 0.5, seed: "ac-tick" });
  const label = `<g transform="rotate(${L.tilt} ${r1(cx)} ${r1(cy)})"><g filter="url(#${id}-sh)"><rect x="${L.x}" y="${L.y}" width="${r1(L.w)}" height="${L.h}" fill="${INK.paperHi}"/><rect x="${L.x}" y="${L.y}" width="${r1(L.w)}" height="${L.h}" fill="url(#${id}p-grain)"/></g>
${t.use(INK.black)}${t.use(`url(#${id}-sp)`)}${tick}${tape({ x: L.x + 18, y: L.y - 1, rot: -6, w: 58, h: 18, seed: "ac1", opacity: 0.88 })}</g>`;
  const defs = bg.defs + sp + t.d + shadowDefs(id + "-sh", { dx: 1, dy: 3, blur: 2.5, alpha: 0.5 });
  return { H, defs, body: `${bg.body}${rules}${label}${kicker}`, title: pageTitle(T, K) };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 6. Find Me : kraft envelope, memo slip taped on at the right
// ═════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function contact() {
  const id = "ct", H = 120, T = "Find Me";
  const bg = kraft(id + "p", H, "h-contact", { fill: "#d0b07a", rot: 78 });
  const size = 64, track = -8, tw = measure("anton", T, { size, track }), padX = 24;
  const S = { w: tw + padX * 2, y: 14, h: 90, tilt: 1.2 }; S.x = X1 + 20 - S.w;
  const base = midBase(size, S.h, S.y), t = titleDef(id + "-t", "anton", T, { x: X1 - tw, y: base, size, track });
  const slip = `<g transform="rotate(${S.tilt} ${r1(S.x + S.w / 2)} ${S.y + S.h / 2})" filter="url(#${id}-sh)"><rect x="${r1(S.x)}" y="${S.y}" width="${r1(S.w)}" height="${S.h}" fill="${INK.paperHi}"/><rect x="${r1(S.x)}" y="${S.y}" width="${r1(S.w)}" height="${S.h}" fill="url(#${id}p-grain)"/>
${t.use(INK.black)}</g>`;
  const tapes = tape({ x: S.x + 12, y: S.y - 3, rot: -7, w: 54, h: 18, seed: "ct1" }) + tape({ x: S.x + S.w - 12, y: S.y + 6, rot: 24, w: 58, seed: "ct2" });
  const defs = bg.defs + t.d + shadowDefs(id + "-sh", { dx: 1, dy: 3, blur: 2.5, alpha: 0.4 });
  return { H, defs, body: `${bg.body}${slip}${tapes}`, title: pageTitle(T) };
}

const ALL = [["h-about", about], ["h-traits", traits], ["h-stack", stack], ["h-cases", cases], ["h-activity", activity], ["h-contact", contact]];
for (const [name, build] of ALL) {
  if (ONLY && !ONLY.includes(name)) continue;
  const { H, defs, body, title } = build();
  writeSvg(`${OUTDIR}/${name}.svg`, svgDoc({ w: W, h: H, title, defs, body }));
}
