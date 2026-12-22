// Paper, tape, pins, halftone and photo grading for the "evidence room" look. Everything returns SVG strings.
// Rule of thumb: nothing here glows. Depth comes from flat shadows, grain and misregistration, like a printed collage.
//
// Typical use:
//   const { defs, body } = paperBg({ id: "p", w: 860, h: 300 });          // opaque cream sheet with tooth, mottling, aged edges
//   svgDoc({ w: 860, h: 300, title, defs: defs + other, body: body + content })
// Every id this file emits starts with the `id` you pass, so several helpers can share one file.
import { INK } from "./tokens.mjs";
import { makeRnd, range, jitter } from "./rng.mjs";
import { grainTile, pngDataUri } from "./png.mjs";
import { clamp, noise1, poly, pt, TAU, rad } from "./geom.mjs";

const r1 = (n) => Math.round(n * 10) / 10;
// Numbers go into the file as text, so a product must not print its last-bit noise (3.2 * .38 is 1.2160000000000002): clean() rounds at
// 4 decimals, far below what a screen can show. Round once and divide once: r1(x) / 10 prints 0.27999999999999997, Math.round(x * 100) / 100 prints 0.28.
const clean = (n) => +n.toFixed(4);

// ---------------------------------------------------------------------------------------------------------------
// Grain: a raster tile in a <pattern>. `fill="url(#<id>-grain)"` on any shape overlays paper tooth.
// ---------------------------------------------------------------------------------------------------------------
export function grainDefs(id, { seed = "paper", size = 72, dark = 0.11, light = 0.09 } = {}) {
  const { png } = grainTile({ seed, size, dark, light });
  return `<pattern id="${id}-grain" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><image width="${size}" height="${size}" href="${pngDataUri(png)}"/></pattern>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Flat paper background, opaque: base colour, slow mottling, aged edges, grain.
//   mottle / vignette: 0..1 strength.  Returns { defs, body } so callers decide where it sits in the stack.
// ---------------------------------------------------------------------------------------------------------------
export function paperBg({ id, w, h, x = 0, y = 0, fill = INK.paper, lo = INK.paperLo, hi = INK.paperHi, seed = "sheet", mottle = 0.55, vignette = 0.5, grain = 1, clip = "" } = {}) {
  const rnd = makeRnd("bg:" + seed);
  const defs = `${grainDefs(id, { seed })}
<radialGradient id="${id}-lt"><stop offset="0" stop-color="${hi}" stop-opacity=".9"/><stop offset="1" stop-color="${hi}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-dk"><stop offset="0" stop-color="${lo}" stop-opacity=".95"/><stop offset="1" stop-color="${lo}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-vg" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="${lo}" stop-opacity="0"/><stop offset="1" stop-color="${lo}" stop-opacity="${r1(0.9 * vignette)}"/></radialGradient>`;
  let m = "";
  const blobs = Math.round(5 + w * h / 90000);
  for (let i = 0; i < blobs; i++) {
    const light = i % 2 === 0, rx = range(rnd, 0.18, 0.4) * w, ry = range(rnd, 0.25, 0.7) * h;
    m += `<ellipse cx="${r1(x + rnd() * w)}" cy="${r1(y + rnd() * h)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="url(#${id}-${light ? "lt" : "dk"})" opacity="${Math.round((light ? 0.55 : 0.5) * mottle * 10 * 10) / 100}"/>`;   // two decimals, same product order as ever so ties round as they always did
  }
  const body = `<g${clip ? ` clip-path="url(#${clip})"` : ""}><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>${m}<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-vg)"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-grain)"${grain === 1 ? "" : ` opacity="${grain}"`}/></g>`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------
// Torn edges. tornEdge() returns jagged points along a side; the rim polygon is inset a little so a pale fibre band shows.
// ---------------------------------------------------------------------------------------------------------------
export function tornEdge(x1, y1, x2, y2, { amp = 4, step = 7, seed = "tear", outward = 1 } = {}) {
  const rnd = makeRnd("tear:" + seed), nz = noise1("tear2:" + seed);
  const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / step)), ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = uy * outward, ny = -ux * outward;
  const out = [], inner = [];
  let bite = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    let d = (nz(t * len / 38) - 0.5) * amp * 1.6 + (rnd() - 0.5) * amp * 0.9;
    if (bite > 0) { d -= amp * 1.1; bite--; } else if (rnd() < 0.05) bite = 1 + Math.floor(rnd() * 2);
    if (i === 0 || i === n) d *= 0.4;
    const jx = i > 0 && i < n ? (rnd() - 0.5) * step * 0.55 : 0, bx = x1 + (x2 - x1) * t + ux * jx, by = y1 + (y2 - y1) * t + uy * jx;
    out.push([bx + nx * d, by + ny * d]);
    inner.push([bx + nx * (d - 1.2 - rnd() * 2.6), by + ny * (d - 1.2 - rnd() * 2.6)]);
  }
  return { out, inner };
}

// A sheet outline with any of its sides torn. Returns { outer, inner } polygon points for the paper and its pale tear rim.
export function sheetOutline({ x, y, w, h, tear = {}, amp = 4, step = 7, seed = "sheet" }) {
  const corners = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], sides = ["top", "right", "bottom", "left"];
  const outer = [], inner = [];
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i], corners[(i + 1) % 4]];
    if (tear[sides[i]]) { const e = tornEdge(a[0], a[1], b[0], b[1], { amp, step, seed: seed + sides[i] }); outer.push(...e.out.slice(0, -1)); inner.push(...e.inner.slice(0, -1)); }
    else { outer.push(a); inner.push(a); }
  }
  return { outer, inner };
}

// ---------------------------------------------------------------------------------------------------------------
// Soft shadows (flat colour, blurred, offset). Apply with filter="url(#<id>)" to a group.
// ---------------------------------------------------------------------------------------------------------------
export function shadowDefs(id, { dx = 0, dy = 4, blur = 3.5, alpha = 0.42, color = "#000" } = {}) {
  return `<filter id="${id}" x="-12%" y="-12%" width="124%" height="130%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${blur}"/><feOffset dx="${dx}" dy="${dy}" result="o"/><feFlood flood-color="${color}" flood-opacity="${alpha}"/><feComposite in2="o" operator="in" result="s"/><feMerge><feMergeNode in="s"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}

// A pinned-on sheet of paper: torn/straight outline, pale rim, mottling and grain, soft shadow. `content` draws in sheet-local
// coordinates (0,0 is the top-left corner of the sheet) and is clipped to the paper.
export function sheet({ id, x, y, w, h, rot = 0, fill = INK.paper, tear = {}, amp = 3.5, seed = "sheet", shadow = true, content = "", mottle = 0.5, vignette = 0.45 }) {
  const o = sheetOutline({ x: 0, y: 0, w, h, tear, amp, seed });
  const bg = paperBg({ id: id + "b", w, h, fill, seed, mottle, vignette, clip: id + "-c" });
  const defs = `${bg.defs}<clipPath id="${id}-c"><path d="${poly(o.inner)}"/></clipPath>${shadow ? shadowDefs(id + "-sh", { dy: 5, blur: 4, alpha: 0.5 }) : ""}`;
  const body = `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot} ${r1(w / 2)} ${r1(h / 2)})` : ""}"${shadow ? ` filter="url(#${id}-sh)"` : ""}><path d="${poly(o.outer)}" fill="${INK.paperHi}"/>${bg.body}<g clip-path="url(#${id}-c)">${content}</g></g>`;
  return { defs, body };
}

// ---------------------------------------------------------------------------------------------------------------
// Masking tape: translucent strip, serrated ends, faint length-wise streaks. (x,y) is the centre.
// ---------------------------------------------------------------------------------------------------------------
export function tape({ x, y, w = 72, h = 22, rot = -6, seed = "tape", fill = "#d9cd9d", opacity = 0.8 } = {}) {
  const rnd = makeRnd("tape:" + seed), tooth = 3.2, n = Math.round(h / tooth), pts = [];
  const hw = w / 2, hh = h / 2;
  for (let i = 0; i <= n; i++) pts.push([-hw + (i % 2 ? 2.4 : 0) + jitter(rnd, 0.5), -hh + (h * i) / n]);       // left serrated end, top->bottom
  for (let i = n; i >= 0; i--) pts.push([hw - (i % 2 ? 2.4 : 0) + jitter(rnd, 0.5), -hh + (h * i) / n]);      // right serrated end, bottom->top
  const streaks = [0.28, 0.62].map((t, i) => `<path d="M${r1(-hw + 6)} ${r1(-hh + h * t)}H${r1(hw - 6 - i * 4)}" stroke="#fff" stroke-opacity=".28" stroke-width="1.2"/>`).join("");
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${rot})"><path d="${poly(pts)}" transform="translate(.8 1.4)" fill="#000" opacity=".16"/><path d="${poly(pts)}" fill="${fill}" fill-opacity="${opacity}"/>${streaks}<path d="${poly(pts)}" fill="none" stroke="#000" stroke-opacity=".12" stroke-width=".8"/></g>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Push-pin seen from above, and a taut red string between two points.
// ---------------------------------------------------------------------------------------------------------------
export function pin({ x, y, r = 7, color = INK.red, edge = INK.redDeep } = {}) {
  return `<g transform="translate(${r1(x)} ${r1(y)})"><ellipse cx="${r1(r * 0.55)}" cy="${r1(r * 0.8)}" rx="${r1(r * 1.15)}" ry="${r1(r * 0.62)}" fill="#000" opacity=".3"/><circle r="${r}" fill="${color}" stroke="${edge}" stroke-width="1.3"/><path d="M${r1(-r * 0.55)} ${r1(-r * 0.1)}A${r1(r * 0.6)} ${r1(r * 0.6)} 0 0 1 ${r1(r * 0.05)} ${r1(-r * 0.6)}" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="${r1(r * 0.2)}" stroke-linecap="round"/></g>`;
}
export function string({ x1, y1, x2, y2, sag = 7, color = INK.red, w = 1.7, seed = "s" } = {}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag, rnd = makeRnd("str:" + seed);
  return `<path d="M${r1(x1)} ${r1(y1 + 1.8)}Q${r1(mx + jitter(rnd, 3))} ${r1(my + 1.8)} ${r1(x2)} ${r1(y2 + 1.8)}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="${w}"/><path d="M${r1(x1)} ${r1(y1)}Q${r1(mx)} ${r1(my)} ${r1(x2)} ${r1(y2)}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Halftone: a rotated dot screen as a <pattern>. Fade it with a mask gradient for printed shading.
//   use:  <rect fill="url(#<id>-ht)" mask="url(#<id>-hm)" .../>
// ---------------------------------------------------------------------------------------------------------------
export function halftoneDefs(id, { pitch = 5, r = 1.25, angle = 45, color = INK.black } = {}) {
  return `<pattern id="${id}-ht" width="${pitch}" height="${pitch}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><circle cx="${pitch / 2}" cy="${pitch / 2}" r="${r}" fill="${color}"/></pattern>`;
}
// Linear fade mask for a region (direction: "down" = opaque at top, "up", "right", "left", or "radial").
export function fadeMaskDefs(id, { x, y, w, h, dir = "down", from = 1, to = 0 } = {}) {
  const v = { down: [0, 0, 0, 1], up: [0, 1, 0, 0], right: [0, 0, 1, 0], left: [1, 0, 0, 0] }[dir];
  const grad = dir === "radial"
    ? `<radialGradient id="${id}-hg"><stop offset="0" stop-color="#fff" stop-opacity="${from}"/><stop offset="1" stop-color="#fff" stop-opacity="${to}"/></radialGradient>`
    : `<linearGradient id="${id}-hg" x1="${v[0]}" y1="${v[1]}" x2="${v[2]}" y2="${v[3]}"><stop offset="0" stop-color="#fff" stop-opacity="${from}"/><stop offset="1" stop-color="#fff" stop-opacity="${to}"/></linearGradient>`;
  return `${grad}<mask id="${id}-hm" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-hg)"/></mask>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Photo grading: filters that make unrelated photographs look like one print run. All use sRGB maths.
//   <id>-xerox : photocopy. Grey, hard contrast, black -> `dark`, white -> `light` (a duotone). Use on dark collage photos.
//   <id>-warm  : gentle: desaturate, lift blacks a little, warm paper tint. For photos that should stay recognisable.
//   <id>-ink   : treats white as "no paint": the picture looks printed straight onto the paper. For art on a white ground.
// ---------------------------------------------------------------------------------------------------------------
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
export function gradeDefs(id, { dark = INK.black, light = INK.paper, contrast = 1.35, ink = INK.black } = {}) {
  const [dr, dg, db] = hexRgb(dark), [lr, lg, lb] = hexRgb(light);
  const s = (v) => v.toFixed(3);
  const slope = contrast, icpt = (1 - contrast) / 2;
  return `<filter id="${id}-xerox" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".33 .59 .08 0 0 .33 .59 .08 0 0 .33 .59 .08 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="${slope}" intercept="${s(icpt)}"/><feFuncG type="linear" slope="${slope}" intercept="${s(icpt)}"/><feFuncB type="linear" slope="${slope}" intercept="${s(icpt)}"/></feComponentTransfer><feComponentTransfer><feFuncR type="table" tableValues="${s(dr)} ${s(lr)}"/><feFuncG type="table" tableValues="${s(dg)} ${s(lg)}"/><feFuncB type="table" tableValues="${s(db)} ${s(lb)}"/></feComponentTransfer></filter>
<filter id="${id}-warm" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values=".55"/><feColorMatrix type="matrix" values="1.02 .04 0 0 .03  .02 .98 .02 0 .02  0 .02 .86 0 .01  0 0 0 1 0"/><feComponentTransfer><feFuncR type="linear" slope="1.08" intercept="-.02"/><feFuncG type="linear" slope="1.08" intercept="-.02"/><feFuncB type="linear" slope="1.08" intercept="-.02"/></feComponentTransfer></filter>
<filter id="${id}-ink" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  -.39 -.77 -.14 0 1.32"/></filter>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Rubber stamp: double-ruled box and outlined type, printed the way a real stamp prints, which is unevenly.
//   const s = stamp({ id: "st", x: 640, y: 120, lines: ["CASE OPEN"], rot: -7 });  -> { defs, body, w, h }
// (x, y) is the CENTRE of the stamp. `font` is any key of type.mjs; sizes are px. Use two lines for a taller block.
// Same arguments = same bytes (all of it is seeded by `seed`). What makes it pressed, not printed:
//   * pressure  one side or corner prints lighter, as if the stamp rocked: `lift` = degrees to the light side (0 right, 90 down, in the
//               stamp's own frame; seeded when omitted), `press` = how much paler the far side prints (0.3 is about a quarter, 0 = even).
//               It is not only paler: the lighter the pressure, the more speckle drops out, like rubber that only half touched.
//   * blotches  the ink film wanders at three scales (about 45 px, 6 px and 1 px), so a solid letter is mottled, never flat.
//               `knock` is how much of it drops out (0 = a clean print, 0.85 = default, above 1 = a worn stamp).
//   * pooling   ink squeezes out to the rim of every stroke, so edges print a shade darker than the middle, unevenly along the line.
//   * outline   rough by about `rough` px (an feDisplacementMap; 0 keeps the vector edge) and the ink spreads a hair, rounding corners.
//   * soaking   mix-blend-mode:multiply, so paper tooth, form rules and coffee rings show through the ink and a black rule under the
//               stamp stays black. The ink is `color` divided by the `paper` tone, so on that paper it still prints as `color`.
//               Multiply only sees what is in its own group, and a clipped, masked, filtered or faded group is isolated: draw `body`
//               AFTER the paper, as a direct child of a plain group (a <g transform> is fine). Inside a clipped group it still
//               prints, but as plain ink on whatever that group holds. `multiply: false` draws plain ink on purpose.
// No raster tile any more: the old knock-out used a 72 px grain tile at one scale, which showed as 1 px squares at 2x and was the same
// density everywhere. The masks here are procedural, so they stay sharp at any zoom, and the file does not carry the tile.
//
// STATIC ASSETS ONLY. This runs feTurbulence, feDisplacementMap and a filtered mask, and a browser re-runs filters on every repaint.
// In an animated (SMIL) asset the noise would be recomputed on every frame, so never use stamp() there: animated assets keep their
// paper grain as the raster tile from grainDefs() and print stamps as plain shapes.
// ---------------------------------------------------------------------------------------------------------------
import { textPath, measure } from "./type.mjs";
export function stamp({ id, x, y, lines, rot = -6, color = INK.red, size = 34, font = "typeBold", track = 90, pad = 14, rule = 3.2, seed = "stamp", opacity = 0.93, knock = 0.85, press = 0.3, lift = null, rough = 1, multiply = true, paper = INK.paper } = {}) {
  const r2 = (n) => Math.round(n * 100) / 100;
  const ws = lines.map((t) => measure(font, t, { size, track })), tw = Math.max(...ws);
  const lh = size * 1.22, w = tw + pad * 2 + 10, h = lh * lines.length + pad * 2 - size * 0.12;
  // Multiply darkens whatever is under it, so the ink is the wanted colour divided by the paper tone (it then prints as `color` on that
  // paper). `deep` is the same ink 35% darker, for the pooled rim. A colour that is not #rrggbb is used as given.
  const hexy = /^#[0-9a-f]{6}$/i.test(color) && /^#[0-9a-f]{6}$/i.test(paper), cc = hexy ? hexRgb(color) : null, pc = hexy ? hexRgb(paper) : null;
  const inkOf = (k) => (hexy ? "#" + cc.map((v, i) => Math.round(clamp((multiply ? v / pc[i] : v) * k) * 255).toString(16).padStart(2, "0")).join("") : color);
  const ink = inkOf(1), deep = inkOf(0.65);
  const rnd = makeRnd("stamp:" + seed), j = () => jitter(rnd, 0.9);          // the outline's own stream: the frame is drawn exactly as before
  const rect = (inset, sw) => { const a = inset, b = w - inset, c = inset, d = h - inset; return `<path d="M${r1(a + j())} ${r1(c + j())}L${r1(b + j())} ${r1(c + j())}L${r1(b + j())} ${r1(d + j())}L${r1(a + j())} ${r1(d + j())}Z" fill="none" stroke="${ink}" stroke-width="${clean(sw)}" stroke-linejoin="round"/>`; };
  const text = lines.map((t, i) => textPath(font, t, { x: w / 2, y: pad + size * 0.86 + i * lh - size * 0.04, size, track, anchor: "middle", fill: ink })).join("");

  // ── the filters ───────────────────────────────────────────────────────────────────────────────────────────────────────
  // A noise layer is the ALPHA of an feTurbulence (in Chrome: mean .5, sd .12), kept as an alpha-only layer. arith() is feComposite
  // arithmetic on those layers (k1*a*b + k2*a + k3*b + k4, clamped to 0..1), so a threshold is just a steep line through the mix.
  // Every seed is drawn up front, so changing `rough` or `knock` moves nothing else.
  const nr = makeRnd("stampink:" + seed), dir = lift == null ? nr() * TAU : rad(lift), sd = () => 1 + Math.floor(nr() * 9000);
  const [sDisp, sFine, sMid, sBig, sRim] = [sd(), sd(), sd(), sd(), sd()];
  const noise = (freq, oct, s, res) => `<feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" seed="${s}" result="${res}0"/><feColorMatrix in="${res}0" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="${res}"/>`;
  const arith = (a, b, k, res) => `<feComposite in="${a}" in2="${b}" operator="arithmetic"${k.map((v, i) => (v ? ` k${i + 1}="${r2(v)}"` : "")).join("")} result="${res}"/>`;
  const E = 8, box = `x="${-E}" y="${-E}" width="${r1(w + 2 * E)}" height="${r1(h + 2 * E)}"`, region = `filterUnits="userSpaceOnUse" ${box} color-interpolation-filters="sRGB"`;
  // kn: `knock` relative to its default. A hole opens where (speckle + clumps) fall under a bar at T1 (about 6% of the area at full
  // pressure) that rises by dT for every unit of pressure lost (about 25% of the area at press .3). STEEP is how crisp a hole's edge is.
  const kn = Math.max(0, knock) / 0.85, fall = clamp(press, 0, 0.6), STEEP = 14, T1 = 0.26 * kn, dT = 0.5 * kn;

  // 1. the print itself: a rough edge, ink that spreads a hair (blur, then a gentle steepening that keeps the stroke width), and ink
  //    that pools at the rim: the stroke minus its own blur is a band just inside every edge, laid over in a darker ink where a slow
  //    noise lets it, so the pooling comes and goes along the line.
  const art = `<filter id="${id}-f" ${region}>${rough > 0 ? `<feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="${sDisp}" result="dn"/><feDisplacementMap in="SourceGraphic" in2="dn" scale="${r2(rough * 1.4)}" xChannelSelector="R" yChannelSelector="G" result="rg"/>` : ""}`
    + `<feGaussianBlur in="${rough > 0 ? "rg" : "SourceGraphic"}" stdDeviation=".45" result="rb"/><feComponentTransfer in="rb" result="rs"><feFuncA type="linear" slope="2" intercept="-.5"/></feComponentTransfer>`
    + `<feGaussianBlur in="rs" stdDeviation="1.25" result="pool"/>${arith("rs", "pool", [0, 1.5, -1.5, 0], "rim")}${noise(0.045, 2, sRim, "rn")}${arith("rim", "rn", [2.4, 0, 0, 0], "rimM")}`
    + `<feFlood flood-color="${deep}" flood-opacity=".55"/><feComposite in2="rimM" operator="in" result="rimInk"/><feMerge><feMergeNode in="rs"/><feMergeNode in="rimInk"/></feMerge></filter>`;

  // 2. the second mask: how much ink there is where. A ramp across the stamp (full on the heavy side, 1 - press on the light side, flat for
  //    the first 30%) is the pressure, and a filter on that ramp turns it into a density: P is its alpha, the speckle (1 px), the clumps
  //    (6 px) and the big blotches (45 px) are noise layers. `hard` is a steep threshold of (speckle + clumps) against a bar that rises as
  //    the pressure falls, so holes are rare on the heavy side and common on the light one; `soft` is a gentle film density (blotches,
  //    clumps, pressure). Their product is the mask, drawn white so luminance = density.
  const ux = Math.cos(dir), uy = Math.sin(dir), half = (Math.abs(ux) * w + Math.abs(uy) * h) / 2;
  const ramp = `<linearGradient id="${id}-pg" gradientUnits="userSpaceOnUse" x1="${r1(w / 2 - ux * half)}" y1="${r1(h / 2 - uy * half)}" x2="${r1(w / 2 + ux * half)}" y2="${r1(h / 2 + uy * half)}"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#fff" stop-opacity=".985"/><stop offset="1" stop-color="#fff" stop-opacity="${r2(1 - fall)}"/></linearGradient>`;
  const density = `<filter id="${id}-pf" ${region}>${noise(0.7, 2, sFine, "s")}${noise(0.17, 2, sMid, "m")}${noise(0.02, 3, sBig, "b")}`
    + `${arith("s", "m", [0, 0.8, 0.6, -0.2], "h1")}${arith("h1", "SourceAlpha", [0, STEEP, STEEP * dT, -STEEP * (T1 + dT)], "hard")}`
    + `${arith("b", "m", [0, 0.5 * kn, 0.35 * kn, 0.5 - 0.425 * kn], "soft1")}${arith("soft1", "SourceAlpha", [0, 1, 0.6, -0.1], "soft")}${arith("hard", "soft", [1, 0, 0, 0], "d")}`
    + `<feColorMatrix in="d" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter>`;
  const defs = `${art}\n${ramp}\n${density}\n<mask id="${id}-m" maskUnits="userSpaceOnUse" ${box}><rect ${box} fill="url(#${id}-pg)" filter="url(#${id}-pf)"/></mask>`;
  // the blend sits on its own outer group and the filter + mask + fade on the inner one: engines differ in how they order a blend
  // against a filter on the SAME element, and two groups keep it unambiguous (the print is composited first, then multiplied)
  const body = `<g transform="translate(${r1(x - w / 2)} ${r1(y - h / 2)}) rotate(${rot} ${r1(w / 2)} ${r1(h / 2)})"${multiply ? ' style="mix-blend-mode:multiply"' : ""}><g opacity="${opacity}" filter="url(#${id}-f)" mask="url(#${id}-m)">${rect(0, rule)}${rect(rule + 3.4, rule * 0.38)}${text}</g></g>`;
  return { defs, body, w: r1(w), h: r1(h) };
}
