// Zero-dependency TrueType glyph extractor.
// github.com cannot load custom fonts for SVG-in-<img>, so display type is converted to vector outlines.
// This script parses five .ttf files and writes scripts/lib/glyphs.json: outlines (font units, y-up), advances and
// kerning for a fixed character set. scripts/lib/type.mjs turns that into SVG <path> strings.
//
//   node scripts/extract-glyphs.mjs <fontsDir>
//
// <fontsDir> must contain: Anton-Regular.ttf  CourierPrime-Regular.ttf  CourierPrime-Bold.ttf
//                          DMSerifDisplay-Regular.ttf  DMSerifDisplay-Italic.ttf     (all SIL OFL 1.1, see assets/fonts/NOTICE.md)
// Font files are untrusted input: they are only ever parsed as bytes here, never executed. Every read is bounds-checked by DataView.
//
// Parsed: head maxp hhea hmtx loca glyf (simple + composite, with scale / 2x2 transforms, offsets, point matching) cmap (4, 12)
//         OS/2 name kern (format 0) GPOS 'kern' (PairPos 1 + 2, Coverage 1/2, ClassDef 1/2, Extension lookups).
// Quadratic outlines: on/off-curve rules incl. implied on-curve midpoints between consecutive off-curve points.
//
// glyphs.json: { <fontKey>: { name, upm, ascent, descent, capHeight, xHeight, glyphs: { "<char>": { w, d } }, kern: { "<left><right>": units } } }
//   w = advance, d = path in integer font units, y UP as in the font, fill-rule nonzero (counters are opposite-direction contours):
//   M x y (first contour) / m dx dy (later contours, relative to the previous contour start), then relative h v l q t, closed with Z.
//   t is SVG smooth-quadratic: its control point is the reflection of the previous one, accepted when within 1 font unit of the real one.
//   ascent / descent are both positive (hhea). Kerning is the value added to the left glyph advance (negative = tighter).
//   The space glyph has only w. Characters a font lacks are left out and listed in the console report.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const FONT_FILES = {
  anton: "Anton-Regular.ttf",
  type: "CourierPrime-Regular.ttf",
  typeBold: "CourierPrime-Bold.ttf",
  serif: "DMSerifDisplay-Regular.ttf",
  serifItalic: "DMSerifDisplay-Italic.ttf",
};

// A-Z a-z 0-9, space, then punctuation and symbols. Escapes keep look-alike quotes and dashes unambiguous:
// \u2018\u2019 single curly quotes, \u201c\u201d double curly quotes, \u2013 en dash, \u2014 em dash, \u00b7 middle dot, \u2022 bullet,
// \u2192 right arrow, \u2190 left arrow, \u2197 north-east arrow, \u00a7 section, \u00a9 copyright, \u00b0 degree, \u00d7 multiply, \u2026 ellipsis.
export const CHARSET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" +
  " .,:;!?'\"\u2018\u2019\u201c\u201d-\u2013\u2014/\\&()[]#@%+=*_\u00b7\u2022\u2192\u2190\u2197\u00a7\u00a9\u00b0\u00d7\u2026|<>~^$";

// glyphs.json must stay under this many bytes (decimal KB, so it is safe under either reading of "150 KB"). Outlines plus JSON syntax of the
// five fonts come to ~130 KB even with the `t` shorthand, which leaves ~20 KB for kerning.
const BUDGET = 150000;

// DM Serif Display ships ~3,400 class-expanded kerning pairs per style (~33 KB as JSON). To respect BUDGET, fonts with more than
// KERN_PRUNE_ABOVE pairs keep only the pairs that are visible at display sizes. The bar is in 1/1000 em (1 = 0.2 px at 200 px type) and
// depends on the kind of pair: letter-letter pairs matter most in running text, so they keep a low bar; pairs with text punctuation
// (class kerning expands one rule into ' " ‘ ’ “ ” and . , … variants) need more; digits and symbols need the most.
// Anton (22 pairs, tiny in em units because it is condensed, but each one is visible) and Courier Prime (none) are never pruned.
const KERN_PRUNE_ABOVE = 500;
const KERN_BAR = { LL: 18, LP: 45, X: 90 };
const isLetter = (c) => /[A-Za-z]/.test(c);
const isTextPunct = (c) => ".,:;!?'\"\u2018\u2019\u201c\u201d-\u2013\u2014/()\u2026 ".includes(c);
const pairKind = (k) => (isLetter(k[0]) && isLetter(k[1]) ? "LL" : (isLetter(k[0]) && isTextPunct(k[1])) || (isTextPunct(k[0]) && isLetter(k[1])) ? "LP" : "X");

const MAX_DEPTH = 16;        // composite nesting guard
const MAX_POINTS = 100000;   // points in one glyph: stops a hostile composite from multiplying itself into gigabytes
const log = [];       // diagnostics collected while parsing one font
const warn = (m) => { if (!log.includes(m)) log.push(m); };

// ---------------------------------------------------------------------------------------------------------------------
// binary reader: every accessor throws RangeError when out of bounds, so a corrupt file cannot loop or read past the buffer
function reader(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  return {
    size: buf.byteLength,
    u8: (o) => dv.getUint8(o), i8: (o) => dv.getInt8(o),
    u16: (o) => dv.getUint16(o), i16: (o) => dv.getInt16(o),
    u32: (o) => dv.getUint32(o), i32: (o) => dv.getInt32(o),
    f2dot14: (o) => dv.getInt16(o) / 16384,
    tag: (o) => String.fromCharCode(dv.getUint8(o), dv.getUint8(o + 1), dv.getUint8(o + 2), dv.getUint8(o + 3)),
  };
}

function readTables(r) {
  const ver = r.u32(0);
  if (ver === 0x4f54544f) throw new Error("CFF-flavoured OpenType (OTTO): only TrueType (glyf) outlines are supported");
  if (ver !== 0x00010000 && ver !== 0x74727565) throw new Error("not a TrueType font (bad sfnt version 0x" + ver.toString(16) + ")");
  const n = r.u16(4), t = {};
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16, off = r.u32(o + 8), len = r.u32(o + 12);
    if (off + len > r.size) throw new Error(`table ${r.tag(o)} runs past end of file`);
    t[r.tag(o)] = { off, len };
  }
  for (const need of ["head", "maxp", "hhea", "hmtx", "loca", "glyf", "cmap"]) if (!t[need]) throw new Error("missing required table " + need);
  return t;
}

// ---------------------------------------------------------------------------------------------------------------------
// name table (only what we want to print)
function readNames(r, t) {
  const names = {};
  if (!t.name) return names;
  const b = t.name.off, n = r.u16(b + 2), so = b + r.u16(b + 4);
  for (let i = 0; i < n; i++) {
    const o = b + 6 + 12 * i, pid = r.u16(o), lang = r.u16(o + 4), id = r.u16(o + 6), len = r.u16(o + 8), off = so + r.u16(o + 10);
    let s = "";
    if (pid === 3 || pid === 0) for (let k = 0; k + 1 < len; k += 2) s += String.fromCharCode(r.u16(off + k));
    else if (pid === 1) for (let k = 0; k < len; k++) s += String.fromCharCode(r.u8(off + k));
    else continue;
    const english = (pid === 3 && lang === 0x409) || pid === 1 || pid === 0;
    if (!(id in names) || (english && !names[id].english)) names[id] = { s, english };
  }
  return Object.fromEntries(Object.entries(names).map(([k, v]) => [k, v.s]));
}

// ---------------------------------------------------------------------------------------------------------------------
// cmap: returns lookup(codepoint) -> glyph id (0 = missing)
function cmap4(r, off) {
  const segX2 = r.u16(off + 6), seg = segX2 >> 1;
  const endO = off + 14, startO = endO + segX2 + 2, deltaO = startO + segX2, rangeO = deltaO + segX2;
  return (cp) => {
    if (cp > 0xffff) return 0;
    for (let i = 0; i < seg; i++) {
      if (r.u16(endO + 2 * i) < cp) continue;
      const s = r.u16(startO + 2 * i);
      if (s > cp) return 0;
      const ro = r.u16(rangeO + 2 * i), d = r.i16(deltaO + 2 * i);
      if (ro === 0) return (cp + d) & 0xffff;
      const g = r.u16(rangeO + 2 * i + ro + 2 * (cp - s));
      return g === 0 ? 0 : (g + d) & 0xffff;
    }
    return 0;
  };
}
function cmap12(r, off) {
  const n = r.u32(off + 12);
  return (cp) => {
    let lo = 0, hi = n - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1, g = off + 16 + 12 * mid, s = r.u32(g), e = r.u32(g + 4);
      if (cp < s) hi = mid - 1; else if (cp > e) lo = mid + 1; else return r.u32(g + 8) + (cp - s);
    }
    return 0;
  };
}
function readCmap(r, t) {
  const b = t.cmap.off, n = r.u16(b + 2), subs = [];
  for (let i = 0; i < n; i++) {
    const pid = r.u16(b + 4 + i * 8), eid = r.u16(b + 6 + i * 8), off = b + r.u32(b + 8 + i * 8), fmt = r.u16(off);
    const rank = pid === 3 && eid === 10 ? 0 : pid === 0 && eid === 4 ? 1 : pid === 3 && eid === 1 ? 2 : pid === 0 ? 3 : 9;
    if (rank < 9 && (fmt === 4 || fmt === 12)) subs.push({ rank, fn: fmt === 12 ? cmap12(r, off) : cmap4(r, off) });
  }
  if (!subs.length) throw new Error("no usable Unicode cmap subtable (need format 4 or 12)");
  subs.sort((a, b) => a.rank - b.rank);
  return (cp) => { for (const s of subs) { const g = s.fn(cp); if (g) return g; } return 0; };
}

// ---------------------------------------------------------------------------------------------------------------------
// glyf: outlines as contours of {x, y, on} points in font units, y-up
function readSimple(r, o, nc) {
  const ends = [];
  for (let i = 0; i < nc; i++) ends.push(r.u16(o + 10 + 2 * i));
  for (let i = 1; i < nc; i++) if (ends[i] <= ends[i - 1]) throw new Error("bad endPtsOfContours");
  const np = nc ? ends[nc - 1] + 1 : 0;
  let p = o + 10 + 2 * nc;
  p += 2 + r.u16(p); // skip hinting instructions
  const flags = new Array(np);
  for (let i = 0; i < np;) {
    const f = r.u8(p++); flags[i++] = f;
    if (f & 8) { let rep = r.u8(p++); while (rep-- > 0 && i < np) flags[i++] = f; }
  }
  const xs = new Array(np), ys = new Array(np);
  let v = 0;
  for (let i = 0; i < np; i++) { const f = flags[i]; if (f & 2) { const d = r.u8(p++); v += f & 16 ? d : -d; } else if (!(f & 16)) { v += r.i16(p); p += 2; } xs[i] = v; }
  v = 0;
  for (let i = 0; i < np; i++) { const f = flags[i]; if (f & 4) { const d = r.u8(p++); v += f & 32 ? d : -d; } else if (!(f & 32)) { v += r.i16(p); p += 2; } ys[i] = v; }
  const contours = []; let s = 0;
  for (const e of ends) { const c = []; for (let i = s; i <= e; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) }); contours.push(c); s = e + 1; }
  return contours;
}

function makeGlyphLoader(r, t, numGlyphs) {
  const longLoca = r.i16(t.head.off + 50) === 1;
  const loca = (g) => (longLoca ? r.u32(t.loca.off + 4 * g) : r.u16(t.loca.off + 2 * g) * 2);
  const cache = new Map();
  function load(gid, depth = 0) {
    if (cache.has(gid)) return cache.get(gid);
    if (gid >= numGlyphs) throw new Error("glyph id out of range: " + gid);
    if (depth > MAX_DEPTH) throw new Error("composite glyph nesting too deep");
    const a = loca(gid), b = loca(gid + 1);
    let contours = [], xMin = 0, yMin = 0, xMax = 0, yMax = 0;
    if (b > a) {
      if (b > t.glyf.len) throw new Error("glyph data past end of glyf");
      const o = t.glyf.off + a, nc = r.i16(o);
      xMin = r.i16(o + 2); yMin = r.i16(o + 4); xMax = r.i16(o + 6); yMax = r.i16(o + 8);
      if (nc >= 0) contours = readSimple(r, o, nc);
      else {
        let p = o + 10, flags, total = 0;
        do {
          flags = r.u16(p); const child = r.u16(p + 2); p += 4;
          let a1, a2;
          if (flags & 1) { if (flags & 2) { a1 = r.i16(p); a2 = r.i16(p + 2); } else { a1 = r.u16(p); a2 = r.u16(p + 2); } p += 4; }
          else { if (flags & 2) { a1 = r.i8(p); a2 = r.i8(p + 1); } else { a1 = r.u8(p); a2 = r.u8(p + 1); } p += 2; }
          // x' = xx*x + xy*y ; y' = yx*x + yy*y   (file order for the 2x2 case is xscale, scale01, scale10, yscale = xx, yx, xy, yy)
          let xx = 1, xy = 0, yx = 0, yy = 1;
          if (flags & 0x0008) { xx = yy = r.f2dot14(p); p += 2; }
          else if (flags & 0x0040) { xx = r.f2dot14(p); yy = r.f2dot14(p + 2); p += 4; }
          else if (flags & 0x0080) { xx = r.f2dot14(p); yx = r.f2dot14(p + 2); xy = r.f2dot14(p + 4); yy = r.f2dot14(p + 6); p += 8; }
          const sub = load(child, depth + 1).contours.map((c) => c.map((q) => ({ x: xx * q.x + xy * q.y, y: yx * q.x + yy * q.y, on: q.on })));
          let dx, dy;
          if (flags & 2) { // ARGS_ARE_XY_VALUES
            dx = a1; dy = a2;
            if ((flags & 0x0800) && !(flags & 0x1000)) { dx *= Math.hypot(xx, xy); dy *= Math.hypot(yy, yx); } // SCALED_COMPONENT_OFFSET (FreeType's reading)
          } else { // point matching: parent point a1 lines up with child point a2
            const parent = contours.flat(), kid = sub.flat();
            if (!parent[a1] || !kid[a2]) throw new Error("bad point-matching composite");
            dx = parent[a1].x - kid[a2].x; dy = parent[a1].y - kid[a2].y;
          }
          for (const c of sub) { total += c.length; contours.push(c.map((q) => ({ x: q.x + dx, y: q.y + dy, on: q.on }))); }
          if (total > MAX_POINTS) throw new Error("composite glyph has too many points");
        } while (flags & 0x0020);
      }
    }
    const g = { contours, xMin, yMin, xMax, yMax };
    cache.set(gid, g);
    return g;
  }
  return load;
}

// ---------------------------------------------------------------------------------------------------------------------
// OpenType layout helpers for GPOS
const popcount = (n) => { let c = 0; for (; n; n &= n - 1) c++; return c; };
function coverage(r, o) { // Map glyph -> coverage index
  const fmt = r.u16(o), n = r.u16(o + 2), m = new Map();
  if (fmt === 1) for (let i = 0; i < n; i++) m.set(r.u16(o + 4 + 2 * i), i);
  else if (fmt === 2) for (let i = 0; i < n; i++) { const s = r.u16(o + 4 + 6 * i), e = r.u16(o + 6 + 6 * i), ci = r.u16(o + 8 + 6 * i); for (let g = s; g <= e; g++) m.set(g, ci + g - s); }
  else throw new Error("bad Coverage format " + fmt);
  return m;
}
function classDef(r, o) { // Map glyph -> class (glyphs not listed are class 0)
  const fmt = r.u16(o), m = new Map();
  if (fmt === 1) { const s = r.u16(o + 2), n = r.u16(o + 4); for (let i = 0; i < n; i++) m.set(s + i, r.u16(o + 6 + 2 * i)); }
  else if (fmt === 2) { const n = r.u16(o + 2); for (let i = 0; i < n; i++) { const s = r.u16(o + 4 + 6 * i), e = r.u16(o + 6 + 6 * i), c = r.u16(o + 8 + 6 * i); for (let g = s; g <= e; g++) m.set(g, c); } }
  else throw new Error("bad ClassDef format " + fmt);
  return m;
}

// One PairPos subtable -> fn(g1, g2) returning the first glyph's XAdvance adjustment, or undefined when the subtable does not apply.
function pairSubtable(r, o) {
  const fmt = r.u16(o), cov = coverage(r, o + r.u16(o + 2)), vf1 = r.u16(o + 4), vf2 = r.u16(o + 6);
  const s1 = 2 * popcount(vf1), s2 = 2 * popcount(vf2);
  if (vf1 & ~0x4 & 0xff) warn("GPOS kern value1 has fields besides XAdvance (ignored)");
  if (vf2) warn("GPOS kern value2 present (ignored)");
  const xAdv = (p) => (vf1 & 4 ? r.i16(p + 2 * popcount(vf1 & 3)) : 0);
  if (fmt === 1) {
    const cache = new Map(); // coverage index -> Map(secondGlyph -> value)
    return (g1, g2) => {
      const ci = cov.get(g1); if (ci === undefined) return undefined;
      let m = cache.get(ci);
      if (!m) {
        m = new Map();
        const ps = o + r.u16(o + 10 + 2 * ci), n = r.u16(ps); let p = ps + 2;
        for (let k = 0; k < n; k++) { m.set(r.u16(p), xAdv(p + 2)); p += 2 + s1 + s2; }
        cache.set(ci, m);
      }
      return m.get(g2); // pair absent -> next subtable gets a chance
    };
  }
  if (fmt === 2) {
    const cd1 = classDef(r, o + r.u16(o + 8)), cd2 = classDef(r, o + r.u16(o + 10)), n1 = r.u16(o + 12), n2 = r.u16(o + 14), rec = s1 + s2, base = o + 16;
    return (g1, g2) => {
      if (!cov.has(g1)) return undefined;
      const c1 = cd1.get(g1) ?? 0, c2 = cd2.get(g2) ?? 0;
      if (c1 >= n1 || c2 >= n2) return undefined;
      return xAdv(base + rec * (c1 * n2 + c2)); // covered glyph + valid classes: this subtable decides, even if the value is 0
    };
  }
  warn("PairPos format " + fmt + " not supported");
  return () => undefined;
}

// 'kern' feature of the Latin (or default) script -> list of lookups (each a list of subtable fns) in lookup-index order
function gposKern(r, t) {
  if (!t.GPOS) return null;
  const b = t.GPOS.off, scriptList = b + r.u16(b + 4), featureList = b + r.u16(b + 6), lookupList = b + r.u16(b + 8);
  const feats = [];
  for (let i = 0, n = r.u16(featureList); i < n; i++) {
    const tag = r.tag(featureList + 2 + 6 * i), fo = featureList + r.u16(featureList + 6 + 6 * i), lk = [];
    for (let j = 0, nl = r.u16(fo + 2); j < nl; j++) lk.push(r.u16(fo + 4 + 2 * j));
    feats.push({ tag, lk });
  }
  const scripts = {};
  for (let i = 0, n = r.u16(scriptList); i < n; i++) scripts[r.tag(scriptList + 2 + 6 * i)] = scriptList + r.u16(scriptList + 6 + 6 * i);
  let chosen = [];
  const sc = scripts.latn ?? scripts.DFLT;
  if (sc !== undefined && r.u16(sc)) {
    const ls = sc + r.u16(sc), req = r.u16(ls + 2), idx = [];
    for (let i = 0, n = r.u16(ls + 4); i < n; i++) idx.push(r.u16(ls + 6 + 2 * i));
    if (req !== 0xffff) idx.push(req);
    chosen = idx.map((i) => feats[i]).filter((f) => f && f.tag === "kern");
  }
  if (!chosen.length) chosen = feats.filter((f) => f.tag === "kern"); // fall back to any kern feature
  if (!chosen.length) return null;
  const lookupIdx = [...new Set(chosen.flatMap((f) => f.lk))].sort((a, b) => a - b);
  const lookups = [];
  for (const li of lookupIdx) {
    const lo = lookupList + r.u16(lookupList + 2 + 2 * li);
    let type = r.u16(lo);
    const subs = [];
    for (let k = 0, n = r.u16(lo + 4); k < n; k++) {
      let so = lo + r.u16(lo + 6 + 2 * k), st = type;
      if (type === 9) { st = r.u16(so + 2); so += r.u32(so + 4); } // Extension: real subtable lives elsewhere
      if (st === 2) subs.push(pairSubtable(r, so)); else warn(`GPOS kern lookup ${li} has unsupported type ${st} (ignored)`);
    }
    lookups.push(subs);
  }
  // within a lookup the first subtable that applies wins; separate lookups add up (that is how a shaper applies them in sequence)
  return (g1, g2) => { let sum = 0; for (const subs of lookups) for (const s of subs) { const v = s(g1, g2); if (v !== undefined) { sum += v; break; } } return sum; };
}

// legacy 'kern' table, format 0 subtables (horizontal)
function legacyKern(r, t) {
  if (!t.kern) return null;
  const o = t.kern.off;
  if (r.u16(o) !== 0) { warn("legacy kern table is not version 0 (Apple variant), ignored"); return null; }
  const pairs = new Map();
  let p = o + 4;
  for (let n = r.u16(o + 2); n > 0; n--) {
    const cov = r.u16(p + 4), fmt = cov >> 8, len = r.u16(p + 2);
    if (fmt === 0 && (cov & 1) && !(cov & 4)) {
      const np = r.u16(p + 6);
      for (let i = 0; i < np; i++) { const q = p + 14 + 6 * i, key = r.u16(q) * 65536 + r.u16(q + 2), v = r.i16(q + 4); pairs.set(key, (cov & 8) ? v : (pairs.get(key) ?? 0) + v); }
      p += 14 + 6 * np;
    } else { if (fmt !== 0) warn("legacy kern subtable format " + fmt + " ignored"); p += len; }
  }
  return (g1, g2) => pairs.get(g1 * 65536 + g2) ?? 0;
}

// ---------------------------------------------------------------------------------------------------------------------
export function parseFont(bytes) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const r = reader(buf), t = readTables(r);
  const upm = r.u16(t.head.off + 18), numGlyphs = r.u16(t.maxp.off + 4);
  if (!upm) throw new Error("unitsPerEm is 0");
  const hh = t.hhea.off, nHM = r.u16(hh + 34), hm = t.hmtx.off;
  if (!nHM) throw new Error("hhea.numberOfHMetrics is 0");
  const advance = (g) => r.u16(hm + 4 * Math.min(g, nHM - 1));
  const lsb = (g) => (g < nHM ? r.i16(hm + 4 * g + 2) : r.i16(hm + 4 * nHM + 2 * (g - nHM)));
  let os2 = null;
  if (t["OS/2"]) {
    const o = t["OS/2"].off, v = r.u16(o), has2 = v >= 2 && t["OS/2"].len >= 90;
    os2 = { version: v, typoAsc: r.i16(o + 68), typoDesc: r.i16(o + 70), winAsc: r.u16(o + 74), winDesc: r.u16(o + 76), xHeight: has2 ? r.i16(o + 86) : 0, capHeight: has2 ? r.i16(o + 88) : 0 };
  }
  log.length = 0;
  let kernSource = "none", kernFn = null;
  const gpos = gposKern(r, t);
  if (gpos) { kernSource = "GPOS"; kernFn = gpos; }
  else { const lk = legacyKern(r, t); if (lk) { kernSource = "kern"; kernFn = lk; } }
  return {
    upm, numGlyphs, ascender: r.i16(hh + 4), descender: r.i16(hh + 6), os2, names: readNames(r, t), tables: Object.keys(t),
    cmap: readCmap(r, t), advance, lsb, glyph: makeGlyphLoader(r, t, numGlyphs), kernSource, kern: kernFn, warnings: [...log],
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// contour of TrueType points -> start point + segments ([x,y] line | [cx,cy,x,y] quadratic), expanding implied on-curve midpoints
function contourSegments(pts) {
  const n = pts.length;
  let start, order;
  if (pts[0].on) { start = pts[0]; order = pts.slice(1); }
  else if (pts[n - 1].on) { start = pts[n - 1]; order = pts.slice(0, n - 1); }
  else { start = { x: (pts[0].x + pts[n - 1].x) / 2, y: (pts[0].y + pts[n - 1].y) / 2 }; order = pts; } // both ends off-curve: implied start
  const segs = []; let ctrl = null;
  for (const p of order) {
    if (p.on) { segs.push(ctrl ? [ctrl.x, ctrl.y, p.x, p.y] : [p.x, p.y]); ctrl = null; }
    else { if (ctrl) segs.push([ctrl.x, ctrl.y, (ctrl.x + p.x) / 2, (ctrl.y + p.y) / 2]); ctrl = p; }
  }
  if (ctrl) segs.push([ctrl.x, ctrl.y, start.x, start.y]); // contour closes with a curve back to the start
  return { start, segs };
}

// Compact path: M x y (absolute, first contour) / m dx dy (relative to previous contour start), then h v l q t (relative), Z.
// Integers only. Rounded absolute positions are tracked so rounding errors never accumulate along a contour.
// `t` (smooth quadratic) replaces a `q` whose control point is the reflection of the previous control point about the shared
// on-curve point. ~80% of TrueType's implied on-curve midpoints sit on half units, so the reflection of the rounded point can be
// off by one unit; `tol` allows that (1 unit of a 2048 em is 0.05% of the em: 0.1 px at 200 px type). The end points stay exact.
export function outlineToPath(contours, tol = 0) {
  const parts = []; // [command, numbers]
  let px = 0, py = 0, first = true;
  for (const c of contours) {
    if (c.length < 3) continue;
    const { start, segs } = contourSegments(c);
    const sx = Math.round(start.x), sy = Math.round(start.y);
    // pass 1: absolute, rounded segments with zero-length ones removed
    const abs = [];
    let cx = sx, cy = sy;
    for (const s of segs) {
      if (s.length === 2) {
        const x = Math.round(s[0]), y = Math.round(s[1]);
        if (x === cx && y === cy) continue;
        abs.push({ x, y }); cx = x; cy = y;
      } else {
        const qx = Math.round(s[0]), qy = Math.round(s[1]), x = Math.round(s[2]), y = Math.round(s[3]);
        if (qx === cx && qy === cy && x === cx && y === cy) continue;
        abs.push({ qx, qy, x, y }); cx = x; cy = y;
      }
    }
    if (abs.length && abs[abs.length - 1].qx === undefined && cx === sx && cy === sy) abs.pop(); // Z draws that closing line
    if (abs.length < 2) continue; // no area
    // pass 2: relative commands
    const items = [];
    cx = sx; cy = sy;
    let ctlX = null, ctlY = null; // effective control point of the previous q/t (null after a line)
    for (const s of abs) {
      if (s.qx === undefined) {
        const dx = s.x - cx, dy = s.y - cy;
        items.push(dy === 0 ? ["h", [dx]] : dx === 0 ? ["v", [dy]] : ["l", [dx, dy]]);
        ctlX = null;
      } else {
        const rx = 2 * cx - ctlX, ry = 2 * cy - ctlY; // reflection, only meaningful when ctlX !== null
        if (ctlX !== null && Math.abs(rx - s.qx) <= tol && Math.abs(ry - s.qy) <= tol) { items.push(["t", [s.x - cx, s.y - cy]]); ctlX = rx; ctlY = ry; }
        else { items.push(["q", [s.qx - cx, s.qy - cy, s.x - cx, s.y - cy]]); ctlX = s.qx; ctlY = s.qy; }
      }
      cx = s.x; cy = s.y;
    }
    parts.push(first ? ["M", [sx, sy]] : ["m", [sx - px, sy - py]], ...items, ["Z", []]);
    px = sx; py = sy; first = false;
  }
  let s = "", prev = "";
  for (const [c, nums] of parts) {
    const rep = c === prev && "hvlqt".includes(c); // repeated commands drop their letter
    if (!rep) s += c;
    nums.forEach((n, i) => { const t = String(n); s += (i === 0 && !rep) || t[0] === "-" ? t : " " + t; });
    prev = c;
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------------------
export function extractFont(bytes, charset = CHARSET, label = "") {
  const f = parseFont(bytes);
  const glyphs = {}, missing = [], gids = [], notes = [];
  for (const ch of charset) {
    const gid = f.cmap(ch.codePointAt(0));
    if (!gid) { missing.push(ch); continue; }
    const g = f.glyph(gid), w = f.advance(gid), d = outlineToPath(g.contours, 1);
    if (d) {
      glyphs[ch] = { w, d };
      if (Math.abs(g.xMin - f.lsb(gid)) > 1) notes.push(`${ch}: xMin ${g.xMin} != lsb ${f.lsb(gid)}`);
    } else {
      glyphs[ch] = { w };
      if (ch !== " ") notes.push(`${ch}: outline is empty`);
    }
    gids.push([ch, gid]);
  }
  // cap / x height: OS/2 (version >= 2) if it has them, else measured from the glyphs 'H' and 'x'
  const top = (ch) => { const gid = f.cmap(ch.codePointAt(0)); return gid ? f.glyph(gid).yMax : 0; };
  const measured = { capHeight: top("H"), xHeight: top("x") };
  const capHeight = f.os2?.capHeight || measured.capHeight, xHeight = f.os2?.xHeight || measured.xHeight;
  for (const k of ["capHeight", "xHeight"]) {
    const v = k === "capHeight" ? capHeight : xHeight;
    if (measured[k] && Math.abs(v - measured[k]) > 0.02 * f.upm) notes.push(`${k}: OS/2 says ${v}, glyph measures ${measured[k]}`);
  }
  // kerning: every non-zero pair among the included characters...
  const all = {};
  let pairs = 0;
  if (f.kern) for (const [a, ga] of gids) for (const [b, gb] of gids) { const v = f.kern(ga, gb); if (v) { all[a + b] = v; pairs++; } }
  // ...then, only for fonts with a huge class-expanded table, drop the small ones to respect the file size budget (see KERN_BAR)
  const prune = pairs > KERN_PRUNE_ABOVE, kern = {};
  let kept = 0;
  for (const [k, v] of Object.entries(all)) if (!prune || Math.abs(v) * 1000 >= KERN_BAR[pairKind(k)] * f.upm) { kern[k] = v; kept++; }
  const name = f.names[4] || f.names[1] || label;
  return {
    font: { name, upm: f.upm, ascent: f.ascender, descent: -f.descender, capHeight, xHeight, glyphs, kern },
    report: { missing, kernSource: f.kernSource, pairs, kept, pruned: prune, notes: [...notes, ...f.warnings], measured, os2: f.os2, hhea: [f.ascender, f.descender], copyright: f.names[0] || "", license: f.names[13] || "", numGlyphs: f.numGlyphs },
  };
}

// Readable, diff-friendly JSON: one glyph per line, kerning in rows of 10 pairs.
function serialise(fonts) {
  const blocks = Object.entries(fonts).map(([key, f]) => {
    const head = JSON.stringify({ name: f.name, upm: f.upm, ascent: f.ascent, descent: f.descent, capHeight: f.capHeight, xHeight: f.xHeight }).slice(0, -1);
    const glyphs = Object.entries(f.glyphs).map(([ch, g]) => JSON.stringify(ch) + ":" + JSON.stringify(g)).join(",\n");
    const kp = Object.entries(f.kern).map(([k, v]) => JSON.stringify(k) + ":" + v);
    const kern = kp.length ? "\n" + Array.from({ length: Math.ceil(kp.length / 10) }, (_, i) => kp.slice(i * 10, i * 10 + 10).join(",")).join(",\n") + "\n" : "";
    return `${JSON.stringify(key)}:${head},"glyphs":{\n${glyphs}\n},"kern":{${kern}}}`;
  });
  return "{\n" + blocks.join(",\n") + "\n}\n";
}

// ---------------------------------------------------------------------------------------------------------------------
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const dir = process.argv[2];
  if (!dir) { console.error("usage: node scripts/extract-glyphs.mjs <fontsDir>"); process.exit(1); }
  const out = join(dirname(fileURLToPath(import.meta.url)), "lib", "glyphs.json");
  const fonts = {};
  for (const [key, file] of Object.entries(FONT_FILES)) {
    const { font, report } = extractFont(readFileSync(join(dir, file)), CHARSET, file);
    fonts[key] = font;
    console.log(`\n${key.padEnd(11)} ${file}  "${font.name}"  upm ${font.upm}  ascent ${font.ascent}  descent ${font.descent}  cap ${font.capHeight}  x ${font.xHeight}`);
    console.log(`            glyphs ${Object.keys(font.glyphs).length}/${[...CHARSET].length}  kerning ${report.kernSource}: ${report.pairs} pairs among these glyphs, ${report.kept} kept${report.pruned ? ` (pruned: LL >= ${KERN_BAR.LL}, letter+punct >= ${KERN_BAR.LP}, other >= ${KERN_BAR.X} per 1000 em)` : ""}  (OS/2 v${report.os2?.version ?? "-"}; measured H ${report.measured.capHeight}, x ${report.measured.xHeight})`);
    if (report.missing.length) console.log("            MISSING:", report.missing.map((c) => `${c} U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}`).join("  "));
    for (const n of report.notes) console.log("            note:", n);
    if (report.copyright) console.log("            copyright:", report.copyright);
  }
  const json = serialise(fonts);
  JSON.parse(json); // must round-trip
  if (Buffer.byteLength(json) >= BUDGET) { console.error(`\nglyphs.json would be ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB, over the ${BUDGET} byte budget: raise KERN_BAR or trim CHARSET. Nothing written.`); process.exit(1); }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, json);
  console.log(`\nwrote ${out}  ${(Buffer.byteLength(json) / 1024).toFixed(1)} KB  (${Buffer.byteLength(json)} bytes; budget ${BUDGET})`);
  for (const [k, f] of Object.entries(fonts)) console.log(`  ${k.padEnd(11)} ${(Buffer.byteLength(serialise({ [k]: f })) / 1024).toFixed(1).padStart(6)} KB`);
}
