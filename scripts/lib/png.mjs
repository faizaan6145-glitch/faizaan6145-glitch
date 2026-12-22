// Minimal PNG encoder + seamless paper-grain tile. Zero dependencies (node:zlib only).
// Why raster: feTurbulence is re-evaluated on every repaint, and any SMIL animation repaints the whole image
// each frame. A tiny pre-rendered grain tile costs nothing per frame, so animated assets can still have paper.
import { deflateSync } from "node:zlib";
import { makeRnd } from "./rng.mjs";

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

// channels: 1 gray, 2 gray+alpha, 3 rgb, 4 rgba. pixels: Uint8Array of width*height*channels.
export function encodePng(width, height, channels, pixels) {
  const colorType = { 1: 0, 2: 4, 3: 2, 4: 6 }[channels];
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    Buffer.from(pixels.buffer, pixels.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = colorType;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
export const pngDataUri = (buf) => "data:image/png;base64," + buf.toString("base64");

// Seamless value noise on an n x n lattice stretched over `size` pixels (n must divide size for the tile to wrap).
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

// The tile repeats, so a row or a column that holds a little more light (or dark) fleck than its neighbours prints as a straight streak the
// whole height (or width) of the page. White noise does that by itself: 72 pixels leave an average per line that strays by about one
// luminance, a few lines by three times that, and on a black desk the streak is plain at 4x. So the tile is evened out: the light flecks
// and the dark flecks are scaled separately, line by line, until every row and every column holds the same amount of each. Every fleck
// keeps its place and its side and only its strength moves (by a fifth on average), and the tile as a whole is as strong as before. Light
// and dark are balanced apart because the tile is laid over a dark desk (the light flecks show) and over pale paper (the dark ones do),
// and by `dark` and `light` alone (a tile with one of them at 0 is used too). t is the signed strength of each pixel, -1..1, in place.
function evenInk(t, n, rounds = 8) {
  const lines = (a, want, byRow) => {                      // scale each row (or column) of a to add up to `want`; no fleck goes past full ink
    for (let l = 0; l < n; l++) {
      let s = 0;
      for (let k = 0; k < n; k++) s += a[byRow ? l * n + k : k * n + l];
      const f = s > 0 ? want / s : 1;
      for (let k = 0; k < n; k++) { const i = byRow ? l * n + k : k * n + l; a[i] = Math.min(1, a[i] * f); }
    }
  };
  for (const side of [1, -1]) {
    const a = new Float64Array(n * n);
    let sum = 0;
    for (let i = 0; i < a.length; i++) { a[i] = Math.max(0, side * t[i]); sum += a[i]; }
    for (let r = 0; r < rounds; r++) { lines(a, sum / n, false); lines(a, sum / n, true); }     // fixing the columns bends the rows a little and back: a few rounds settle it
    for (let i = 0; i < a.length; i++) if (side * t[i] > 0) t[i] = side * a[i];
  }
}

// Gray+alpha tile: light and dark flecks of paper tooth, a few fibres. Lay it over a flat colour for paper.
//   size 96 -> ~9 KB. `dark`/`light` scale the max alpha (0..1). Every row and column carries the same ink (see evenInk), so the tile
//   repeats without streaks.
export function grainTile({ size = 96, seed = "paper", dark = 0.11, light = 0.09, fibres = 5 } = {}) {
  const rnd = makeRnd("grain:" + seed);
  const fine = valueNoise(size, size, rnd), mid = valueNoise(size, size / 3, rnd), broad = valueNoise(size, size / 8, rnd);
  const v = new Float32Array(size * size);
  for (let i = 0; i < v.length; i++) v[i] = (fine[i] - 0.5) * 1.0 + (mid[i] - 0.5) * 0.4 + (broad[i] - 0.5) * 0.2;
  // fibres: short curved hairs, wrapped around the tile edges
  for (let k = 0; k < fibres; k++) {
    let x = rnd() * size, y = rnd() * size, a = rnd() * Math.PI * 2; const len = 8 + rnd() * 16, sign = rnd() < 0.5 ? -1 : 1;
    for (let s = 0; s < len; s++) { a += (rnd() - 0.5) * 0.35; x += Math.cos(a); y += Math.sin(a); const ix = ((Math.round(x) % size) + size) % size, iy = ((Math.round(y) % size) + size) % size; v[iy * size + ix] += sign * 0.4; }
  }
  const t = new Float64Array(v.length);
  for (let i = 0; i < v.length; i++) t[i] = Math.max(-1, Math.min(1, v[i] * 1.5));
  evenInk(t, size);
  const px = new Uint8Array(size * size * 2);
  for (let i = 0; i < t.length; i++) {
    px[i * 2] = t[i] >= 0 ? 255 : 0;
    px[i * 2 + 1] = Math.round(255 * (t[i] >= 0 ? t[i] * light : -t[i] * dark));
  }
  return { size, png: encodePng(size, size, 2, px) };
}
