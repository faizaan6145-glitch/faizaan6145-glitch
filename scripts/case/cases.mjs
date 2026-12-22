// assets/case/case-*.svg : the seven project cards.
//   node scripts/case/cases.mjs [outDir] [--only voltguard,airtel]     (outDir defaults to assets/case)
//
// 01 case-voltguard.svg      the flagship: a manila folder on the black desk, 860 wide, shown at full width, the live screenshot taped in.
// 02..07                     six different OBJECTS on the same desk. Each is drawn natively at 410 wide (a 4 px transparent frame, so two cards
//                            side by side keep an 8 px gutter of their own) and shown at width="410", so every string is at its real size:
//                            descriptions 18 px, tech names 15-17 px, the tab label 15, calls to action 22+ (the map's zone names are 14).
//   02 case-kisansetu.svg      a legal pad page: yellow, blue rules, red margin, typed text, blue ballpoint notes. Runs off the desk edge.
//   03 case-portfolio.svg      a plotted drawing sheet taped down: the camera's route through the seven zones (drawn on in ballpoint), a note,
//                              a title block.
//   04 case-divi-clinics.svg   a Polaroid of the live site, marker caption, a typed note tucked under it.
//   05 case-divi-app.svg       a stapled printout lying in a manila folder, pulled up out of its pocket (the one other folder in the set).
//   06 case-langchain.svg      a clipboard: a typed sheet under a steel clip, the stack as a checklist ticked in ballpoint.
//   07 case-airtel.svg         a till receipt that runs off the bottom of the desk, one red marker underline.
// Every object numbers itself once and in its own way (the folder's tab label, ballpoint on the pad and on the note, the drawing's title
// block, a strip of masking tape on the board, the divider line of the receipt), names the stack in its own idiom (stamped chips, a typed
// list, a checklist, title-block cells, item lines) and words the link its own way. There is no shared card template. Rows are not equal
// height; a pair shares a height so no card sits beside a hole in the page colour.
//
// Everything is drawn flat: paper, black ink, one printed red, ballpoint blue for notes. No glow, no gradient borders.
// Local helpers (not in the shared kit; see lib_requests in the hand-off):
//   * typed()   outlined Courier Prime drawn as <use> instances of one <path> per distinct glyph. Same-document #fragments are allowed in an
//               <img>, and a repeated letter then costs about 30 bytes instead of about 320. Monospace only (no kerning).
//   * surf()    paperBg() that shares ONE grain tile per file (the kit's helper embeds a fresh 6.6 KB tile per call).
//   * sheet(), folder(), flap(), clipArt(), inkBox(), the knock-out masks: shared-tile versions of the kit's sheet() / stamp().
//   * Two ink masks. ik (stamps, tags) skips on the paper tooth at full strength; id (names, the link line) is a letterpress run:
//     a faint tooth plus a few worn patches asked for with wear(), and both layers of an off-register name sit in ONE mask.
//   * handLine() writes a line of the marginal hand word by word (each word its own height and lean), tagRow() presses every tag on its own.
//   * cupRing() is the cup ring on the folder: the wobbly outline is stored once and drawn three ways with <use>, always clipped to the folder.
//   * cta() sets the words in Anton and the arrow on its own at 1.4x (Anton's own arrow is half a cap high), or in red marker.
import { readFileSync } from "node:fs";
import { svgDoc, writeSvg, f1 } from "../lib/svg.mjs";
import { INK } from "../lib/tokens.mjs";
import { makeRnd, range } from "../lib/rng.mjs";
import { poly, spline, noise1 } from "../lib/geom.mjs";
import { sheetOutline, tape, shadowDefs } from "../lib/paper.mjs";
import { grainTile, pngDataUri } from "../lib/png.mjs";
import { splatter } from "../lib/coffee.mjs";
import { L } from "../liquid.mjs";
import { textPath, measure, wrap } from "../lib/type.mjs";
import { scrawlUnderline, scrawlLine, scrawlArrow, scrawlCheck, brush, dot } from "../lib/hand.mjs";

const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf(n); return i < 0 ? null : argv[i + 1]; };
const OUT = argv[0] && !argv[0].startsWith("--") ? argv[0] : "assets/case";
const ONLY = (flag("--only") || "").split(",").filter(Boolean);

const photoUri = (f) => "data:image/jpeg;base64," + readFileSync(new URL(`../../assets/shots/web/${f}`, import.meta.url)).toString("base64");
const n1 = (v) => String(f1(v)).replace(/^(-?)0\./, "$1.");
const GS = 24;                                        // nominal size of the instanced glyph outlines
const DESK = { fill: "#161311", hi: "#2b2622", lo: "#080706" };
// three kraft tones: a stack of folders never ages evenly. fill/hi/lo = body, flap/fhi = the front pocket, back = the panel peeking out behind
const TONES = {
  a: { fill: INK.kraft, hi: "#dcc08a", lo: INK.kraftLo, flap: "#cfad72", fhi: "#e2c892", back: ["#b48f58", "#7f6034", "#c9a569"] },
  b: { fill: "#c19a60", hi: "#d4b27c", lo: "#9a7745", flap: "#c6a468", fhi: "#d9bc86", back: ["#aa8650", "#765a30", "#be9b62"] },
};
const PAPER = { fill: INK.paper, lo: INK.paperLo, hi: INK.paperHi };
const PRINT = { fill: "#f0ede5", lo: "#d3cdbf", hi: "#faf8f2" };          // office paper: a cooler white than the cream stock
const YELLOW = { fill: "#e4d595", lo: "#cbb874", hi: "#f0e4ad" };        // legal pad
const THERMAL = { fill: "#ece9e0", lo: "#cdc8ba", hi: "#f7f5ef" };        // till roll
const CARD = 410, FRAME = 4;                                              // the six small cards: native width, transparent frame
const DS = 18;                                                            // description size on the small cards (css px, 1:1)
const ROW = { a: 408, b: 424, c: 436 };                                   // rows are not equal: a pair shares a height (no page-coloured hole beside the shorter card), rows differ
const CTA_WORDS = "VIEW REPOSITORY";

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// scene: one per file. Owns the <defs>, the glyph registry and every shared tile / filter / mask, so ids never clash.
//   frame > 0 leaves that many px of the canvas transparent on every side: the desk and everything on it is clipped to the inset
//   rectangle, so an object can still run off the desk edge, and two cards in a row keep a gutter of their own.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function scene(P, W, H, { frame = 0 } = {}) {
  const defs = [], glyphs = [], gmap = new Map(), once = new Set();
  const add = (s) => { defs.push(s); };
  const def1 = (key, s) => { if (!once.has(key)) { once.add(key); defs.push(s); } return `${P}${key}`; };

  // ONE raster tile feeds paper tooth, desk texture and the ink knock-out (alpha is scaled per use with opacity)
  const { png } = grainTile({ seed: P + "tooth", size: 72, dark: 0.85, light: 0.55 });
  add(`<pattern id="${P}gr" width="72" height="72" patternUnits="userSpaceOnUse"><image width="72" height="72" href="${pngDataUri(png)}"/></pattern>`);
  if (frame) add(`<clipPath id="${P}fr"><rect x="${frame}" y="${frame}" width="${W - 2 * frame}" height="${H - 2 * frame}"/></clipPath>`);
  // ink that lands on paper tooth: dark flecks of the tile knock the ink out (a mask, so it works on any paper underneath).
  //   ik = stamps and tags: a rubber stamp skips on the tooth, full strength.
  //   id = display type (names, the link line): a letterpress print run. A faint tooth everywhere (a solid black is never flat)
  //        and real dropout only in a few worn patches, like a plate that wore unevenly, instead of an even salt-and-pepper. Both
  //        layers of an off-register name share ONE mask, so a dropout shows bare kraft (the tooth is in the paper, not in the red).
  //        The mask is built in finish() from the patches the card asks for with wear(x, y, rx, ry) in the frame of the thing it wears.
  const mrect = (extra) => `<rect x="-300" y="-300" width="${W + 600}" height="${H + 600}"${extra}/>`;
  add(`<mask id="${P}ik" maskUnits="userSpaceOnUse" x="-300" y="-300" width="${W + 600}" height="${H + 600}">${mrect(' fill="#fff"')}${mrect(` fill="url(#${P}gr)"`)}</mask>`);
  add(`<radialGradient id="${P}wc"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`);
  const zones = [], wear = (x, y, rx, ry) => { zones.push([x, y, rx, ry]); };
  add(shadowDefs(`${P}sh`, { dy: 5, blur: 4, alpha: 0.5 }));
  add(shadowDefs(`${P}sm`, { dy: 2, blur: 1.6, alpha: 0.45 }));

  const rgrad = (key, color, o0, o1 = 0, extra = "") => def1(key, `<radialGradient id="${P}${key}"${extra}><stop offset="0" stop-color="${color}" stop-opacity="${o0}"/><stop offset="1" stop-color="${color}" stop-opacity="${o1}"/></radialGradient>`);
  const vgrad = (color, a) => { const key = `v${color.slice(1)}${Math.round(a * 100)}`; return def1(key, `<radialGradient id="${P}${key}" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="${color}" stop-opacity="0"/><stop offset="1" stop-color="${color}" stop-opacity="${f1(a)}"/></radialGradient>`); };

  // paper-like surface that shares the grain tile: base colour, slow mottling, aged edges, tooth
  const surf = ({ x = 0, y = 0, w, h, fill, lo, hi, seed, mottle = 0.55, vig = 0.5, tooth = 0.16, clip = "", blobs }) => {
    const rnd = makeRnd("bg:" + seed), gl = rgrad("L" + hi.slice(1), hi, 0.9), gd = rgrad("D" + lo.slice(1), lo, 0.95), gv = vgrad(lo, 0.9 * vig);
    const nb = blobs ?? Math.round(4 + (w * h) / 90000);
    let m = "";
    for (let i = 0; i < nb; i++) {
      const light = i % 2 === 0, rx = range(rnd, 0.18, 0.4) * w, ry = range(rnd, 0.25, 0.7) * h;
      m += `<ellipse cx="${f1(x + rnd() * w)}" cy="${f1(y + rnd() * h)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="url(#${light ? gl : gd})" opacity="${+(f1((light ? 0.55 : 0.5) * mottle * 10) / 10).toFixed(2)}"/>`;   // same rounding as ever, then the /10 without its last-bit noise (2.8 / 10 is 0.27999999999999997)
    }
    const R = `x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}"`;
    return `<g${clip ? ` clip-path="url(#${clip})"` : ""}><rect ${R} fill="${fill}"/>${m}<rect ${R} fill="url(#${gv})"/><rect ${R} fill="url(#${P}gr)" opacity="${tooth}"/></g>`;
  };
  const desk = () => surf({ x: frame, y: frame, w: W - 2 * frame, h: H - 2 * frame, fill: DESK.fill, lo: DESK.lo, hi: DESK.hi, seed: P + "desk", mottle: 0.9, vig: 0.25, tooth: 0.2 });

  // ── instanced outlined type ───────────────────────────────────────────────────────────────────────────────────────────
  const gid = (font, ch) => {
    const k = font + "|" + ch;
    if (!gmap.has(k)) {
      const id = `${P}-${gmap.size.toString(36)}`, d = textPath(font, ch, { size: GS, prec: 1, attrs: `id="${id}"` });
      gmap.set(k, d ? id : null);
      if (d) glyphs.push(d);
    }
    return gmap.get(k);
  };
  const advOf = (font, track = 0) => measure(font, "MM", { size: GS, track }) - measure(font, "M", { size: GS, track });
  // width in px at `size`
  const tw = (font, text, size = GS, track = 0) => (measure(font, text, { size: GS, track }) * size) / GS;
  const typed = (font, text, { x = 0, y = 0, size = GS, track = 0, fill = INK.black, anchor = "start", jit = 0, seed = text, op = 1, attrs = "" } = {}) => {
    const adv = advOf(font, track), w = measure(font, text, { size: GS, track }), s = size / GS, x0 = anchor === "middle" ? -w / 2 : anchor === "end" ? -w : 0, rnd = makeRnd("ty:" + seed);
    let u = "", i = 0;
    for (const ch of text) {
      if (ch !== " ") {
        const g = gid(font, ch);
        if (g) {
          const dx = jit && rnd() < 0.4 ? (rnd() - 0.5) * jit * 0.8 : 0, dy = jit && rnd() < 0.45 ? (rnd() - 0.5) * jit * 1.4 : 0;
          u += `<use href="#${g}" x="${n1(x0 + i * adv + dx)}"${dy ? ` y="${n1(dy)}"` : ""}/>`;
        }
      }
      i++;
    }
    return `<g transform="translate(${n1(x)} ${n1(y)})${s !== 1 ? ` scale(${+s.toFixed(4)})` : ""}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ""}${attrs ? " " + attrs : ""}>${u}</g>`;
  };
  // several typed lines, each pressed a little differently like a real ribbon
  const typedLines = (font, lines, { x, y, lh, size = GS, fill = INK.black, seed = "tl", jit = 0.55 } = {}) => {
    const rnd = makeRnd("tls:" + seed);
    return lines.map((t, i) => typed(font, t, { x: x + (rnd() - 0.5) * 1.2, y: y + i * lh + (rnd() - 0.5) * 0.8, size, fill, jit, seed: seed + i, op: f1(0.88 + rnd() * 0.1) })).join("");
  };
  // display type (Anton) defined once, drawn many times
  const display = (key, text, size, track = -8) => {
    const id = `${P}${key}`;
    add(textPath("anton", text, { size, track, prec: 1, attrs: `id="${id}"` }));
    return { id, w: measure("anton", text, { size, track }) };
  };
  // a line of the marginal hand, written word by word: each word sits a little higher or lower and leans its own way, so it does not
  // read as one typeset string. A ballpoint is a thin line pressed twice, hence the hairline stroke on the glyph outline.
  //   caps: { S: 1.45 } sets those letters larger (the face draws its capital S no bigger than a lowercase s, which turns "KisanSetu" into "Kisansetu").
  const handLine = (text, { x, y, size = 28, fill = INK.blue, rot = 0, seed, anchor = "start", sw = 0.7, lean = 1.3, bob = 1.2, op = 0.94, caps = null } = {}) => {
    const rnd = makeRnd("hd:" + (seed ?? text)), sp = measure("hand", "n n", { size }) - measure("hand", "nn", { size });
    const runsOf = (w) => { const r = []; for (const ch of w) { const k = (caps && caps[ch]) || 1; if (r.length && r[r.length - 1][1] === k) r[r.length - 1][0] += ch; else r.push([ch, k]); } return r; };
    const words = text.split(" "), runs = words.map(runsOf), ws = runs.map((rs) => rs.reduce((a, [t, k]) => a + measure("hand", t, { size: size * k }), 0)), gaps = words.slice(1).map(() => sp * (0.9 + rnd() * 0.35));
    const total = ws.reduce((a, b) => a + b, 0) + gaps.reduce((a, b) => a + b, 0);
    let cx = anchor === "middle" ? -total / 2 : anchor === "end" ? -total : 0, out = "";
    words.forEach((w, i) => {
      const dy = (rnd() - 0.5) * 2 * bob, a = (rnd() - 0.5) * 2 * lean;
      let rx = cx, glyphs = "";
      for (const [t, k] of runs[i]) { glyphs += textPath("hand", t, { x: rx, y: dy, size: size * k, fill, prec: 1 }); rx += measure("hand", t, { size: size * k }); }
      out += `<g transform="rotate(${n1(a)} ${n1(cx + ws[i] / 2)} 0)" stroke="${fill}" stroke-width="${sw}" stroke-linejoin="round">${glyphs}</g>`;
      cx += ws[i] + (gaps[i] ?? 0);
    });
    return { w: total, svg: `<g transform="translate(${n1(x)} ${n1(y)})${rot ? ` rotate(${rot})` : ""}"${op < 1 ? ` opacity="${op}"` : ""}>${out}</g>` };
  };

  // ── objects ───────────────────────────────────────────────────────────────────────────────────────────────────────────
  const jit = (rnd, a) => (rnd() - 0.5) * 2 * a;
  const edgePts = (rnd, a, b, n, amp) => { const out = [a]; for (let i = 1; i < n; i++) { const t = i / n; out.push([a[0] + (b[0] - a[0]) * t + jit(rnd, amp), a[1] + (b[1] - a[1]) * t + jit(rnd, amp)]); } return out; };

  // a cut sheet (not torn): corners and edges wander a little, a pale rim shows inside
  const cutOutline = (w, h, seed, amp = 0.7, dog = 0) => {
    const base = dog ? [[0, 0], [w, 0], [w, h - dog], [w - dog, h], [0, h]] : [[0, 0], [w, 0], [w, h], [0, h]];
    const rnd = makeRnd("cut:" + seed), c = base.map(([px, py]) => [px + jit(rnd, amp), py + jit(rnd, amp)]);
    const outer = [];
    for (let i = 0; i < c.length; i++) outer.push(...edgePts(rnd, c[i], c[(i + 1) % c.length], 3, amp * 0.7));
    const inner = outer.map(([px, py]) => [px + (px < w / 2 ? 1.3 : -1.3), py + (py < h / 2 ? 1.3 : -1.3)]);
    return { outer, inner };
  };
  // a till roll torn off against the cutter: a saw-tooth top (and bottom when `bottom`), straight sides that wander a hair
  const sawOutline = (w, h, seed, { top = true, bottom = false, pitch = 9, depth = 5.5 } = {}) => {
    const rnd = makeRnd("saw:" + seed), outer = [], n = Math.round(w / pitch);
    const tooth = (y0, dir) => { const pts = []; for (let i = 0; i <= n; i++) { const x = (w * i) / n; pts.push([x + jit(rnd, 0.5), y0 + (i % 2 ? dir * (depth + jit(rnd, 0.9)) : jit(rnd, 0.5))]); } return pts; };
    const side = (x0, ya, yb) => Array.from({ length: 4 }, (_, i) => [x0 + jit(rnd, 0.7), ya + ((yb - ya) * (i + 1)) / 5]);
    if (top) outer.push(...tooth(0, 1)); else outer.push([0, 0], [w, 0]);
    outer.push(...side(w, 0, h));
    if (bottom) outer.push(...tooth(h, -1).reverse()); else outer.push([w, h], [0, h]);
    outer.push(...side(0, h, 0));
    const inner = outer.map(([px, py]) => [px + (px < w / 2 ? 1.2 : -1.2), py + (py < h / 2 && top ? 1.4 : py > h / 2 && bottom ? -1.4 : 0)]);
    return { outer, inner };
  };

  // a sheet of paper: pale rim, mottling, tooth, flat shadow; `content` is drawn in sheet-local coordinates and clipped to the paper
  const sheet = ({ k, x, y, w, h, rot = 0, tear = null, amp = 3, seed = k, fill = PAPER.fill, lo = PAPER.lo, hi = PAPER.hi, rim = PAPER.hi, content = "", over = "", mottle = 0.45, tooth = 0.16, shadow = true, dog = 0, outline = null, blobs }) => {
    const o = outline || (tear ? sheetOutline({ x: 0, y: 0, w, h, tear, amp, seed: P + seed }) : cutOutline(w, h, P + seed, 0.7, dog)), cid = `${P}${k}c`;
    add(`<clipPath id="${cid}"><path d="${poly(o.inner)}"/></clipPath>`);
    const paper = surf({ w, h, fill, lo, hi, seed: P + seed, mottle, vig: 0.4, tooth, clip: cid, blobs });
    const fold = dog ? `<path d="M${n1(w - dog)} ${n1(h)}L${n1(w)} ${n1(h - dog)}L${n1(w - dog + 1)} ${n1(h - dog + 1)}Z" fill="${PAPER.lo}" stroke="#8a7b62" stroke-opacity=".5" stroke-width="1"/>` : "";
    return `<g transform="translate(${n1(x)} ${n1(y)})${rot ? ` rotate(${rot} ${n1(w / 2)} ${n1(h / 2)})` : ""}"${shadow ? ` filter="url(#${P}sh)"` : ""}><path d="${poly(o.outer)}" fill="${rim}"/>${paper}<g clip-path="url(#${cid})">${content}</g>${fold}${over}</g>`;
  };

  // manila folder in its own local frame: origin = top-left of the body, tab above (y < 0). Returns { open, close, clipId, outline }.
  const folder = ({ x, y, w, h, rot = 0, tab, back, seed, tone = TONES.a }) => {
    const rnd = makeRnd("fo:" + seed), J = (a) => jit(rnd, a);
    const outline = (tb) => {
      const c = [[0, 0], [w, 0], [w, h], [0, h]].map(([px, py]) => [px + J(0.8), py + J(0.8)]), pts = [];
      if (tb) {
        const t0 = [tb.x + J(0.5), J(0.3)], t1 = [tb.x + tb.sl + J(0.6), -tb.h + J(0.5)], t2 = [tb.x + tb.w - tb.sl + J(0.6), -tb.h + J(0.5)], t3 = [tb.x + tb.w + J(0.5), J(0.3)];
        pts.push(...edgePts(rnd, c[0], t0, Math.max(2, Math.round(tb.x / 110)), 0.7), t0, t1, t2, t3, ...edgePts(rnd, t3, c[1], Math.max(2, Math.round((w - tb.x - tb.w) / 110)), 0.7));
      } else pts.push(...edgePts(rnd, c[0], c[1], 6, 0.7));
      pts.push(...edgePts(rnd, c[1], c[2], 4, 0.7), ...edgePts(rnd, c[2], c[3], 6, 0.7), ...edgePts(rnd, c[3], c[0], 4, 0.7));
      return pts;
    };
    const T = `translate(${n1(x)} ${n1(y)})${rot ? ` rotate(${rot} ${n1(w / 2)} ${n1(h / 2)})` : ""}`;
    let under = "";
    if (back) {
      const bo = outline(back.tab), cid = `${P}bkc`;
      add(`<clipPath id="${cid}"><path d="${poly(bo)}"/></clipPath>`);
      under = `<g transform="translate(${n1(back.dx)} ${n1(back.dy)}) rotate(${back.rot} ${n1(w / 2)} ${n1(h / 2)})"><path d="${poly(bo)}" fill="#8f6f3f"/>${surf({ x: -4, y: -back.tab.h - 4, w: w + 8, h: h + back.tab.h + 8, fill: tone.back[0], lo: tone.back[1], hi: tone.back[2], seed: P + "back", mottle: 0.5, vig: 0.7, tooth: 0.2, clip: cid })}<path d="${poly(bo)}" fill="none" stroke="#6e5129" stroke-opacity=".55" stroke-width="1.4"/>${back.extra || ""}</g>`;
    }
    const mo = outline(tab), cid = `${P}fc`;
    add(`<clipPath id="${cid}"><path d="${poly(mo)}"/></clipPath>`);
    // handling marks: light scuffs where thumbs slid, dark smudges, a couple of fibre chips on the corners
    let wearM = "";
    for (let i = 0; i < 9; i++) { const px = rnd() * w, py = rnd() * h * 0.95, l = 8 + rnd() * 26, a = rnd() * Math.PI; wearM += `M${n1(px)} ${n1(py)}l${n1(Math.cos(a) * l)} ${n1(Math.sin(a) * l * 0.4)}`; }
    let smudge = "";
    for (let i = 0; i < 3; i++) smudge += `<ellipse cx="${n1(rnd() * w)}" cy="${n1(rnd() * h)}" rx="${n1(18 + rnd() * 30)}" ry="${n1(10 + rnd() * 18)}" transform="rotate(${n1(rnd() * 40 - 20)} ${n1(w / 2)} ${n1(h / 2)})" fill="#7d5a2c" opacity=".1"/>`;
    const sp = 14 + J(1.5);
    const crease = `<path d="M${n1(sp)} ${n1(6)}V${n1(h * 0.46)}M${n1(sp + J(0.4))} ${n1(h * 0.5)}V${n1(h - 6)}" stroke="#7d5a2c" stroke-opacity=".34" stroke-width="1.3" fill="none"/><path d="M${n1(sp + 2)} ${n1(6)}V${n1(h * 0.46)}M${n1(sp + 2)} ${n1(h * 0.5)}V${n1(h - 6)}" stroke="#ecd6a6" stroke-opacity=".5" stroke-width="1.1" fill="none"/>`;
    const face = surf({ x: -4, y: -tab.h - 4, w: w + 8, h: h + tab.h + 8, fill: tone.fill, lo: tone.lo, hi: tone.hi, seed: P + "kraft", mottle: 0.75, vig: 0.75, tooth: 0.2, clip: cid, blobs: 9 });
    const body = `<g transform="${T}">${under}<g filter="url(#${P}sh)"><path d="${poly(mo)}" fill="${tone.lo}"/>${face}<g clip-path="url(#${cid})">${smudge}${crease}<path d="${wearM}" stroke="#ecd6a6" stroke-opacity=".34" stroke-width="1.2" fill="none" stroke-linecap="round"/></g><path d="${poly(mo)}" fill="none" stroke="${tone.lo}" stroke-opacity=".8" stroke-width="1.6" stroke-linejoin="round"/></g>`;
    return { open: body, close: "</g>", clipId: cid, outline: mo };
  };

  // the pocket: the front panel of the folder, a kraft strip across the bottom that overlaps whatever is tucked in
  const flap = ({ w, h, y1, y2, seed, id = "fl", tone = TONES.a }) => {
    const rnd = makeRnd("fl:" + seed), pts = [[0, y1 + jit(rnd, 1)], ...edgePts(rnd, [0, y1], [w, y2], 6, 0.9).slice(1), [w, y2], [w + 2, h + 4], [-2, h + 4]], cid = `${P}${id}c`;
    add(`<clipPath id="${cid}"><path d="${poly(pts)}"/></clipPath>`);
    add(shadowDefs(`${P}${id}s`, { dy: -2, blur: 2.4, alpha: 0.42 }));
    const face = surf({ x: -4, y: Math.min(y1, y2) - 4, w: w + 8, h: h - Math.min(y1, y2) + 8, fill: tone.flap, lo: tone.lo, hi: tone.fhi, seed: P + id, mottle: 0.7, vig: 0.6, tooth: 0.2, clip: cid, blobs: 5 });
    return `<g filter="url(#${P}${id}s)"><path d="${poly(pts)}" fill="${tone.lo}"/>${face}<path d="M0 ${n1(y1 + 2.4)}L${n1(w)} ${n1(y2 + 2.4)}" stroke="#ecd6a6" stroke-opacity=".7" stroke-width="1.4" fill="none"/><path d="M0 ${n1(y1 + 0.2)}L${n1(w)} ${n1(y2 + 0.2)}" stroke="#6e5129" stroke-opacity=".6" stroke-width="1.2" fill="none"/></g>`;
  };

  // a steel paper clip: a flat dark shadow, the wire, a thin highlight
  const clipArt = (x, y, rot = 0, s = 1, c = "#8c857a") => {
    const d = "M-4 14V-14A4 4 0 0 1 4-14V22A8 8 0 0 1-12 22V-22A12 12 0 0 1 12-22V8";
    return `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${rot}) scale(${s})" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" transform="translate(1.8 2.8)" stroke="#000" stroke-opacity=".34" stroke-width="2.9"/><path d="${d}" stroke="${c}" stroke-width="2.7"/><path d="${d}" transform="translate(-.5 -.6)" stroke="#ebe5da" stroke-opacity=".75" stroke-width=".9"/></g>`;
  };
  // a flat staple, seen from above: a shadow, the steel crown, a thin highlight. (x, y) = centre.
  const staple = (x, y, rot = 0, len = 17) => `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${rot})" stroke-linecap="round"><path d="M${-len / 2} 1.6h${len}" stroke="#000" stroke-opacity=".38" stroke-width="3.2"/><path d="M${-len / 2} 0h${len}" stroke="#8b867c" stroke-width="2.8"/><path d="M${-len / 2 + 1.5} -.8h${len - 3}" stroke="#ece8de" stroke-opacity=".85" stroke-width=".9"/><path d="M${-len / 2} -1.2v2.4M${len / 2} -1.2v2.4" stroke="#4d493f" stroke-width="1.2"/></g>`;

  // a printed-and-pressed box with typed text: tags, stamps. Ink is knocked out by paper tooth. (x, y) = centre.
  //   op / rule are the "pressure" of this one impression. dbl = a second, finer rule inside the first (a double-ruled stamp).
  const inkBox = ({ lines, x, y, size = 20, track = 40, font = "typeBold", color = INK.black, rot = 0, padX = 11, padY = 7, rule = 2.4, dbl = false, seed, op = 0.92 }) => {
    const rnd = makeRnd("ib:" + seed), adv = (size * 0.6) + (track / 1000) * size, ws = lines.map((t) => tw(font, t, size, track)), w0 = Math.max(...ws) + padX * 2, lh = size * 1.28, h0 = lh * lines.length + padY * 2 - size * 0.1, J = () => jit(rnd, 0.9);
    const rc = (inset, sw) => { const a = inset, b = w0 - inset, c = inset, d = h0 - inset; return `<path d="M${n1(a + J())} ${n1(c + J())}L${n1(b + J())} ${n1(c + J())}L${n1(b + J())} ${n1(d + J())}L${n1(a + J())} ${n1(d + J())}Z" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linejoin="round"/>`; };
    const text = lines.map((t, i) => typed(font, t, { x: w0 / 2, y: padY + size * 0.82 + i * lh - size * 0.05 + (dbl ? 2 : 0), size, track, anchor: "middle", fill: color, seed: seed + i })).join("");
    const inner = `${rc(0, rule)}${dbl ? rc(rule + 3.2, +(rule * 0.4).toFixed(4)) : ""}${text}`;
    return { w: w0, h: h0, adv, svg: `<g transform="translate(${n1(x - w0 / 2)} ${n1(y - h0 / 2)})${rot ? ` rotate(${n1(rot)} ${n1(w0 / 2)} ${n1(h0 / 2)})` : ""}" opacity="${n1(op)}" mask="url(#${P}ik)">${inner}</g>` };
  };

  // tab label: a cream sticker with a red tick of colour down its left edge and typed text
  const label = ({ x, y, w, h, rot = 0, text, size = 20, seed, stripe = true }) => {
    const rnd = makeRnd("lb:" + seed), J = () => jit(rnd, 0.6);
    const pts = [[J(), J()], [w + J(), J()], [w + J(), h + J()], [J(), h + J()]];
    return `<g transform="translate(${n1(x)} ${n1(y)})${rot ? ` rotate(${rot} ${n1(w / 2)} ${n1(h / 2)})` : ""}" filter="url(#${P}sm)"><path d="${poly(pts)}" fill="${PAPER.hi}"/><rect width="${n1(w)}" height="${n1(h)}" fill="url(#${P}gr)" opacity=".14"/>${stripe ? `<rect x="0" y="0" width="${size >= 22 ? 6 : 5}" height="${n1(h)}" fill="${INK.red}" opacity=".9"/>` : ""}${typed("typeBold", text, { x: stripe ? (size >= 22 ? 18 : 13) : 10, y: h / 2 + size * 0.3, size, fill: INK.black, seed })}</g>`;
  };

  // a printed photo with a white border; `extra` (tape, pins) is drawn in photo-local coordinates so it tilts with the print
  const photoFrame = ({ x, y, w, h, rot = 0, href, filt = "", pad = 8, bottom = null, extra = "", fit = "xMidYMid slice", fill = PAPER.hi }) => {
    const bp = bottom ?? pad, fh = h + pad + bp;
    return `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${rot} ${n1(w / 2)} ${n1(h / 2)})"><g filter="url(#${P}sh)"><rect x="${-pad}" y="${-pad}" width="${w + 2 * pad}" height="${fh}" fill="${fill}"/><image href="${href}" width="${w}" height="${h}" preserveAspectRatio="${fit}"${filt ? ` filter="url(#${filt})"` : ""}/><rect x="${-pad}" y="${-pad}" width="${w + 2 * pad}" height="${fh}" fill="url(#${P}gr)" opacity=".15"/></g>${extra}</g>`;
  };

  // a row of stamped tags that wraps at maxW; returns the svg plus where it ended. Every tag is its own impression: its own pressure
  // (op .9-1: a tag is never pale, the technology names are what gets scanned) and rule weight; one can be set off its row (off).
  const tagRow = ({ tags, x, y, size = 16, gap = 8, maxW = 9999, seed, rotAmp = 1, dyAmp = 1.2, color = INK.black, rowGap = 0, padX = 8, padY = 5, off = null, op = [0.9, 1], rule = [1.8, 2.4] }) => {
    const rnd = makeRnd("tg:" + seed), rowH = rowGap || size * 1.28 + padY * 2 - size * 0.1 + 8;
    let cx = x, cy = y, svg = "", right = x, row = 0;
    tags.forEach((t, i) => {
      const w0 = tw("typeBold", t, size, 40) + padX * 2;
      if (cx > x && cx + w0 - x > maxW) { cx = x; cy += rowH; row++; }
      const press = f1(op[0] + rnd() * (op[1] - op[0])), rl = f1(rule[0] + rnd() * (rule[1] - rule[0])), o = off && off.i === i ? off : null;
      const b = inkBox({ lines: [t], x: cx + w0 / 2 + (o?.dx || 0), y: cy + jit(rnd, dyAmp) + (o?.dy || 0), size, track: 40, rot: f1(jit(rnd, rotAmp)), seed: seed + t, color, op: press, rule: rl, padX, padY });
      svg += b.svg; right = Math.max(right, cx + w0); cx += w0 + gap + jit(rnd, 1.2);
    });
    return { svg, right, bottom: cy + rowH / 2, rows: row + 1, rowH };
  };

  // "VIEW REPOSITORY →": the words in Anton; the arrow is set on its own at 1.4x (the face's own arrow is half a cap high and
  // disappears at small sizes), or hand-drawn in red marker (arrow: "marker"). `under` adds a hand-drawn marker line.
  // (x, y) = right end (align "end") / left end (align "start") / middle, and the baseline.
  const cta = ({ x, y, size = 22, fill = INK.black, track = 40, under = null, seed = "cta", arrow = "glyph", words = CTA_WORDS, align = "end" }) => {
    const k = size / 30, ww = measure("anton", words, { size, track }), aS = Math.round(size * 1.4);
    const aw = arrow === "glyph" ? measure("anton", "→", { size: aS }) : arrow === "marker" ? 62 * k : 0, gap = arrow === "glyph" ? 4 : arrow === "marker" ? 16 * k : 0;
    const w = ww + gap + aw, x0 = align === "end" ? x - w : align === "middle" ? x - w / 2 : x;
    const tail = arrow === "glyph" ? textPath("anton", "→", { x: x0 + ww + gap, y: y + 1.5 * k, size: aS, fill, prec: 1 }) : "";
    let hand = "";
    if (arrow === "marker") {                                  // shaft and two barbs, three separate pen strokes (scrawlArrow's own head clots at this size)
      const ax = x0 + ww + gap, ay = y - 10 * k, bx = x0 + w - 2 * k, by = y - 15 * k, th = Math.atan2(by - ay, bx - ax), Lb = 24 * k, pen = { w: 5 * k, fill: INK.red, rough: 0.45 };
      hand = scrawlLine(ax, ay, bx, by, { ...pen, seed: seed + "s", bow: 1.5 * k }) + [0.52, -0.5].map((d, i) => scrawlLine(bx, by, bx - Math.cos(th + d) * Lb * (i ? 0.92 : 1), by - Math.sin(th + d) * Lb * (i ? 0.92 : 1), { ...pen, w: 4.6 * k, seed: seed + "h" + i })).join("");
    }
    return { w, x0, svg: `<g mask="url(#${P}id)">${textPath("anton", words, { x: x0, y, size, track, fill, prec: 1 })}${tail}</g>${hand}${under ? scrawlUnderline(x0 - 2, x0 + w + 2, y + 9 * k, { w: 3.4 * k, fill: under, seed, rough: 0.55 }) : ""}` };
  };

  // a cup set down on the folder, drawn to read as coffee and not as a pen circle: a faint wet fill, a heavy rim (broken where the cup
  // lifted), the same cup base printed a second time a few px off (a faint echo), and a few dried flecks. One wobbly outline is stored
  // once and drawn three ways with <use> (a third of the bytes of three separate paths). Always clipped to the folder (a stain on the
  // paper cannot print on the desk) and meant to be drawn UNDER the sheets, so the paper clearly lies on top of it.
  const cupRing = ({ cx, cy, r, seed, clip, dir = 20, flecks = 7, op = 1 }) => {
    const rnd = makeRnd("cup:" + seed), nz = noise1("cupn:" + seed), n = 26, rx = r * range(rnd, 0.96, 1.04), ry = r * range(rnd, 0.9, 0.99), rot = rnd() * Math.PI * 2;
    const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = 1 + (nz(i * 0.5) - 0.5) * 0.09, x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k; return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]; });
    const key = "cup" + seed.replace(/\W/g, ""), id = def1(key, `<path id="${P}${key}" d="${spline(pts, true)}" pathLength="100"/>`), gap = f1(7 + rnd() * 9), g0 = f1(rnd() * 100), g1 = f1(rnd() * 100);
    return `<g clip-path="url(#${clip})"${op < 1 ? ` opacity="${op}"` : ""}><use href="#${id}" fill="${L.base}" fill-opacity=".2"/><use href="#${id}" fill="none" stroke="${L.deep}" stroke-opacity=".7" stroke-width="4.6" stroke-linecap="round" stroke-dasharray="${f1(100 - gap)} ${gap}" stroke-dashoffset="${-g0}"/><use href="#${id}" transform="translate(${f1(r * 0.09)} ${f1(r * 0.08)})" fill="none" stroke="${L.base}" stroke-opacity=".4" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="64 36" stroke-dashoffset="${-g1}"/><g opacity=".6">${splatter({ cx: cx + r * 0.25, cy, r: r * 1.2, n: flecks, dir, seed, min: 1, max: 3.4 })}</g></g>`;
  };

  // a name in a sheet, worn-ink mask on an untransformed outer group, so the tooth does not turn with the print
  const inkName = (nm, x, y, fill = INK.black) => `<g mask="url(#${P}id)"><use href="#${nm.id}" x="${n1(x)}" y="${n1(y)}" fill="${fill}"/></g>`;
  // a display name printed straight onto the kraft, the red a hair off-register. Both layers sit in ONE worn-ink mask.
  const nameInk = (nm, x, y, red = true) => `<g mask="url(#${P}id)">${red ? `<use href="#${nm.id}" x="${n1(x + 3.6)}" y="${n1(y + 2.8)}" fill="${INK.red}"/>` : ""}<use href="#${nm.id}" x="${n1(x)}" y="${n1(y)}" fill="${INK.black}"/></g>`;

  // photocopy: grey, shadows lifted (gamma) so a dark screenshot keeps its detail, hard contrast, then a duotone ink -> paper
  const xerox = (key, { lift = 0.62, contrast = 1.3, dark = INK.black, light = INK.paper } = {}) => {
    const h = (c) => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)), [dr, dg, db] = h(dark), [lr, lg, lb] = h(light), ic = ((1 - contrast) / 2).toFixed(3);
    add(`<filter id="${P}${key}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".33 .59 .08 0 0 .33 .59 .08 0 0 .33 .59 .08 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="gamma" amplitude="1" exponent="${lift}" offset="0"/><feFuncG type="gamma" amplitude="1" exponent="${lift}" offset="0"/><feFuncB type="gamma" amplitude="1" exponent="${lift}" offset="0"/></feComponentTransfer><feComponentTransfer><feFuncR type="linear" slope="${contrast}" intercept="${ic}"/><feFuncG type="linear" slope="${contrast}" intercept="${ic}"/><feFuncB type="linear" slope="${contrast}" intercept="${ic}"/></feComponentTransfer><feComponentTransfer><feFuncR type="table" tableValues="${dr} ${lr}"/><feFuncG type="table" tableValues="${dg} ${lg}"/><feFuncB type="table" tableValues="${db} ${lb}"/></feComponentTransfer></filter>`);
    return `${P}${key}`;
  };

  const finish = ({ body, title, desc }) => {
    const rw = makeRnd("wear:" + P), more = Array.from({ length: 3 }, () => [40 + rw() * (W - 80), 30 + rw() * (H - 60), 50 + rw() * 60, 24 + rw() * 30]);
    const patches = [...zones, ...more].map(([x, y, rx, ry]) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="url(#${P}wc)"/>`).join("");
    add(`<mask id="${P}wz" maskUnits="userSpaceOnUse" x="-300" y="-300" width="${W + 600}" height="${H + 600}">${mrect(' fill="#000"')}${patches}</mask>`);
    add(`<mask id="${P}id" maskUnits="userSpaceOnUse" x="-300" y="-300" width="${W + 600}" height="${H + 600}">${mrect(' fill="#fff"')}${mrect(` fill="url(#${P}gr)" opacity=".22"`)}${mrect(` fill="url(#${P}gr)" opacity=".75" mask="url(#${P}wz)"`)}</mask>`);
    return svgDoc({ w: W, h: H, title, desc, defs: [...defs, ...glyphs].join("\n"), body: frame ? `<g clip-path="url(#${P}fr)">\n${body}\n</g>` : body });
  };
  return { P, W, H, add, def1, wear, xerox, surf, desk, typed, typedLines, tw, display, handLine, sheet, folder, flap, clipArt, staple, inkBox, label, photoFrame, tagRow, cta, cupRing, nameInk, inkName, finish, jit, edgePts, sawOutline, cutOutline };
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// card data (copy is the owner's, trimmed or corrected only where noted; the repository names are the real ones)
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const CARDS = {
  voltguard: { file: "case-voltguard.svg", n: "01", name: "VOLTGUARD", repo: "drive_shield", desc: "IoT-based EV anti-theft intelligence system: ESP32 edge telemetry, MPU6050 motion sensing and a real-time cybersecurity command center.", tags: ["ESP32", "React", "TypeScript", "Three.js", "Recharts"] },
  kisansetu: { file: "case-kisansetu.svg", n: "02", name: "KisanSetu", repo: "kisansetu", desc: "Farmer procurement and queue management platform. SIH 2026 prototype.", tags: ["Next.js", "TypeScript", "Zustand", "Recharts"], cta: "view repository" },
  // README of the repo: "Everything 3D is procedural (no model or texture files)". The card used to drop the qualifier.
  portfolio: { file: "case-portfolio.svg", n: "03", name: "3D Portfolio World", repo: "Fai_portfolio1", desc: "Scrolling flies a camera through connected 3D zones. Everything 3D is procedural, with no model or texture files.", tags: ["React", "Three.js", "R3F", "Vite"], cta: "REPOSITORY" },
  divi: { file: "case-divi-clinics.svg", n: "04", name: "DIVI Speciality Clinics", repo: "devi_hospital", url: "devihospital.vercel.app", desc: "Clinic website prototype, deployed on Vercel.", tags: ["HTML", "CSS", "JavaScript"], cta: "SOURCE CODE" },
  diviapp: { file: "case-divi-app.svg", n: "05", name: "DIVI Clinic App", repo: "divi", desc: "Next.js clinic application written in TypeScript.", tags: ["Next.js", "TypeScript", "Tailwind CSS"] },
  // app.py builds ChatGoogleGenerativeAI(model="gemma-4-31b-it", api_key=GEMINI_API_KEY): Google's Gemma model, reached through the Gemini API.
  langchain: { file: "case-langchain.svg", n: "06", name: "LangChain Agent API", repo: "langchain", desc: "Tool-calling agent served over FastAPI and LangServe, running Google's Gemma model through the Gemini API.", tags: ["Python", "LangChain", "FastAPI"], cta: "OPEN ON GITHUB" },
  airtel: { file: "case-airtel.svg", n: "07", name: "Airtel Care Desk", repo: "airtel-care-retention-desk", desc: "Offline care and retention pipeline on synthetic telecom data: SQL, stats, a churn model, a care console.", tags: ["Python", "SQLite", "Streamlit"] },
};
const altOf = (c, extra = "") => `${c.name}: ${c.desc} ${c.tags.join(", ")}.${extra} ${c.cta || CTA_WORDS} →`;

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// 01 VOLTGUARD: the flagship. Folder on the desk, the live screenshot taped in, LIVE DEMO stamped across the corner of it.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function voltguard() {
  const c = CARDS.voltguard, W = 860, DSZ = 28, LH = 38, TS = 24;
  // the exhibit sheet: a wide typed page under the name. The five tags are its stamped footer (one row), so nothing straddles the
  // paper edge and the kraft under the sheet is left to the link line alone.
  const SW = 736, TX = 26, lines = wrap("type", c.desc, SW - TX * 2, { size: DSZ }), tb = 14 + DSZ * 0.8;
  const chipH = TS * 1.28 + 14 - TS * 0.1, tagCY = tb + (lines.length - 1) * LH + 25 + chipH / 2, SH = Math.round(tagCY + chipH / 2 + 18);
  const sx = 38, sy = 128, FH = sy + SH + 40 + 26 - 0;          // folder body: sheet bottom + the link line + a margin of kraft
  const H = Math.round(72 + FH + 7 + 26);                         // folder top + body + back panel offset + desk below
  const S = scene("cv", W, H), P = S.P;
  const xer = S.xerox("xr", { lift: 0.42, contrast: 1.8, dark: "#1b130d", light: "#f0dcb0" });
  const desk = S.desk();

  // folder: tab left (wide, it carries the kicker), a darker back panel peeks out behind it with its own tab at the right
  const F = { x: 30, y: 72, w: 796, h: FH, rot: -0.7 };
  const fol = S.folder({ ...F, tab: { x: 34, w: 372, h: 46, sl: 15 }, back: { dx: 8, dy: 7, rot: 0.8, tab: { x: 548, w: 190, h: 38, sl: 13 } }, seed: "cv", tone: TONES.a });
  const kicker = S.label({ x: 48, y: -46 + 8, w: 344, h: 31, rot: -0.5, text: "01 · FLAGSHIP PROJECT", size: 24, seed: "cv-k" });

  // the name, printed straight onto the kraft, red slightly off-register
  const nm = S.display("nm", c.name, 100), NX = 40, NY = 104;
  const name = S.nameInk(nm, NX, NY);
  S.wear(NX + nm.w * 0.62, NY - 44, 96, 48); S.wear(NX + nm.w * 0.1, NY - 52, 54, 36);

  const tagsIn = S.tagRow({ tags: c.tags, x: TX - 2, y: tagCY, size: TS, padX: 9, padY: 7, maxW: SW - TX * 2 + 8, gap: 12, seed: "cv-tags", rotAmp: 1, dyAmp: 1.2, off: { i: 1, dy: 3 }, rule: [2, 2.6] });
  const sheetContent = `${S.typedLines("type", lines, { x: TX, y: tb, lh: LH, size: DSZ, seed: "cv-d", jit: 0.7 })}${tagsIn.svg}`;
  const sheet = S.sheet({ k: "s1", x: sx, y: sy, w: SW, h: SH, rot: -0.8, seed: "cv-sheet", content: sheetContent });

  // the screenshot, taped at two corners, riding up over the top edge of the folder
  const PW = 316, PH = Math.round((PW * 295) / 640), PX = 466, PY = -12;
  const photo = S.photoFrame({ x: PX, y: PY, w: PW, h: PH, rot: 2.2, href: photoUri("voltguard.jpg"), filt: xer,
    extra: `${tape({ x: 10, y: 2, rot: -38, w: 78, seed: "cv-t1" })}${tape({ x: PW - 8, y: 0, rot: 34, w: 70, seed: "cv-t2" })}` });

  // LIVE DEMO: a red stamp pressed across the lower-right corner of the print. It sits on the screenshot and the kraft only, never on typed text.
  const live = S.inkBox({ lines: ["LIVE DEMO"], x: 628, y: 106, size: 30, track: 80, color: INK.red, dbl: true, rot: -6, padX: 14, padY: 9, rule: 3.2, seed: "cv-live", op: 0.95 });

  // the link line sits on the kraft under the sheet; a cup was set down there and the sheet lies over the top of the ring
  const cta = S.cta({ x: F.w - 20, y: sy + SH + 40, size: 30, arrow: "marker", seed: "cv-cta" });
  S.wear(F.w - 200, sy + SH + 28, 70, 22);
  const stain = S.cupRing({ cx: 392, cy: sy + SH - 6, r: 47, seed: "cv-ring", clip: fol.clipId, dir: 120, flecks: 6 });

  const body = `${desk}
${fol.open}
${kicker}
${name}
${stain}
${sheet}
${S.clipArt(47, 134, -8, 1.15)}
${photo}
${live.svg}
${cta.svg}
${fol.close}`;
  return { file: c.file, doc: S.finish({ body, title: altOf(c), desc: "A manila folder on a black desk with the VOLTGUARD dashboard screenshot taped in and a red LIVE DEMO stamp." }), info: { H, lines: lines.length, SH, tagRows: tagsIn.rows } };
}

// ── 01, phone cut: the same folder drawn natively at 336 (the width of a phone's column at 390 px), so the type is shown at its own size
//    and not at 0.39 of it. Served with <picture><source media="(max-width: 600px)">; the desktop card above is unchanged. ─────────────
function voltguardM() {
  const c = CARDS.voltguard, W = 336, DSZ = 18, LH = 25, TS = 15, FW = 316;
  const SW = 292, TX = 20, lines = wrap("type", c.desc, SW - TX * 2, { size: DSZ }), tb = 12 + DSZ * 0.8;
  // chip rows, counted by the same tagRow that will draw them (a throwaway scene), so the sheet is exactly as tall as it needs to be
  const tagOpts = { tags: c.tags, x: TX - 2, size: TS, padX: 8, padY: 5, maxW: SW - TX * 2 + 4, gap: 9, seed: "cm-tags", rotAmp: 1, dyAmp: 1.1, off: { i: 1, dy: 2 } };
  const rows = scene("m0", W, 100).tagRow({ ...tagOpts, y: 0 }).rows;
  const chipH = TS * 1.28 + 10 - TS * 0.1, rowH = chipH + 8, tagY = tb + (lines.length - 1) * LH + 24 + chipH / 2, SH = Math.round(tagY + (rows - 1) * rowH + chipH / 2 + 16);
  const PW = 256, PH = Math.round((PW * 295) / 640), PY = 110, sx = 12, sy = PY + PH + 8 + 26, FH = sy + SH + 34 + 24, FY = 50, H = Math.round(FY + FH + 7 + 18);
  const S = scene("cm", W, H);
  const xer = S.xerox("xr", { lift: 0.42, contrast: 1.8, dark: "#1b130d", light: "#f0dcb0" });
  const F = { x: 10, y: FY, w: FW, h: FH, rot: -0.6 };
  const fol = S.folder({ ...F, tab: { x: 18, w: 218, h: 34, sl: 12 }, back: { dx: 6, dy: 6, rot: 0.8, tab: { x: 196, w: 104, h: 26, sl: 10 } }, seed: "cm", tone: TONES.a });
  const kicker = S.label({ x: 28, y: -29, w: 198, h: 24, rot: -0.5, text: "01 · FLAGSHIP PROJECT", size: 14, seed: "cm-k" });
  const nm = S.display("nm", c.name, 64), NX = 16, NY = 78;
  S.wear(NX + nm.w * 0.62, NY - 30, 70, 34);
  const tagsIn = S.tagRow({ ...tagOpts, y: tagY });
  const sheet = S.sheet({ k: "s1", x: sx, y: sy, w: SW, h: SH, rot: -0.7, seed: "cm-sheet", content: `${S.typedLines("type", lines, { x: TX, y: tb, lh: LH, size: DSZ, seed: "cm-d" })}${tagsIn.svg}` });
  const photo = S.photoFrame({ x: 36, y: PY, w: PW, h: PH, rot: 1.4, href: photoUri("voltguard.jpg"), filt: xer,
    extra: `${tape({ x: 8, y: 2, rot: -38, w: 58, seed: "cm-t1" })}${tape({ x: PW - 6, y: 0, rot: 34, w: 54, seed: "cm-t2" })}` });
  const live = S.inkBox({ lines: ["LIVE DEMO"], x: 36 + PW - 76, y: PY + PH - 24, size: 20, track: 80, color: INK.red, dbl: true, rot: -6, padX: 10, padY: 6, rule: 2.6, seed: "cm-live", op: 0.95 });
  const cta = S.cta({ x: FW - 18, y: sy + SH + 34, size: 24, arrow: "marker", seed: "cm-cta" });
  S.wear(FW - 130, sy + SH + 24, 60, 18);
  const stain = S.cupRing({ cx: 46, cy: sy + SH - 8, r: 34, seed: "cm-ring", clip: fol.clipId, dir: 120, flecks: 6 });
  const body = `${S.desk()}\n${fol.open}\n${kicker}\n${S.nameInk(nm, NX, NY)}\n${stain}\n${sheet}\n${S.clipArt(11, sy + 26, -8, 0.9)}\n${photo}\n${live.svg}\n${cta.svg}\n${fol.close}`;
  return { file: "case-voltguard-m.svg", doc: S.finish({ body, title: altOf(c), desc: "A manila folder on a black desk with the VOLTGUARD dashboard screenshot taped in and a red LIVE DEMO stamp, drawn for a phone-width column." }), info: { H, lines: lines.length, SH, rows } };
}

// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// the six small cards: 410 wide, native. Six objects, not six skins of one card.
// ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════

// ── 02 KisanSetu: a legal pad page. Yellow stock, pale blue rules, a double red margin, the name and the stack written in ballpoint,
//    the description typed on the rules. The pad runs off the left and bottom edges of the desk. ─────────────────────────────────
function kisansetu() {
  const c = CARDS.kisansetu, W = CARD, H = ROW.a, S = scene("ck", W, H, { frame: FRAME }), desk = S.desk();
  const PG = { x: -36, y: 52, w: 426, h: 470, rot: -1.4 }, R0 = 110, RL = 27, MX = 72, TX = 92;
  const lines = wrap("type", c.desc, 300, { size: DS }), rule = (i) => R0 + RL * i;
  const blue = "#7f9ab4";
  let content = `<path d="${Array.from({ length: 16 }, (_, i) => `M0 ${rule(i)}H${PG.w}`).join("")}" stroke="${blue}" stroke-opacity=".52" stroke-width="1.1" fill="none"/>`
    + `<path d="M0 ${R0}H${PG.w}" stroke="${blue}" stroke-opacity=".8" stroke-width="1.7" fill="none"/>`
    + `<path d="M${MX} 0V${PG.h}M${MX + 4.5} 0V${PG.h}" stroke="#b5483c" stroke-opacity=".72" stroke-width="1.2" fill="none"/>`
    + `<path d="M0 13H${PG.w}" stroke="#a39358" stroke-opacity=".65" stroke-width="1.2" stroke-dasharray="1.3 4.4" fill="none"/>`;
  const title = S.handLine(c.name, { x: TX - 10, y: R0 - 24, size: 60, sw: 1, seed: "ck-title", rot: -0.8, lean: 0.8, bob: 1, caps: { S: 1.45 } });
  const num = S.handLine(c.n, { x: PG.w - 36, y: R0 - 30, size: 40, sw: 0.9, seed: "ck-n", anchor: "end", rot: 2 });
  content += title.svg + num.svg;
  content += S.typedLines("type", lines, { x: TX, y: rule(1) - 6, lh: RL, size: DS, seed: "ck-d" });
  // the stack, two to a line on the rules: typed (the marginal hand turns an a into an o at this size, and a name has to be read exactly),
  // each with a hand-inked bullet
  const cols = [TX + 8, TX + 152], rows = [rule(5) - 5, rule(6) - 5];
  c.tags.forEach((t, i) => {
    const x = cols[i % 2], y = rows[Math.floor(i / 2)] + (i % 2 ? 1 : -0.5);
    content += dot(x - 13, y - 6.5, 3.4, { fill: INK.blue, seed: "ck-b" + i }) + S.typed("typeBold", t, { x, y, size: 17, track: 30, seed: "ck-t" + i, jit: 0.4 });
  });
  // the link, written the way a person writes "go here": the words, then an arrow
  const go = S.handLine("view repository", { x: PG.w - 96, y: rule(8) - 5, size: 30, sw: 0.9, anchor: "end", seed: "ck-go", rot: -0.5 });
  content += go.svg + scrawlArrow(PG.w - 88, rule(8) - 12, PG.w - 42, rule(8) - 17, { w: 3.1, fill: INK.blue, seed: "ck-ar", rough: 0.5, curve: 0.08, head: 12 });
  // the head of the pad: gummed red tape on a board, the page glued under it
  const head = `<rect x="-8" y="-34" width="${PG.w + 16}" height="38" fill="#7f2b22"/><rect x="-8" y="-34" width="${PG.w + 16}" height="6" fill="#a54a3c" opacity=".55"/><rect x="-8" y="-6" width="${PG.w + 16}" height="10" fill="#561b15" opacity=".65"/><rect x="-8" y="-34" width="${PG.w + 16}" height="38" fill="url(#${S.P}gr)" opacity=".28"/>`;
  const common = { x: PG.x, y: PG.y, w: PG.w, h: PG.h, rot: PG.rot, rim: YELLOW.hi };
  const stack = [
    S.sheet({ ...common, k: "bk", x: PG.x + 6, y: PG.y + 9, seed: "ck-bk", fill: "#8d7b5d", lo: "#5f503a", hi: "#a5916d", rim: "#8d7b5d", mottle: 0.6, tooth: 0.24 }),
    S.sheet({ ...common, k: "p3", x: PG.x + 4, y: PG.y + 5.6, seed: "ck-p3", ...YELLOW, fill: "#d3c382", shadow: false }),
    S.sheet({ ...common, k: "p2", x: PG.x + 2, y: PG.y + 2.8, seed: "ck-p2", ...YELLOW, fill: "#dbcb8b", shadow: false }),
  ].join("\n");
  const page = S.sheet({ ...common, k: "p1", seed: "ck-p1", ...YELLOW, rim: YELLOW.hi, mottle: 0.5, content, over: head });
  const body = `${desk}\n${stack}\n${page}`;
  return { file: c.file, doc: S.finish({ body, title: altOf(c), desc: "A yellow legal pad page lying on a black desk, ruled in blue with a red margin: the name KisanSetu and its stack written in ballpoint, the description typed." }), info: { H, lines: lines.length } };
}

// ── 03 3D Portfolio World: a plotted drawing sheet taped to the desk. The camera's route through the seven zones of the world (the
//    zone names are the repository README's own), a note, and a title block that carries the name, the number, the stack and the link. ──
function portfolio() {
  const c = CARDS.portfolio, W = CARD, H = ROW.a, S = scene("cp", W, H, { frame: FRAME }), desk = S.desk();
  const SHT = { x: 24, y: 26, w: 376, h: 362, rot: 0.9 }, m = 9, bw = SHT.w - 2 * m, MAPH = 102, TB = 84;
  const lines = wrap("type", c.desc, bw - 20, { size: DS });
  const ZONES = ["Core", "Orbit", "Lab", "Matrix", "Journey", "Terminal", "End"], NY = [0.66, 0.3, 0.54, 0.4, 0.66, 0.33, 0.5], NX = [0, 4, -5, 7, -3, 5, 0];
  const grey = "#b3ab9a";
  // the map: a faint plotter grid, the zones as ringed points, the route over it in red marker (the one hand-made thing on the sheet)
  const pts = ZONES.map((_, i) => [m + 28 + ((bw - 56) / 6) * i + NX[i], m + NY[i] * MAPH]);
  let map = `<path d="${Array.from({ length: Math.floor(bw / 17) }, (_, i) => `M${m + 8 + i * 17} ${m}v${MAPH}`).join("")}${Array.from({ length: 6 }, (_, i) => `M${m} ${m + 8 + i * 17}h${bw}`).join("")}" stroke="${grey}" stroke-opacity=".5" stroke-width=".8" fill="none"/>`;
  const cr = (i, t) => {                                                        // Catmull-Rom through the zones
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)], t2 = t * t, t3 = t2 * t;
    return [0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3));
  };
  const path = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 24; k++) path.push(cr(i, k / 24)); path.push(pts[pts.length - 1]);
  const cum = [0]; for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const at = (s) => { let j = 1; while (j < cum.length - 1 && cum[j] < s) j++; const t = (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1); return [path[j - 1][0] + (path[j][0] - path[j - 1][0]) * t, path[j - 1][1] + (path[j][1] - path[j - 1][1]) * t]; };
  const total = cum[cum.length - 1], rr = makeRnd("cp-route");
  let route = "";
  for (let s = 8; s < total - 6; s += 15 + rr() * 2.5) route += brush([at(s), at(s + 4.5), at(s + 9 + rr() * 1.5)], { w: 2.4, fill: INK.blue, rough: 0.3, seed: "cp-d" + Math.round(s), taper: [0.85, 0.6], smooth: true });
  pts.forEach(([x, y], i) => {
    const nb = [pts[i - 1], pts[i + 1]].filter(Boolean), below = nb.reduce((a, p) => a + p[1], 0) / nb.length < y;   // a valley: the label hangs under it; a crest: it sits above
    if (i === 0) map += `<circle cx="${n1(x)}" cy="${n1(y)}" r="7" fill="none" stroke="${INK.black}" stroke-width="1.5"/>`;
    if (i === pts.length - 1) map += `<rect x="${n1(x - 4.5)}" y="${n1(y - 4.5)}" width="9" height="9" fill="${INK.black}"/>`;
    else map += `<circle cx="${n1(x)}" cy="${n1(y)}" r="4.2" fill="${PRINT.hi}" stroke="${INK.black}" stroke-width="1.8"/>`;
    map += S.typed("type", ZONES[i], { x, y: below ? y + 21 : y - 10, size: 14, track: 10, anchor: "middle", fill: INK.black, seed: "cp-z" + i, op: 0.92 });
  });
  map = `<g clip-path="url(#cpmc)">${map}<g transform="translate(1.6 1.2)">${route}</g></g>`;
  S.add(`<clipPath id="cpmc"><rect x="${m}" y="${m}" width="${bw}" height="${MAPH}"/></clipPath>`);

  // the note, and the link set in the sheet's own cell
  const dY = m + MAPH + 32, dLast = dY + (lines.length - 1) * 25;
  const note = S.typedLines("type", lines, { x: m + 11, y: dY, lh: 25, size: DS, seed: "cp-d" });
  const ctaY = dLast + 40, cta = S.cta({ x: SHT.w - m - 12, y: ctaY, size: 22, seed: "cp-cta", words: c.cta });
  const underline = `<path d="M${n1(cta.x0 - 3)} ${n1(ctaY + 8)}h${n1(cta.w + 6)}" stroke="${INK.black}" stroke-width="1.6"/>`;
  // the title block: name and number in a heavy cell, the stack in four cells under it
  const tY = SHT.h - m - TB, nmw = SHT.w - m - 84;
  const nm = S.display("nm", c.name, 33), nn = S.display("nn", c.n, 33);
  S.wear(m + 100, tY + 24, 80, 22);
  const tcw = c.tags.map((t) => S.tw("typeBold", t, 15, 40) + 20), spare = (bw - tcw.reduce((a, b) => a + b, 0)) / c.tags.length;
  let cx = m, techCells = "";
  c.tags.forEach((t, i) => {
    const w = tcw[i] + spare;
    techCells += `<path d="M${n1(cx)} ${tY + 48}v${TB - 48}" stroke="${INK.black}" stroke-width="1.6"/>` + S.typed("typeBold", t, { x: cx + w / 2, y: tY + 48 + (TB - 48) / 2 + 5, size: 15, track: 40, anchor: "middle", fill: INK.black, seed: "cp-tc" + i });
    cx += w;
  });
  const block = `<path d="M${m} ${tY}h${bw}M${m} ${tY + 48}h${bw}M${nmw} ${tY}v48" stroke="${INK.black}" stroke-width="1.8" fill="none"/>${S.inkName(nm, m + 14, tY + 36)}${S.inkName(nn, nmw + 20, tY + 36)}${techCells}`;
  const frameLines = `<rect x="${m}" y="${m}" width="${bw}" height="${SHT.h - 2 * m}" fill="none" stroke="${INK.black}" stroke-width="2.4"/><path d="M${m} ${m + MAPH}h${bw}" stroke="${INK.black}" stroke-width="1.8"/>`;
  // the sheet came folded: one crease across, one down, pale where the fold caught the light
  const crease = `<path d="M0 ${n1(SHT.h * 0.5)}H${SHT.w}M${n1(SHT.w * 0.52)} 0V${SHT.h}" stroke="#6f6656" stroke-opacity=".17" stroke-width="1.2" fill="none"/><path d="M0 ${n1(SHT.h * 0.5 + 1.4)}H${SHT.w}M${n1(SHT.w * 0.52 + 1.4)} 0V${SHT.h}" stroke="#fff" stroke-opacity=".5" stroke-width="1" fill="none"/>`;
  const content = `${map}${frameLines}${note}${cta.svg}${underline}${block}${crease}`;
  const sheet = S.sheet({ k: "s1", x: SHT.x, y: SHT.y, w: SHT.w, h: SHT.h, rot: SHT.rot, seed: "cp-s", ...PRINT, rim: PRINT.hi, mottle: 0.4, content });
  const body = `${desk}\n${sheet}\n${tape({ x: 46, y: 42, rot: -36, w: 66, seed: "cp-t1" })}${tape({ x: 380, y: 38, rot: 34, w: 64, seed: "cp-t2" })}`;
  return { file: c.file, doc: S.finish({ body, title: altOf(c), desc: "A plotted drawing sheet taped to a black desk: a map of the camera's route through seven connected zones with the route drawn over it in red marker, a typed note and a title block." }), info: { H, lines: lines.length, ctaY, tY } };
}

// ── 04 DIVI Speciality Clinics: a Polaroid of the live site, the name written under it in marker, a typed URL strip across its edge
//    and a typed note tucked under it. No folder. ────────────────────────────────────────────────────────────────────────────────
function divi() {
  const c = CARDS.divi, W = CARD, H = ROW.b, S = scene("cd", W, H, { frame: FRAME }), desk = S.desk();
  const xer = S.xerox("xr", { lift: 0.8, contrast: 1.3, dark: "#1b130d", light: "#f0dcb0" });
  const POL = { x: 36, y: 30, w: 276, rot: -2.4, pad: 12, bottom: 62 }, ph = Math.round((POL.w * 315) / 480);
  // the note, tucked under the print
  const NT = { x: 84, y: 240, w: 312, h: 172, rot: 1.4 }, lines = wrap("type", c.desc, NT.w - 34, { size: DS });
  const tags = S.tagRow({ tags: c.tags, x: 18, y: 117, size: 16, padX: 8, padY: 5, gap: 10, seed: "cd-t", rotAmp: 1.2, dyAmp: 1.2 });
  const cta = S.cta({ x: NT.w - 18, y: 156, size: 22, seed: "cd-cta", words: c.cta });
  const num = S.handLine(c.n, { x: NT.w - 22, y: 34, size: 34, sw: 0.9, seed: "cd-n", anchor: "end", rot: 4 });
  const note = S.sheet({ k: "n1", x: NT.x, y: NT.y, w: NT.w, h: NT.h, rot: NT.rot, seed: "cd-n", ...PAPER, mottle: 0.5,
    content: `${S.typedLines("type", lines, { x: 18, y: 62, lh: 25, size: DS, seed: "cd-d" })}${tags.svg}${cta.svg}${num.svg}` });
  // the print: marker caption on the white border, the address typed on a strip stuck over the lower edge of the picture
  const urlW = Math.round(S.tw("typeBold", c.url, 14, 40) + 22);
  const cap = S.handLine(c.name, { x: 4, y: ph + 38, size: 28, fill: "#1a1816", sw: 1.1, seed: "cd-cap", rot: -0.4, lean: 0.9, bob: 1, op: 0.96, caps: { S: 1.45 } });
  const strip = `<g transform="translate(${n1(POL.w - urlW + 10)} ${n1(ph - 14)}) rotate(1.6 ${n1(urlW / 2)} 12)" filter="url(#${S.P}sm)"><rect width="${urlW}" height="25" fill="${PAPER.hi}"/><rect width="${urlW}" height="25" fill="url(#${S.P}gr)" opacity=".16"/>${S.typed("typeBold", c.url, { x: 11, y: 17.5, size: 14, track: 40, seed: "cd-url" })}</g>`;
  const photo = S.photoFrame({ x: POL.x, y: POL.y, w: POL.w, h: ph, rot: POL.rot, href: photoUri("divi.jpg"), filt: xer, pad: POL.pad, bottom: POL.bottom, extra: cap.svg + strip });
  const body = `${desk}\n${note}\n${tape({ x: 386, y: 246, rot: 36, w: 64, seed: "cd-t1" })}\n${photo}`;
  return { file: c.file, doc: S.finish({ body, title: altOf(c), desc: "A Polaroid of the clinic website on a black desk, its name written under it in marker and its address typed on a strip, with a typed note tucked underneath." }), info: { H, lines: lines.length, ph, tagsRight: tags.right } };
}

// ── 05 DIVI Clinic App: a stapled printout lying in an open manila folder, pulled up out of its pocket. The only folder besides the
//    flagship; the tab is on the other side, there is no back panel and no cup ring. The link is printed on the pocket. ─────────────
function diviapp() {
  const c = CARDS.diviapp, W = CARD, H = ROW.b, S = scene("ca", W, H, { frame: FRAME }), desk = S.desk();
  const F = { x: 14, y: 80, w: 382, h: 324, rot: 1.2 }, TB = { x: 256, w: 124, h: 30, sl: 11 };
  const fol = S.folder({ ...F, tab: TB, seed: "ca", tone: TONES.b });
  const tab = S.label({ x: TB.x + 11, y: -TB.h + 4, w: TB.w - 22, h: 24, rot: 0.3, text: "05 · DIVI", size: 15, seed: "ca-k" });
  // the printout (folder-local frame): its head stands above the folder, its foot is under the pocket
  const PG = { x: 10, y: -50, w: 246, h: 330, rot: -2.4 }, TXL = 18, TXW = PG.w - TXL - 10, POCKET = 250;
  const lines = wrap("type", c.desc, TXW, { size: DS });
  const nm = S.display("nm", c.name, 38);
  S.wear(TXL + 100, 60, 80, 24);
  const rule = `<path d="M${TXL} 92H${PG.w - 12}" stroke="${INK.black}" stroke-width="2"/><path d="M${TXL} 96.5H${PG.w - 12}" stroke="${INK.black}" stroke-width=".8"/>`;
  const list = c.tags.map((t, i) => S.typed("typeBold", "- " + t, { x: TXL, y: 212 + i * 23, size: 16, track: 40, seed: "ca-l" + i })).join("");
  const content = `${S.inkName(nm, TXL, 76)}${rule}${S.typedLines("type", lines, { x: TXL, y: 126, lh: 24, size: DS, seed: "ca-d" })}${list}`;
  const common = { x: PG.x, y: PG.y, w: PG.w, h: PG.h, rot: PG.rot, ...PRINT, rim: PRINT.hi, mottle: 0.4 };
  const under = S.sheet({ ...common, k: "p2", x: PG.x + 7, y: PG.y + 5, rot: PG.rot + 2, seed: "ca-p2", fill: "#e5e1d6" });
  const page = S.sheet({ ...common, k: "p1", seed: "ca-p1", content, over: S.staple(22, 20, 38, 23) });
  const pocket = S.flap({ w: F.w, h: F.h, y1: POCKET, y2: POCKET + 5, seed: "ca", tone: TONES.b });
  const cta = S.cta({ x: F.w - 26, y: POCKET + 50, size: 24, seed: "ca-cta" });
  S.wear(F.w - 120, POCKET + 40, 70, 20);
  const body = `${desk}\n${fol.open}\n${tab}\n${under}\n${page}\n${pocket}\n${cta.svg}\n${fol.close}`;
  return { file: c.file, doc: S.finish({ body, title: altOf(c), desc: "An open manila folder on a black desk with a stapled printout pulled up out of its pocket: the name, a typed description and the stack on the page, the repository link printed on the pocket." }), info: { H, lines: lines.length } };
}

// ── 06 LangChain Agent API: a clipboard. Dark hardboard, a steel clip, a typed sheet with its checklist ticked in ballpoint, the
//    number on a strip of masking tape. ───────────────────────────────────────────────────────────────────────────────────────────
function langchain() {
  const c = CARDS.langchain, W = CARD, H = ROW.c, S = scene("cl", W, H, { frame: FRAME }), P = S.P, desk = S.desk();
  const BD = { x: 34, y: 10, w: 342, h: H - 20, r: 10, rot: -0.6 };
  const rr = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
  S.add(`<clipPath id="${P}bdc"><path d="${rr(0, 0, BD.w, BD.h, BD.r)}"/></clipPath>`);
  const face = S.surf({ w: BD.w, h: BD.h, fill: "#5a3e26", lo: "#35241a", hi: "#7b5b3b", seed: P + "board", mottle: 0.7, vig: 0.55, tooth: 0.24, clip: `${P}bdc` });

  // the sheet (board-local frame)
  const SW = 296, SH = 362, SX = 23, SY = 34, TXL = 22, TXW = SW - 2 * TXL, DL = 24;
  const lines = wrap("type", c.desc, TXW, { size: DS });
  const nm = S.display("nm", c.name, 31);
  S.wear(TXL + 150, 50, 80, 22);
  const d0 = 114, ry = d0 + (lines.length - 1) * DL + 28, r1y = ry + 32, r2y = r1y + 29, ctaY = r2y + 48;
  let content = S.inkName(nm, TXL, 68);
  content += `<path d="M${TXL} 80H${SW - TXL}" stroke="${INK.black}" stroke-width="2.2"/><path d="M${TXL} 84.5H${SW - TXL}" stroke="${INK.black}" stroke-width=".8"/>`;
  content += S.typedLines("type", lines, { x: TXL, y: d0, lh: DL, size: DS, seed: "cl-d" });
  content += `<path d="M${TXL} ${ry}H${SW - TXL}" stroke="${INK.black}" stroke-width="1.3" stroke-dasharray="1.5 4.2" stroke-linecap="round"/>`;
  // the stack as an inspection checklist: a printed box for each, ticked in blue ballpoint
  c.tags.forEach((t, i) => {
    const x = TXL + (i % 2) * 112, y = i < 2 ? r1y : r2y;
    content += `<rect x="${x}" y="${y - 13}" width="15" height="15" fill="none" stroke="${INK.black}" stroke-width="1.7"/>${scrawlCheck(x + 8, y - 7, 22, { fill: INK.blue, seed: "cl-c" + i, rough: 0.45 })}${S.typed("typeBold", t, { x: x + 25, y: y - 0.5, size: 16, track: 40, seed: "cl-t" + i })}`;
  });
  const cta = S.cta({ x: SW - TXL, y: ctaY, size: 22, seed: "cl-cta", words: c.cta });
  content += cta.svg;
  const sheet = S.sheet({ k: "s1", x: SX, y: SY, w: SW, h: SH, rot: 0.7, seed: "cl-s", ...PRINT, rim: PRINT.hi, mottle: 0.4, content });

  // the clip: three flat tones of steel, a slot, two rivets
  const ck = (cx, cy) => `<g transform="translate(${cx} ${cy})"><rect x="-57" y="-15" width="118" height="40" rx="7" fill="#000" opacity=".4"/><rect x="-59" y="-19" width="118" height="38" rx="6" fill="#8d877c"/><rect x="-57" y="-17" width="114" height="13" rx="4" fill="#bdb7aa"/><rect x="-59" y="8" width="118" height="11" rx="5" fill="#69645b"/><rect x="-23" y="-7" width="46" height="9" rx="4.5" fill="#46423b"/><rect x="-22" y="-6.2" width="44" height="2" rx="1" fill="#000" opacity=".35"/><circle cx="-45" cy="-2" r="4" fill="#5f5a51"/><circle cx="-45.8" cy="-2.9" r="1.3" fill="#d9d3c6"/><circle cx="45" cy="-2" r="4" fill="#5f5a51"/><circle cx="44.2" cy="-2.9" r="1.3" fill="#d9d3c6"/><rect x="-59" y="-19" width="118" height="38" rx="6" fill="none" stroke="#3b3730" stroke-opacity=".7" stroke-width="1.2"/></g>`;
  const tag = `<g transform="translate(62 22) rotate(-8)">${S.typed("typeBold", c.n, { x: 0, y: 8.5, size: 25, track: 80, anchor: "middle", fill: "#1a1816", seed: "cl-n", op: 0.92 })}</g>`;
  const board = `<g transform="translate(${BD.x} ${BD.y}) rotate(${BD.rot} ${BD.w / 2} ${BD.h / 2})"><g filter="url(#${P}sh)"><path d="${rr(0, 0, BD.w, BD.h, BD.r)}" fill="#2a1c11"/>${face}<path d="${rr(1, 1, BD.w - 2, BD.h - 2, BD.r - 1)}" fill="none" stroke="#9a7650" stroke-opacity=".5" stroke-width="1.4"/></g>${sheet}${ck(BD.w / 2, 24)}${tape({ x: 62, y: 22, rot: -8, w: 68, h: 28, seed: "cl-t1" })}${tag}</g>`;
  return { file: c.file, doc: S.finish({ body: `${desk}\n${board}`, title: altOf(c), desc: "A clipboard on a black desk: a typed sheet under a steel clip with the name, the description, the stack as a checklist ticked in blue ballpoint and the repository link, the number on a strip of masking tape." }), info: { H, lines: lines.length, ctaY, SH } };
}

// ── 07 Airtel Care Desk: a till receipt, torn off at the cutter and hanging off the bottom of the desk. The one red marker mark in the
//    set is the underline under "synthetic telecom data". ─────────────────────────────────────────────────────────────────────────
function airtel() {
  const c = CARDS.airtel, W = CARD, H = ROW.c, S = scene("cr", W, H, { frame: FRAME }), desk = S.desk();
  const RC = { x: 50, y: 14, w: 292, h: 520, rot: 1.6 }, TXL = 20, TXW = RC.w - 2 * TXL, DL = 24, ink = "#25221e";
  const outline = S.sawOutline(RC.w, RC.h, "cr", { top: true, bottom: false });
  const lines = wrap("type", c.desc, TXW, { size: DS });
  const nm = S.display("nm", c.name, 38);
  S.wear(RC.w / 2 - 30, 52, 80, 24);
  const dash = (y, sw = 1.6) => `<path d="M${TXL} ${y}H${RC.w - TXL}" stroke="${ink}" stroke-width="${sw}" stroke-dasharray="6 4.2" fill="none"/>`;
  const d0 = 124, li = lines.findIndex((l) => l.includes("synthetic telecom data"));
  if (li < 0) throw new Error("07: 'synthetic telecom data' is split across two lines; change the wrap width");
  const ux = TXL + S.tw("type", lines[li].slice(0, lines[li].indexOf("synthetic")), DS), uw = S.tw("type", "synthetic telecom data", DS);
  const dEnd = d0 + (lines.length - 1) * DL, i0 = dEnd + 48, ctaY = i0 + 2 * 24 + 56;
  let content = S.inkName(nm, (RC.w - nm.w) / 2, 68, ink);
  const no = "NO. " + c.n, noW = S.tw("typeBold", no, 15, 140) / 2 + 12;
  content += S.typed("typeBold", no, { x: RC.w / 2, y: 95, size: 15, track: 140, anchor: "middle", fill: ink, seed: "cr-no" });
  content += `<path d="M${TXL} 90.5H${RC.w / 2 - noW}M${RC.w / 2 + noW} 90.5H${RC.w - TXL}" stroke="${ink}" stroke-width="1.6" stroke-dasharray="6 4.2" fill="none"/>`;
  content += S.typedLines("type", lines, { x: TXL, y: d0, lh: DL, size: DS, fill: ink, seed: "cr-d" });
  content += scrawlUnderline(ux - 2, ux + uw + 2, d0 + li * DL + 8, { w: 3.4, fill: INK.red, seed: "cr-u", rough: 0.55 });
  content += dash(dEnd + 21);
  c.tags.forEach((t, i) => { content += S.typed("typeBold", "* " + t.toUpperCase(), { x: TXL, y: i0 + i * 24, size: 16, track: 40, fill: ink, seed: "cr-i" + i }); });
  content += dash(i0 + 2 * 24 + 22) + dash(i0 + 2 * 24 + 27, 1.2);
  const cta = S.cta({ x: RC.w / 2, y: ctaY, size: 26, align: "middle", fill: ink, seed: "cr-cta" });
  content += cta.svg;
  const rb = makeRnd("cr-bar"), barY = ctaY + 22;
  let bx = 44, bars = "";
  while (bx < RC.w - 44) { const w = [1.6, 2.4, 3.2, 4.4][Math.floor(rb() * 4)]; if (rb() < 0.64) bars += `M${n1(bx)} ${barY}h${w}v46h${-w}z`; bx += w + [1.6, 2.4, 3.2][Math.floor(rb() * 3)]; }
  content += `<path d="${bars}" fill="${ink}" opacity=".88"/>`;
  const receipt = S.sheet({ k: "rc", x: RC.x, y: RC.y, w: RC.w, h: RC.h, rot: RC.rot, seed: "cr-s", ...THERMAL, rim: THERMAL.hi, mottle: 0.35, outline, content });
  return { file: c.file, doc: S.finish({ body: `${desk}\n${receipt}`, title: altOf(c), desc: "A till receipt on a black desk, torn off at the cutter and hanging off the bottom edge: the name, the description with the words synthetic telecom data underlined in red marker, the stack as item lines and the repository link, with a barcode." }), info: { H, lines: lines.length, li, ctaY, barEnd: barY + 46 } };
}

const BUILDERS = { voltguard, voltguardM, kisansetu, portfolio, divi, diviapp, langchain, airtel };

for (const [key, fn] of Object.entries(BUILDERS)) {
  if (ONLY.length && !ONLY.includes(key)) continue;
  const { file, doc, info } = fn();
  writeSvg(`${OUT}/${file}`, doc);
  if (info && process.env.CASE_INFO) console.log("   ", JSON.stringify(info));
}
