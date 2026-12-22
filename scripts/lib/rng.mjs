// Seeded randomness: every "hand-made" wobble is deterministic, so rebuilds are byte-identical and diffs stay readable.
export const hashSeed = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const makeRnd = (seed) => { let a = (typeof seed === "number" ? seed : hashSeed(seed)) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const range = (rnd, a, b) => a + rnd() * (b - a);
export const jitter = (rnd, amt) => (rnd() - 0.5) * 2 * amt;
export const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
export const gauss = (rnd) => (rnd() + rnd() + rnd() + rnd() - 2) / 2; // roughly -1..1, bell shaped
