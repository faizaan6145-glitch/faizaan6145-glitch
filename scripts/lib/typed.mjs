// Typewriter lines: text struck by ONE machine, not shaken by a random number generator.
//
// The per-glyph helpers this replaces nudged every letter independently (white noise), which reads as procedural. A real typewriter is
// systematic, in three layers, and so is this:
//   1. The MACHINE. Every letter has its own type slug, so it always misbehaves the same way: this "e" sits a hair high and prints a
//      bit light, that "t" leans. The habits come from makeRnd(machine + ":" + char) and are heavy-tailed: most letters are nearly
//      true, a few are notorious, and every machine has its own few. The same letter looks the same all over the page.
//   2. The PLATEN. The line wanders slowly (a sine of about 1 px around the line's own average, phase from the seed) and the ink
//      breathes slowly along it (ribbon, platen hardness). Both are slow enough that neighbouring letters never disagree about them.
//   3. The FINGER. Each strike adds a little of its own, about a quarter of the machine's amount, so two "e" are close, not equal.
// Zero dependencies, deterministic (same arguments = same bytes), 1 decimal, one <path> per letter with its lean and ink as attributes
// (about 50 bytes on top of the outline; a line cannot be one path, because the ink is per letter). The outline is not shared between
// strikes: each one differs from the last, so each is written out. Sizes are px, `track` is 1/1000 em, like type.mjs.
//
// Typical use:
//   const note = typedLine("type", "Same rule applies to hardware", { x: 32, y: 202, size: 24, seed: "note0", dy: 1, rot: 1.5, drift: 1.4 });
//   body += `<g fill="${INK.black}">${note}</g>`;
//
//   typedLine(font, text, opts)   -> string: one <path/> per non-space glyph, joined, baseline starting at (x, y). Put it in a <g fill>
//                                    or pass `fill`. To lay ink wear / grain over the same shapes, write it once into <defs> and <use> it.
//   strike(machine, ch)           -> { y, x, rot, ink }   the machine's habit for one letter: y, x, rot in -1..1 (times dy, 0.6 dy, rot),
//                                    ink in 0..1 (times `light`; 0 prints full). Pure; handy to see what a machine does to its "e".
//   MACHINE                       the default machine ("desk-161"). It is only a seed, picked from a few hundred because its common
//                                    letters show a habit worth seeing: "e" sits high and a bit light, "t" and "s" lean, "n" rides high.
//
//   opts: { x = 0, y = 0, size = 24, track = 0, anchor = "start" | "middle" | "end",
//           seed = text      names this line: sets the drift and breathing phase and the finger noise (two lines, two seeds),
//           machine = MACHINE  any string; one string per physical typewriter, so a letter keeps its habit on every line of every asset,
//           dy = 0.6         px, the worst a letter can sit above / below the line (a habit); sideways it is 0.6 of that,
//           rot = 0.8        degrees, the worst lean a letter can have,
//           drift = 1.1      px, amplitude of the slow baseline wander (period about one line, never shorter than 520 px),
//           light = 0.16     fraction of ink the lightest habitual letter loses,
//           breath = 0.05    fraction of ink the slow breathing takes away at its weakest,
//           fill             colour on each path (omit it and a parent <g fill> decides),
//           prec = 1         decimals in the path data }
//   The drift is measured from the line's own average, so a line still sits on `y` as a whole: a label stays where the layout put it.
//   dy = rot = drift = light = breath = 0 types it perfectly straight.
//
// Use the default machine for everything typed on the page and a different one only for a different typewriter; give each line its own
// `seed`. Short labels (under about 200 px) want a smaller `drift`: the sine has no room to settle, so it reads as a tilt.
import { makeRnd, jitter } from "./rng.mjs";
import { textPath, measure } from "./type.mjs";

export const MACHINE = "desk-161";
const TAU = Math.PI * 2;
const n1 = (v) => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, "$1.");       // 1 decimal, no leading zero: ".4", "-.4"
const tail = (r) => { const u = r() * 2 - 1; return u * Math.abs(u); };               // -1..1, squared: most near 0, a few near +-1

const habits = new Map();
export function strike(machine, ch) {
  const key = machine + ":" + ch;
  let h = habits.get(key);
  if (!h) { const r = makeRnd(key); h = { y: tail(r), x: tail(r), rot: tail(r), ink: r() ** 2 }; habits.set(key, h); }
  return h;
}

export function typedLine(font, text, { x = 0, y = 0, size = 24, track = 0, anchor = "start", seed = text, machine = MACHINE, dy = 0.6, rot = 0.8, drift = 1.1, light = 0.16, breath = 0.05, fill, prec = 1 } = {}) {
  const o = { size, track }, adv = (s) => measure(font, s, o), cs = [...text], total = adv(text);
  const x0 = anchor === "middle" ? x - total / 2 : anchor === "end" ? x - total : x;
  // the platen: where this line starts on its slow waves (drift = baseline, breath = ink), all from the seed
  const pl = makeRnd("platen:" + seed), pd = pl() * TAU, pb = pl() * TAU, perD = Math.max(520, total * (0.9 + pl() * 0.6)), perB = Math.max(260, total * (0.55 + pl() * 0.5));
  // lay the letters out first, so the drift can be taken from the line's own average
  const gl = [];
  cs.forEach((ch, i) => {
    if (!ch.trim()) return;
    const w = adv(ch), px = x0 + adv(cs.slice(0, i + 1).join("")) - w, mid = px + w / 2 - x0;
    gl.push({ ch, w, px, mid, wob: Math.sin((TAU * mid) / perD + pd) });
  });
  const avg = gl.reduce((s, g) => s + g.wob, 0) / (gl.length || 1), finger = makeRnd("finger:" + seed);
  return gl.map(({ ch, w, px, mid, wob }) => {
    const h = strike(machine, ch);
    const gx = px + (h.x * 0.6 + jitter(finger, 0.15)) * dy;
    const gy = y + (wob - avg) * drift + (h.y + jitter(finger, 0.25)) * dy;
    const a = (h.rot + jitter(finger, 0.25)) * rot;
    const ink = (1 - light * h.ink) * (1 - breath * (0.5 + 0.5 * Math.sin((TAU * mid) / perB + pb))) * (1 + jitter(finger, light * 0.25));
    const tf = Math.abs(a) >= 0.05 ? `transform="rotate(${n1(a)} ${n1(gx + w / 2)} ${n1(gy)})"` : "", op = ink < 0.995 ? `opacity="${String(Math.round(ink * 100) / 100).replace(/^0\./, ".")}"` : "";
    return textPath(font, ch, { x: gx, y: gy, size, prec, fill, attrs: `${tf} ${op}` });
  }).join("");
}
