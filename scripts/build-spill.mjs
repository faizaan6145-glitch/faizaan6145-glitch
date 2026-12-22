// Builds dist/contributions.svg and its phone twin dist/contributions-m.svg (one run writes both): the real contribution calendar printed on a sheet of paper, then a cup is knocked over and the
// coffee runs across the sheet. The opaque stain covers the days it reaches, dries, and then one print head wipes the coffee and
// prints the days back, left to right, while the cup stands up again.
//
//   CI:      node scripts/build-spill.mjs                       (GITHUB_TOKEN from the workflow)
//   local:   GITHUB_TOKEN=$(gh auth token) node scripts/build-spill.mjs --out dist/contributions.svg
//   offline: node scripts/build-spill.mjs --cal calendar.json --out some.svg [--seed text] [--out-m some-phone.svg]
//   --out defaults to dist/contributions.svg; the phone twin goes to --out-m, by default --out with "-m" before ".svg".
//   Both sheets are built before either is written, so a failure leaves the previous pair untouched.
//
// How the coffee is made. The stain is a set of round dots on a jittered hex lattice. Each dot has an arrival time from a
// Dijkstra spread over a noisy cost field: thin channels run ahead (fingers that do not know the row pitch), a corridor that
// narrows with distance from the cup carries the flow, everything off the corridor creeps. Dots are bucketed by time; a bucket
// is one <g> with an opacity <animate> (it grows in) and a stroke <animate> (wet and dark on arrival, dry and tan later; thick
// pools near the cup dry last, thin tongues first). One gooey filter (blur plus alpha thresholds) merges the dots into a single
// puddle with a thin, uneven tide line and a darker ring just inside it (the coffee-ring effect). The stain is opaque and drawn over
// the days, so a day is swallowed exactly where the front passes and needs no animation of its own; the printed furniture (empty
// slots, month names, the date range) is multiplied on top, so print shows through the coffee.
//
// Motion is a short gag, not a loop. One run is D seconds; it plays RUNS times, PERIOD seconds apart, and every animation ends
// with fill="freeze", so between runs (and after the last one) nothing is active and the browser has nothing to repaint. The
// finished sheet is the file's own base state: strip every <animate*> and you still get the finished calendar with the cup
// upright. Under prefers-reduced-motion the animated layers are hidden and a static copy (days and cup, via <use>) is shown.
// Nothing here uses scripts, foreignObject or external references, so it is safe as an <img> on github.com.
//
// Size: each sheet must stay under 100 KB whatever the calendar holds. The days are four paths (one per level), the re-print is
// a single mask, so a day costs about 35 bytes; finish() retries with coarser stain buckets (three steps) and throws above BUDGET, so a
// heavy year fails the CI step loudly instead of shipping an oversize file. A fully lit year is about 92 KB (desktop) and 95 KB (phone).
import { svgDoc, writeSvg, f1, f2 } from "./lib/svg.mjs";
import { INK } from "./lib/tokens.mjs";
import { makeRnd, jitter } from "./lib/rng.mjs";
import { noise2, Heap, clamp, lerp, smooth, rad } from "./lib/geom.mjs";
import { paperBg } from "./lib/paper.mjs";
import { cupDefs, saucerArt, cupArt, steamArt, uprightInterior, tippedInterior, num, SAU, SHIFT, TIP, TIP_PV, TL } from "./lib/cup.mjs";
import { textPath, measure } from "./lib/type.mjs";
import { typedLine } from "./lib/typed.mjs";
import { scrawlCircle } from "./lib/hand.mjs";
import { loadCalendar } from "./lib/gh.mjs";

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const OUT = arg("--out", "dist/contributions.svg");
const OUT_M = arg("--out-m", OUT.replace(/(\.svg)?$/, "-m.svg"));            // the phone twin, written by the same run: contributions.svg -> contributions-m.svg
const BUDGET = 100000;                                                     // bytes, the live-asset budget

// ── the calendar: the same care build-telemetry takes (timeout, three tries, no token in the log, plain failure) ──────────
// A failed build exits 1 before anything is written, so the previous output stays on the output branch.
const scrub = (e) => { let m = String(e?.message ?? e); const t = process.env.GITHUB_TOKEN; if (t) m = m.split(t).join("***"); return m.slice(0, 400); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${what} timed out after ${ms / 1000}s`)), ms); })]).finally(() => clearTimeout(t)); };
async function getCalendar() {
  const tries = process.argv.includes("--cal") || !process.env.GITHUB_TOKEN ? 1 : 3;   // a saved calendar, or no token, cannot get better by asking again
  let last;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const c = await withTimeout(loadCalendar(), 25000, "GitHub request");
      if (!Array.isArray(c?.weeks) || !c.weeks.length || c.weeks.some((w) => !Array.isArray(w) || !w.length)) throw new Error("GitHub answered without a calendar");
      return c;
    } catch (e) { last = e; console.error(`calendar request ${attempt}/${tries} failed: ${scrub(e)}`); if (attempt < tries) await sleep(attempt * 2500); }
  }
  throw last;
}
let cal;
try { cal = await getCalendar(); } catch (e) { console.error("build-spill failed: " + scrub(e)); process.exit(1); }
const SEED = arg("--seed", new Date().toISOString().slice(0, 10) + ":" + cal.total);
const sstep = (a, b, x) => smooth(clamp((x - a) / (b - a)));

// ── facts about the calendar that both layouts print ───────────────────────────────────────────────────────────────────────
const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const monthRuns = []; cal.weeks.forEach((wk, c) => { const m = new Date(wk[0].date + "T00:00:00Z").getUTCMonth(); if (!monthRuns.length || monthRuns.at(-1).m !== m) monthRuns.push({ m, c0: c, n: 0 }); monthRuns.at(-1).n++; });
const dateLabel = (iso) => { const d = new Date(iso + "T00:00:00Z"); return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const first = cal.weeks[0][0].date, last = cal.weeks.at(-1).at(-1).date;

// ── the two layouts ────────────────────────────────────────────────────────────────────────────────────────────────────
// Everything below is one parameterised sheet: sheet(cfg) lays the calendar out in 1 band (desktop) or 2 stacked bands (phone) and
// runs the same coffee, cup, print head and furniture on it. The desktop numbers are the ones this file has always used, so
// contributions.svg is byte-identical to what it was before the phone twin existed. (The body is not re-indented: it is a template-
// heavy script and indenting would change the whitespace inside its strings.)
//
// The phone twin (430 wide) cannot show 53 weeks at a readable size in one band (7 px pitch, about 5 px squares on a 336 px column),
// and the lit days spell FAIZAAN, so the weeks are not reflowed into months: the year is folded ONCE, like a line of text that wraps,
// at an empty week between two letters near the middle (band 1 = the first part of the year, band 2 = the rest, same left edge). That
// gives a 14 px pitch (12 px squares) and every column keeps its place in the word. The two bands are painted and swept together.
const COLS = cal.weeks.length;
const litCol = Array.from({ length: COLS }, (_, c) => cal.weeks[c].some((d) => d.level > 0));
const DESK = {
  name: "desktop", W: 860, H: 300, P: 14.3, S: 11.4, bands: [{ c0: 0, c1: COLS - 1, y: 160 }],
  cup: { x: 105, y: 134, scale: 0.92 }, impactDx: 118, clear: [62, 10], latL: 18, latTop: (g) => g - 74, latBot: (b) => b + 58, latR: (r) => r + 24,
  hw: [46, 16], back: 9, retreat: 0.11, foot: [272, 280], upTight: [460, 540], splash: 560, steamH: [38, 46, 36], ms: 22, mBase: 6,
};
function foldAt() {                                                         // first column of band 2: just after an empty week near the middle
  const lo = Math.max(1, COLS - 31), hi = Math.min(COLS - 1, 31), mid = COLS / 2;   // neither band may be wider than 31 weeks (13 px pitch at worst)
  let best = -1;
  for (let c = lo; c <= hi; c++) if (!litCol[c - 1] && (best < 0 || Math.abs(c - mid) < Math.abs(best - mid))) best = c;
  return best > 0 ? best : Math.ceil(mid);                                  // no gap (every week lit): fold in the middle
}
const MOB = () => {
  const f = foldAt(), cols = Math.max(f, COLS - f), W = 430, S = 11.6, M = 14, P = Math.min(14, (W - 2 * M - S) / (cols - 1));
  const cup = { x: 58, y: 140, scale: 0.85 }, y1 = cup.y + 26, bandH = 6 * P + S, y2 = y1 + bandH + 32;
  return {
    name: "phone", W, P, S, bands: [{ c0: 0, c1: f - 1, y: y1 }, { c0: f, c1: COLS - 1, y: y2 }], H: Math.ceil(y2 + bandH + 30),
    cup, impactDx: 118 * cup.scale / 0.92, clear: [57, 10], latL: 6, latTop: (g) => g - 74, latBot: (b, H) => Math.min(b + 58, H - 4), latR: () => W - 6,
    hw: [60, 130], back: 3, retreat: 0.04, foot: null, upTight: null, splash: 330, steamH: [38, 46, 36], ms: 20, mBase: 6,
  };
};

function sheet(cfg) {
const { W, H, P, S, bands, cup: CUP } = cfg;                                // P = cell pitch, S = cell size
const MAXC = Math.max(...bands.map((b) => b.c1 - b.c0 + 1));               // weeks in the widest band
const GX = Math.round((W - ((MAXC - 1) * P + S)) / 2), GY = bands[0].y;
const GRID_R = GX + (MAXC - 1) * P + S, GRID_B = bands.at(-1).y + 6 * P + S;
const bandOf = (c) => bands.find((b) => c >= b.c0 && c <= b.c1);
const colX = (i) => GX + i * P, xi = (c) => c - bandOf(c).c0;               // x of the i-th column of a band; a week's column inside its band
const cellX = (c) => colX(xi(c)), cellY = (r, c) => bandOf(c).y + r * P;
const IMPACT = { x: CUP.x + cfg.impactDx, y: CUP.y + 8 };                 // where the stream lands, derived from the cup so they never drift apart
const rnd = makeRnd("spill:" + SEED);

// ── timeline (seconds). One run is D seconds long (D is set below, once the print head's path is known); every time here is
//    absolute inside that run. The run starts RUNS times, PERIOD seconds apart; the sheet rests (nothing animating) in between. ──
const T_TIP = 1.0;                   // the cup is knocked over (it leans back 0.16 s earlier)
const T_LAND = T_TIP + 0.7;          // the first coffee reaches the sheet
const T_COVER = 8.8;                 // seconds after landing until the last day on the grid is covered
const RAMP = 0.4;                    // a bucket of dots grows in over this long (the goo threshold makes it a growing puddle)
const T_P0 = T_LAND + T_COVER + 2.6; // the print head starts across the sheet (2.6 s of finished, drying stain first) ...
const T_P1 = T_P0 + 2.6;             // ... and has crossed it: it wipes the stain and prints the days
const RUNS = 6, PERIOD = 45, T0 = 4; // the first run starts 4 s after the page loads; 6 runs, then the sheet stays finished
const BEGIN = Array.from({ length: RUNS }, (_, i) => `${T0 + i * PERIOD}s`).join(";");
const kt = (t) => +(f1(clamp(t / D, 0, 1) * 1000) / 1000).toFixed(4);     // keyTimes: 4 decimals (the division alone prints 0.7766000000000001)
const TM = () => `dur="${D}s" begin="${BEGIN}" fill="freeze"`;           // timing of every animation: one run, then hold the last value

// ── the days ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const cells = [];
cal.weeks.forEach((wk, c) => wk.forEach((d) => cells.push({ c, r: d.row, level: d.level, count: d.count, date: d.date })));
const lit = cells.filter((d) => d.level > 0);

// ── coffee spread ──────────────────────────────────────────────────────────────────────────────────────────────────────
const Q = 9.6, QH = Q * 0.866, JIT = 2.6, NR = Q * 1.65, HC = NR + 4;     // hex lattice pitch, jitter (0.4 of the pitch: no straight facets), neighbour radius
const nzA = noise2("cost:" + SEED), nzB = noise2("cost2:" + SEED), nzE = noise2("env:" + SEED);
const sites = [];
for (let jr = 0; ; jr++) {
  const y = cfg.latTop(GY) + jr * QH; if (y > cfg.latBot(GRID_B, H)) break;
  for (let i = 0; ; i++) {
    const x = cfg.latL + i * Q + (jr & 1 ? Q / 2 : 0); if (x > cfg.latR(GRID_R)) break;
    if (x < CUP.x + cfg.clear[0] && y < CUP.y + cfg.clear[1]) continue;                       // the saucer and the cup stay clear
    sites.push({ x: x + jitter(rnd, JIT), y: y + jitter(rnd, JIT), T: Infinity, k: sites.length });
  }
}
const hash = new Map(), key = (a, b) => a + "," + b;
sites.forEach((s) => { const k = key(Math.floor(s.x / HC), Math.floor(s.y / HC)); (hash.get(k) ?? hash.set(k, []).get(k)).push(s); });
const within = (x, y, r) => { const out = [], cx = Math.floor(x / HC), cy = Math.floor(y / HC); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of hash.get(key(cx + a, cy + b)) ?? []) if (Math.hypot(o.x - x, o.y - y) <= r) out.push(o); return out; };
const nearK = (x, y, k) => within(x, y, HC).map((s) => [Math.hypot(s.x - x, s.y - y), s]).sort((a, b) => a[0] - b[0]).slice(0, k).map((a) => a[1]);
sites.forEach((s) => { s.nb = within(s.x, s.y, NR).filter((o) => o !== s); });
const nearest = (x, y) => sites.reduce((b, s) => (Math.hypot(s.x - x, s.y - y) < Math.hypot(b.x - x, b.y - y) ? s : b));

// The flow is a river, not a belt: a corridor that starts as a wide pool under the lip and narrows with distance. Off the
// corridor the coffee only creeps. Inside it, thin channels (noise long in x, about 9 px tall in y, so not the row pitch) run ahead.
const yMid = (GY + GRID_B) / 2;
const flow = (x) => { const u = clamp((x - IMPACT.x) / (GRID_R - IMPACT.x)); return { u, yc: lerp(IMPACT.y + 8, yMid, smooth(clamp(u / 0.5))) + (nzE(x / 130, 4.4) - 0.5) * 34 * Math.min(1, u * 3), hw: lerp(cfg.hw[0], cfg.hw[1], Math.pow(u, 0.7)) }; };
const edgeCost = (a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), cos = dx / d, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const f = 0.62 * nzA(mx / 92 + 2, my / 9.1) + 0.38 * nzB(mx / 45 + 7, my / 21), g = clamp((f - 0.22) / 0.56);
  let m = (0.3 + 2.3 * Math.pow(g, 1.6)) * (1 - 0.28 * cos);               // channels are cheap, the rest is slow; a little faster downstream
  const { u, yc, hw } = flow(mx);
  m *= 1 + 3.2 * sstep(0.9, 1.9, Math.abs(my - yc) / hw);                  // off the corridor the coffee creeps
  m *= 1 + cfg.back * sstep(0, 60, IMPACT.x - 30 - mx);                           // it pools 60 px behind the lip and never runs back past the cup
  m *= 1 + Math.hypot(mx - IMPACT.x, my - IMPACT.y) / 900;                 // slows with distance
  // beyond the printed band the paper is dry: only the pour may rise above the grid, and the tide line wanders 0-14 px past the band
  // (up to 7 above it, only 4 under the date line at x > 540; the pool runs at most 7 below the band so it stays off the foot of the sheet)
  // (with two bands the distance is to the nearer band, and only the first has the pour above it)
  const lobe = (n) => Math.pow(clamp((n - 0.28) / 0.72), 1.35), pour = 30 * Math.exp(-(((mx - IMPACT.x) / 70) ** 2)), wander = (7 - 3 * (cfg.upTight ? sstep(cfg.upTight[0], cfg.upTight[1], mx) : 0)) * lobe(nzE(mx / 64, 3.1)), downAllow = 14 * lobe(nzE(mx / 58, 9.7)) + 7 * Math.exp(-(((mx - IMPACT.x) / 80) ** 2));
  m *= 1 + 45 * sstep(0, 12, Math.min(...bands.map((b, i) => Math.max(0, b.y - 5 - (i ? wander : pour + wander) - my, my - (b.y + 6 * P + S + 5 + downAllow)))));
  const [f0, f1_] = cfg.foot ?? [GRID_B + 17, GRID_B + 25];
  m *= 1 + 80 * sstep(f0, f1_, my);                                        // and never down to the foot of the sheet
  return d * m;
};

// sources: the pool where the stream lands, an ellipse of seeds that fills in over the first 0.7 s
const heap = new Heap();
for (let n = 0; n < 26; n++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()), s = nearest(IMPACT.x + Math.cos(a) * r * 38, IMPACT.y + 4 + Math.sin(a) * r * 26), t = 0.05 + r * 0.65; if (t < s.T) { s.T = t; heap.push(t, s.k); } }
while (heap.size) {
  const [t, k] = heap.pop(), a = sites[k]; if (t > a.T) continue;
  for (const b of a.nb) { const nt = t + edgeCost(a, b) / 70; if (nt < b.T) { b.T = nt; heap.push(nt, b.k); } }
}
// Pace. The Dijkstra decides the SHAPE of the flow (which fingers lead, where the pockets lag), not how long it takes: left alone it
// races along the corridor and spends the last seconds filling one slow corner. So each strip's median day is pinned to a pace that
// slows a little with distance (the name is eaten left to right, the N last), and the Dijkstra only supplies the offsets around it.
const inBand = (s) => isFinite(s.T) && s.y >= GY - 5 && s.y <= GRID_B + 5;
const SW = 16, nStrips = Math.ceil(W / SW), medRaw = new Array(nStrips).fill(NaN);
for (let i = 0; i < nStrips; i++) { const v = sites.filter((s) => inBand(s) && Math.floor(s.x / SW) === i).map((s) => s.T).sort((a, b) => a - b); if (v.length) medRaw[i] = v[Math.floor(v.length / 2)]; }
for (let i = 0; i < nStrips; i++) if (!isFinite(medRaw[i])) medRaw[i] = medRaw[i - 1] ?? medRaw.find(isFinite);
const medSmooth = medRaw.map((_, i) => { let a = 0, n = 0; for (let k = -2; k <= 2; k++) if (medRaw[i + k] !== undefined) { a += medRaw[i + k]; n++; } return a / n; });
const medAt = (x) => medSmooth[Math.min(nStrips - 1, Math.max(0, Math.floor(x / SW)))];
const XA = IMPACT.x - 25, XB = GRID_R + 8;
const PACE = (x) => (x < XA ? 0.35 + cfg.retreat * (XA - x) : 0.35 + (T_COVER - 1.9 - 0.35) * Math.pow(clamp((x - XA) / (XB - XA)), 1.15));   // left of the lip it retreats slowly
sites.forEach((s) => { s.T0 = s.T; if (isFinite(s.T)) s.T = Math.max(0.04, PACE(s.x + (s.x < XA ? 34 * (nzA(s.x / 30 + 5, s.y / 30 + 9) - 0.5) : 0)) + Math.max(-1.5, 2.5 * Math.log(s.T / medAt(s.x)))); });   // log: big raw lags (the dry paper outside the band) stay late, pockets inside lag a second or two
// A day is covered when the dots around all five of its sample points exist: the four nearest sites of the centre and of each corner.
const tileSamples = (d) => { const x = cellX(d.c), y = cellY(d.r, d.c); return [[x + S / 2, y + S / 2], [x + 1, y + 1], [x + S - 1, y + 1], [x + 1, y + S - 1], [x + S - 1, y + S - 1]]; };
lit.forEach((d) => {
  d.near = [...new Set(tileSamples(d).flatMap(([px, py]) => nearK(px, py, 4)))];
  d.rawT = Math.max(...d.near.map((s) => s.T));
  if (!isFinite(d.rawT)) throw new Error(`day ${d.date} is never reached by the coffee`);
});
const rawEnd = lit.length ? Math.max(...lit.map((d) => d.rawT)) : Math.max(...sites.filter((s) => s.x > GX && s.x < GRID_R && s.y > GY && s.y < GRID_B).map((s) => s.T));
const tScale = T_COVER / rawEnd;                                          // rescale so the last day is covered T_COVER seconds after landing
sites.forEach((s) => { s.T = isFinite(s.T) ? s.T * tScale : NaN; });
const when = (T) => T_LAND + T;
const drawn = sites.filter((s) => s.T <= T_COVER + 1e-6);                 // the stain is exactly what the coffee has reached by then
// a site is a fingertip when almost all its neighbours are reached later; tips get a thin precursor dot ahead of the body
sites.forEach((s) => { const nb = s.nb.filter((o) => isFinite(o.T) || true); s.tip = nb.length >= 4 && nb.filter((o) => !(o.T <= s.T + 0.03)).length / nb.length >= 0.7; });

// ── the cup: lib/cup.mjs draws the pieces, this file moves them ───────────────────────────────────────────────────────────
// cup() is one picture; here the cup falls over while the saucer stays put, so the saucer, the upright cup, the cup on its side and
// the steam are drawn separately (the lib's own functions, on one random stream) and each gets its own animation below.
const r1 = (v) => Math.round(v * 10) / 10;

// ── colours of the coffee. The stain is opaque and drawn over the days, so these are the colours you see ───────────────────
const WET = "#42250f", DRYC = "#a87a4a", RIMC = "#4a2a12", FRINGE = "#8a5a2c", SPECK = "#6b4424";
const shade = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(clamp(parseInt(hex.slice(i, i + 2), 16) * (1 + k), 0, 255)).toString(16).padStart(2, "0")).join("");
const ptsD = (q) => `M${num(q[0][0])} ${num(q[0][1])}l${q.slice(1).map((p, i) => num(p[0] - q[i][0]) + " " + num(p[1] - q[i][1])).join(" ").replace(/ -/g, "-")}z`;

// ── the print head: one sweep that wipes the coffee and prints the days back, pausing a beat between the letters ───────────
// (the head is one vertical bar across the whole sheet, so with two bands a column of the head is a column of each band)
const runs = []; { const lx = new Set(lit.map((d) => xi(d.c))); let c0 = -1; for (let c = 0; c < MAXC; c++) { const on = lx.has(c); if (on && c0 < 0) c0 = c; if (!on && c0 >= 0) { runs.push([c0, c - 1]); c0 = -1; } } if (c0 >= 0) runs.push([c0, MAXC - 1]); }
const HOLD = 0.16, X0 = GX - 14, X1 = W + 70;
const stops = runs.slice(0, -1).map((r) => colX(r[1]) + S + (P - S) / 2 + 3);
const xs = [X0, ...stops, X1], moveT = (T_P1 - T_P0) - stops.length * HOLD;
const HEAD = [[T_P0, X0]];
{ let t = T_P0; for (let i = 1; i < xs.length; i++) { t += ((xs[i] - xs[i - 1]) / (X1 - X0)) * moveT; HEAD.push([t, xs[i]]); if (i < xs.length - 1) { t += HOLD; HEAD.push([t, xs[i]]); } } }
const tAtX = (x) => { for (let i = 1; i < HEAD.length; i++) if (HEAD[i][1] >= x && HEAD[i][1] > HEAD[i - 1][1]) return lerp(HEAD[i - 1][0], HEAD[i][0], (x - HEAD[i - 1][1]) / (HEAD[i][1] - HEAD[i - 1][1])); return T_P1; };
const T_STAND = tAtX(CUP.x + 28);                                       // the cup stands up as the head passes it
const D = +(Math.max(T_P1, T_STAND + 0.36 + 1.7) + 0.4).toFixed(2);      // one run: ends when the sweep has finished and the steam is back (0.4 s of calm after)

// ── stain dots ─────────────────────────────────────────────────────────────────────────────────────────────────────────
function stainDots() {
  const rs = makeRnd("dots:" + SEED), out = [], W3 = [12.5, 14.5, 16.5];
  for (const s of drawn) {
    out.push({ x: s.x, y: s.y, w: s.tip ? 8.2 + rs() * 1.6 : W3[Math.floor(rs() * 3)], T: s.T, g: "m" });
    const par = s.tip ? s.nb.filter((o) => o.T < s.T).sort((a, b) => a.T - b.T)[0] : null;
    if (par && rs() < 0.5) {                                              // a bead ahead of the fingertip, along the flow
      const a = Math.atan2(s.y - par.y, s.x - par.x) + jitter(rs, 0.5), r = 6 + rs() * 4;
      out.push({ x: s.x + Math.cos(a) * r, y: s.y + Math.sin(a) * r, w: 4.4 + rs() * 2.2, T: s.T + 0.04, g: "m" });
    }
  }
  // rivulets: thin tongues that run ahead of the front, a chain of small beads that appear faster than the front moves, so the front is
  // never a wall. They start on the front and lead it by up to 50 px; the body swallows them later.
  const cand = drawn.filter((s) => s.x > IMPACT.x + 60 && s.x < GRID_R - 40 && s.y > GY - 6 && s.y < GRID_B + 6 && s.T > 0.8);
  for (let n = 0; n < 11 && cand.length; n++) {
    const s0 = cand[Math.floor(rs() * cand.length)], len = 45 + rs() * 95, step = 6.5;
    let x = s0.x, y = s0.y, a = jitter(rs, 0.3);
    for (let k = 1; k * step <= len; k++) {
      a += jitter(rs, 0.2); x += Math.cos(a) * step; y = clamp(y + Math.sin(a) * step, GY - 10, GRID_B + 10);
      out.push({ x, y, w: Math.max(5.4, 10.2 - k * 0.14 + jitter(rs, 0.7)), T: s0.T + k * step / 150, g: "m" });
    }
  }
  // splash droplets flung ahead of the front: not part of the spread, each its own size, skewed small, some with a teardrop tail
  for (let n = 0; n < 34; n++) {
    const dist = 42 + Math.pow(rs(), 1.5) * cfg.splash, ang = rad(-6 + jitter(rs, 58));
    const x = IMPACT.x + Math.cos(ang) * dist * (1.1 + 0.4 * Math.cos(ang)), y = IMPACT.y + Math.sin(ang) * dist * 0.5 + 30;
    if (x > GRID_R + 4 || x < GX - 10 || y < GY - 34 || y > GRID_B + 26) continue;
    const T = 0.2 + dist / 650 + rs() * 0.3, w = 4 + Math.pow(rs(), 1.8) * 8;
    out.push({ x, y, w, T, g: w < 7 ? "x" : "d" });                      // under 7 px a drop is too small for the filter's wide blur: it is drawn as a crisp speck instead ("x")
    if (w > 7 && rs() < 0.5) { const r = w * 0.5 + 1.5 + rs() * 2; out.push({ x: x + Math.cos(ang) * r, y: y + Math.sin(ang) * r, w: w * 0.4, T: T + 0.03, g: "x" }); }   // a thin tail pointing along the throw
  }
  return out;
}

// Which bucket has covered a day for good? Rasterise the dots bucket by bucket, blur like the filter does and test the five
// sample points of each day against the body threshold. A day that never passes gets a dot dropped on its failing corner.
function coverBuckets(dots) {
  const R0 = Math.floor(GY - 10), RH = Math.ceil(GRID_B + 10) - R0, RW = W, sig = 3.3, kr = Math.ceil(sig * 3);
  const ker = Array.from({ length: 2 * kr + 1 }, (_, i) => Math.exp(-((i - kr) ** 2) / (2 * sig * sig))), ks = ker.reduce((a, b) => a + b); ker.forEach((v, i) => (ker[i] = v / ks));
  const byB = new Map(); dots.forEach((o) => (byB.get(o.b) ?? byB.set(o.b, []).get(o.b)).push(o));
  const maxB = Math.max(...byB.keys()), cov = new Float32Array(RW * RH), tmp = new Float32Array(RW * RH), al = new Float32Array(RW * RH);
  const todo = lit.map((d) => ({ d, pts: tileSamples(d).map(([x, y]) => [Math.floor(x), Math.floor(y) - R0]), b: -1 }));
  let left = todo.length;
  for (let b = 0; b <= maxB && left; b++) {
    if (!byB.has(b)) continue;
    for (const o of byB.get(b)) {
      const r = o.w / 2;
      for (let y = Math.max(0, Math.floor(o.y - r - R0)); y <= Math.min(RH - 1, Math.ceil(o.y + r - R0)); y++) for (let x = Math.max(0, Math.floor(o.x - r)); x <= Math.min(RW - 1, Math.ceil(o.x + r)); x++) if ((x + 0.5 - o.x) ** 2 + (y + 0.5 + R0 - o.y) ** 2 <= r * r) cov[y * RW + x] = 1;
    }
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { let a = 0; for (let k = -kr; k <= kr; k++) { const xx = x + k; if (xx >= 0 && xx < RW) a += cov[y * RW + xx] * ker[k + kr]; } tmp[y * RW + x] = a; }
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) { let a = 0; for (let k = -kr; k <= kr; k++) { const yy = y + k; if (yy >= 0 && yy < RH) a += tmp[yy * RW + x] * ker[k + kr]; } al[y * RW + x] = a; }
    for (const t of todo) if (t.b < 0 && t.pts.every(([x, y]) => al[y * RW + x] >= 0.57)) { t.b = b; left--; }
  }
  todo.forEach((t) => { t.miss = t.b < 0 ? t.pts.filter(([x, y]) => al[y * RW + x] < 0.57).map(([x, y]) => [x + 0.5, y + R0 + 0.5]) : []; });
  return { todo, maxB };
}

// ── printed furniture: ledger slots, month names, the date range. Multiplied over everything, so print shows through the coffee ──
// The date range is the only headline: the total number lives on the telemetry ledger just above, so it is not shouted twice here.
// Month names are outlined Courier Prime Bold, the face of the headline, so every viewer sees the same letters; each distinct letter
// is drawn once in <defs> and used by reference. 22 px in the 860 design is about 8.6 px on a 336 px phone column (24 px would make
// FEB and MAR, four columns apart, touch). The baseline sits 6 px above the first row, which keeps the first name clear of the saucer.
// (the phone headline is set the same way, so its repeated digits and letters are not outlined twice)
const MS = cfg.ms, MTRACK = 1.1;
const mGlyph = new Map();
const glyphRun = (str, x, y, size, track = 0) => {
  const uses = [...str].map((ch, i) => {
    if (ch === " ") return "";
    const k = size + ch;
    if (!mGlyph.has(k)) mGlyph.set(k, { id: "sm" + mGlyph.size.toString(36), d: /\sd="([^"]*)"/.exec(textPath("typeBold", ch, { size, prec: 1 }))?.[1] });
    const px = i ? measure("typeBold", str.slice(0, i), { size }) + i * track : 0;
    return `<use href="#${mGlyph.get(k).id}"${px ? ` x="${f1(px)}"` : ""}/>`;
  });
  return `<g transform="translate(${f1(x)} ${f1(y)})">${uses.join("")}</g>`;
};
const monthName = (str, x, y) => glyphRun(str, x, y, MS, MTRACK);
// like GitHub: a leading partial month shorter than three weeks gets no label, otherwise it would crowd the next one
// (on the phone each band names the months that have at least three of its weeks, at the first of them: every name fits inside its band)
const labels = (bands.length === 1 ? monthRuns.filter((r, i) => !(i === 0 && r.n < 3)).map((r) => monthName(MON[r.m], cellX(r.c0), GY - cfg.mBase))
  : bands.flatMap((b) => monthRuns.map((r) => { const lo = Math.max(r.c0, b.c0), hi = Math.min(r.c0 + r.n - 1, b.c1); return hi - lo >= 2 ? monthName(MON[r.m], cellX(lo), b.y - cfg.mBase) : ""; }))).join("");
const slots = bands.flatMap((b) => Array.from({ length: 7 }, (_, r) => { const n = cells.filter((d) => d.r === r && d.c >= b.c0 && d.c <= b.c1).length; return n ? `<path d="M${GX} ${f1(b.y + r * P + S / 2)}h${f1((n - 1) * P + S)}"/>` : ""; })).join("");
const HY = 100;                                                           // baseline of the headline, right-aligned to the grid edge
const range = `${dateLabel(first)} \u2013 ${dateLabel(last)}`;
// Phone headline, all outlined: the date range on one line at 24 px (the design minimum for anything essential) and the year's total in
// a marker circle beside the cup, set by one typewriter like the rest of the sheet. The total shrinks (never below 32 px) so that
// even "12,345" stays inside the circle's room, and the circle is as wide as the number plus a pen's breath.
function phoneHead() {
  const total = Number(cal.total).toLocaleString("en-US"), x0 = CUP.x + 150, room = W - 14 - x0;
  const size = Math.max(32, Math.min(42, (room - 46) / (total.length * 0.6))), nw = measure("typeBold", total, { size });
  const cx = x0 + (nw + 30) / 2, cy = CUP.y - 62;
  return `<g fill="${INK.black}">${glyphRun(range, GX, 34, 24)}${typedLine("typeBold", total, { x: x0 + 15, y: cy + size * 0.3, size, seed: "total" })}${glyphRun(Number(cal.total) === 1 ? "contribution" : "contributions", x0 + 2, CUP.y - 6, 24)}</g>`
    + scrawlCircle(cx, cy, nw / 2 + 20, size * 0.55 + 8, { w: 4, fill: INK.red, seed: "total-ring", rough: 0.45 });
}
const headline = bands.length === 1 ? textPath("typeBold", range, { x: GRID_R, y: HY, size: 28, anchor: "end", fill: INK.black, prec: 1 }) : phoneHead();
const furniture = `<g stroke="#cbbea6" stroke-opacity=".4" stroke-width="${S}" stroke-dasharray="${S} ${f1(P - S)}">${slots}</g>
<g fill="${INK.mute}">${labels}</g>
${headline}`;
const monthDefs = [...mGlyph.values()].filter((g) => g.d).map((g) => `<path id="${g.id}" d="${g.d}"/>`).join("");

// ── the cup: ONE trajectory drives both the upright and the lying cup, so the cut between them is invisible ───────────────
// Local frame of lib/cup.mjs, mirrored on the sheet: the handle ends up on the left and the cup falls towards the grid.
const CUPID = "cp", PV = TIP_PV, DXY = [TL.dx, TL.dy];
const LIN = "0 0 1 1", EASE = "0.42 0 0.2 1", FALL = "0.55 0 0.9 0.6", LAND = "0.2 0.6 0.4 1";
const T_CUT = T_TIP + 0.2, T_UP = T_STAND + 0.36;
const PC = [0.4 * DXY[0], -6 + 0.1 * DXY[1]];                              // pose at the cut: 48 degrees over, lifted over the saucer rim
// th = angle in degrees (negative falls towards the grid), p = displacement of the cup's centre, e = easing of the segment that starts here
const upFrames = [
  { t: T_TIP - 0.16, th: 0, p: [0, 0], e: EASE }, { t: T_TIP, th: 5, p: [0, 0], e: FALL },               // it leans back a hair, then goes
  { t: T_CUT, th: -48, p: PC, e: LIN }, { t: T_UP, th: -48, p: PC, e: EASE },                              // hidden in between
  { t: T_UP + 0.2, th: 4, p: [0, 1.6], e: EASE }, { t: T_UP + 0.34, th: -1.5, p: [0, -0.4], e: EASE }, { t: T_UP + 0.5, th: 0, p: [0, 0], e: LIN },
];
const tipFrames = [
  { t: T_CUT, th: -48, p: PC, e: LAND },
  { t: T_TIP + 0.4, th: -TIP - 4, p: [1.04 * DXY[0], DXY[1]], e: EASE },                                    // lands, slides a little too far
  { t: T_TIP + 0.54, th: -TIP + 2.4, p: [0.99 * DXY[0], DXY[1]], e: EASE }, { t: T_TIP + 0.68, th: -TIP - 0.9, p: DXY, e: EASE }, { t: T_TIP + 0.82, th: -TIP, p: DXY, e: LIN },
  { t: T_STAND, th: -TIP, p: DXY, e: EASE }, { t: T_STAND + 0.14, th: -TIP - 2.5, p: [DXY[0], DXY[1] - 5], e: EASE }, { t: T_UP, th: -48, p: PC, e: LIN },   // lifts, then rights itself
];
const sauFrames = [   // the saucer stays put and only rattles, then stays nudged 1.5 degrees (as in lib/cup.mjs) until the cup comes back
  { t: T_TIP + 0.36, th: 0, e: EASE }, { t: T_TIP + 0.46, th: -3.4, e: EASE }, { t: T_TIP + 0.58, th: 0.4, e: EASE }, { t: T_TIP + 0.7, th: -2.1, e: EASE }, { t: T_TIP + 0.82, th: -1.2, e: EASE }, { t: T_TIP + 0.95, th: -1.5, e: LIN },
  { t: T_UP + 0.16, th: -1.5, e: EASE }, { t: T_UP + 0.26, th: 1.3, e: EASE }, { t: T_UP + 0.38, th: -0.5, e: EASE }, { t: T_UP + 0.52, th: 0, e: LIN },
];
const track = (type, frames, val) => {
  const f = [...frames]; if (f[0].t > 0) f.unshift({ ...f[0], t: 0 }); if (f.at(-1).t < D) f.push({ ...f.at(-1), t: D });
  return `<animateTransform attributeName="transform" type="${type}" ${TM()} calcMode="spline" values="${f.map(val).join(";")}" keyTimes="${f.map((a) => kt(a.t)).join(";")}" keySplines="${f.slice(0, -1).map((a) => a.e || LIN).join(";")}"/>`;
};
const pivot = (a, c) => `${f1(a)} ${f1(c[0])} ${f1(c[1])}`;
const C0 = [PV[0] + DXY[0], PV[1] + DXY[1]];                              // where the lying cup's pivot ends up: the rotation centre of its residual turn
const vis = (hidden0, a, b) => `<animate attributeName="visibility" ${TM()} calcMode="discrete" values="${hidden0 ? "hidden;visible;hidden;hidden" : "visible;hidden;visible;visible"}" keyTimes="0;${kt(a)};${kt(b)};1"/>`;
const crnd = makeRnd("cup:v2");
const saucer = saucerArt({ id: CUPID, rnd: crnd, outline: INK.black, band: INK.red, stain: true });
const upArt = cupArt({ id: CUPID, rnd: crnd, outline: INK.black, band: INK.red, sh: 1, interior: uprightInterior });
const tipArt = cupArt({ id: CUPID, rnd: crnd, outline: INK.black, band: INK.red, sh: -1, interior: tippedInterior(CUPID) });
// the halftone contact shadow belongs to the saucer, not to the cup: it stays put (and rattles with the saucer) and fades while the cup is away
const ownShadow = `<ellipse cx="16" cy="-9.2" rx="17" ry="2.6" fill="url(#${CUPID}-b)"><animate attributeName="opacity" ${TM()} values="1;1;0;0;1;1" keyTimes="0;${kt(T_TIP - 0.05)};${kt(T_TIP + 0.12)};${kt(T_UP + 0.14)};${kt(T_UP + 0.26)};1"/></ellipse>`;
// paper-flat shadows: a hard offset copy of the silhouette, no blur (the sheet is mirrored, so local -3.3 is 3 px to the right on the page)
const sauHull = `M${num(SAU.cx - SAU.rx)} ${SAU.cy}A${SAU.rx} ${SAU.ry} 0 0 1 ${num(SAU.cx + SAU.rx)} ${SAU.cy}A${SAU.rx} ${SAU.ry + SAU.th} 0 0 1 ${num(SAU.cx - SAU.rx)} ${SAU.cy}Z`;
const lyMid = (TL.left + TL.right) / 2;
const sauShadow = `<path d="${sauHull}" transform="translate(-3.3 2.4)" fill="#000" opacity=".3"/>`;
const lyShadow = `<ellipse cx="${num(lyMid - 3.3)}" cy="2.6" rx="${num((TL.right - TL.left) / 2 + 2)}" ry="3.4" fill="#000" opacity="0"><animate attributeName="opacity" ${TM()} values="0;0;.3;.3;0;0" keyTimes="0;${kt(T_TIP + 0.38)};${kt(T_TIP + 0.44)};${kt(T_STAND + 0.08)};${kt(T_STAND + 0.16)};1"/></ellipse>`;
const steamRaw = steamArt(crnd, { color: INK.mute, phase: 0.6, shift: 0, heights: cfg.steamH, fade: "early" });   // low wisps that are gone before the top edge
// lib/cup.mjs animates each wisp (opacity 0, .8, .7, 0 at keyTimes 0, .22, .5, 1; motion along "M0 5l(-dir)-24"); here each wisp is frozen at a
// pose p of that cycle, so the ink, shape and fade are the lib's, and the rest pose is the first frame the old loop showed
const FADE = [[0, 0], [0.22, 0.8], [0.5, 0.7], [1, 0]], POSE = [0.3, 0.46, 0.38];
const fadeAt = (p) => { for (let i = 1; i < FADE.length; i++) if (p <= FADE[i][0]) return lerp(FADE[i - 1][1], FADE[i][1], (p - FADE[i - 1][0]) / (FADE[i][0] - FADE[i - 1][0])); return 0; };
let wisp = 0;
const steam = steamRaw.replace(/<g><animate [^>]*\/><animateMotion path="M0 5l(-?\d+)-24"[^>]*\/>(<path d="[^"]*"\/>)<\/g>/g, (_, dx, path) => { const p = POSE[wisp++]; return `<g opacity="${f2(fadeAt(p) * 0.75)}" transform="translate(${f1(dx * p)} ${f1(5 - 24 * p)})">${path}</g>`; });
if (wisp !== 3) throw new Error("lib/cup.mjs steam markup changed: expected 3 wisps, found " + wisp);
const steamFade = `<animate attributeName="opacity" ${TM()} values="1;1;0;0;1;1" keyTimes="0;${kt(T_CUT - 0.05)};${kt(T_CUT)};${kt(T_UP + 0.6)};${kt(T_UP + 1.7)};1"/>`;
const R = `filter="url(#${CUPID}-r)"`;
const cupFrame = (inner) => `<g transform="translate(${CUP.x} ${CUP.y}) scale(${-CUP.scale} ${CUP.scale})"><g transform="translate(0 ${-SHIFT})">\n${inner}\n</g></g>`;
const cupRest = cupFrame(`${sauShadow}\n<g ${R}><use href="#sp-sau"/><ellipse cx="16" cy="-9.2" rx="17" ry="2.6" fill="url(#${CUPID}-b)"/></g>\n<g ${R}><use href="#sp-up"/></g><use href="#sp-steam"/>`);
const cupSvg = cupFrame(`${sauShadow}${lyShadow}
<g ${R}><g>${track("rotate", sauFrames, (a) => pivot(a.th, [SAU.cx, -11]))}<use href="#sp-sau"/>${ownShadow}</g></g>
<g visibility="visible">${vis(false, T_CUT, T_UP)}<g>${track("translate", upFrames, (a) => `${num(a.p[0])} ${num(a.p[1])}`)}<g>${track("rotate", upFrames, (a) => pivot(a.th, PV))}<g ${R}><use href="#sp-up"/></g><g>${steamFade}<use href="#sp-steam"/></g></g></g></g>
<g visibility="hidden">${vis(true, T_CUT, T_UP)}<g>${track("translate", tipFrames, (a) => `${num(a.p[0] - DXY[0])} ${num(a.p[1] - DXY[1])}`)}<g>${track("rotate", tipFrames, (a) => pivot(a.th + TIP, C0))}<g ${R}><g transform="translate(${num(TL.dx)} ${num(TL.dy)}) rotate(${-TIP} ${PV[0]} ${PV[1]})">${tipArt}</g></g></g></g></g>`);

// the glug: a few beads of different sizes run out of the mouth before the pool takes over
const MOUTH = { x: CUP.x - CUP.scale * TL.mouth[0], y: CUP.y + CUP.scale * (TL.mouth[1] - SHIFT) };
const beads = [[0, 1, 3.9], [0.14, -2.5, 2.6], [0.27, 3, 4.2], [0.46, 0.5, 2.2]].map(([dt, dx, r]) => {
  const t0 = T_TIP + 0.52 + dt, x = MOUTH.x + 3 + dx, y0 = MOUTH.y + 8, y1 = IMPACT.y - 2;
  return `<circle cx="${f1(x)}" cy="${f1(y0)}" r="${r}" fill="${WET}" opacity="0"><animate attributeName="opacity" ${TM()} values="0;0;1;1;0;0" keyTimes="0;${kt(t0)};${kt(t0 + 0.04)};${kt(t0 + 0.3)};${kt(t0 + 0.32)};1"/><animate attributeName="cy" ${TM()} values="${f1(y0)};${f1(y0)};${f1(y1)};${f1(y1)}" keyTimes="0;${kt(t0)};${kt(t0 + 0.3)};1"/></circle>`;
}).join("");

// ── the gooey filter. Blur keeps colour, so each dot's wet/dry colour carries through, and alpha is thresholded: the puddle (body)
//    comes from a 3.3 px blur of the dots, so they merge into one shape. The edge is read from a second, wider blur (5 px), whose
//    contours care about curvature: where the edge runs straight the dark tide line is about 1.5 px, in a notch (where real coffee
//    pools and dries last) it widens, and on a bump or a fingertip it is gone, so the line is never a uniform outline. Outside it a
//    pale fringe (the paper wicking the coffee), inside it a two-step darker coffee ring. Thresholds are in twentieths of alpha. ──────
const tbl = (n) => Array.from({ length: 20 }, (_, i) => (i >= n ? 1 : 0)).join(" ");
const thr = (src, n, result) => `<feComponentTransfer in="${src}" result="${result}"><feFuncA type="discrete" tableValues="${tbl(n)}"/></feComponentTransfer>`;
const flood = (color, opacity, mask, result) => `<feFlood flood-color="${color}"${opacity < 1 ? ` flood-opacity="${opacity}"` : ""}/><feComposite in2="${mask}" operator="in" result="${result}"/>`;
const goo = `<filter id="sp-goo" filterUnits="userSpaceOnUse" x="0" y="${cfg.latTop(GY) - 16}" width="${W}" height="${cfg.latBot(GRID_B, H) + 42 - (cfg.latTop(GY) - 16)}" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceGraphic" stdDeviation="3.3" result="c"/><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="w"/>
${thr("c", 10, "body")}${thr("w", 4, "fringe")}${thr("w", 9, "outer")}${thr("w", 12, "mid")}${thr("w", 16, "core")}
${flood(FRINGE, 0.5, "fringe", "halo")}${flood("#5e3818", 0.7, "outer", "rim")}
<feComposite in="body" in2="mid" operator="out" result="b1"/>${flood(RIMC, 0.26, "b1", "ring1")}<feComposite in="body" in2="core" operator="out" result="b2"/>${flood(RIMC, 0.24, "b2", "ring2")}
<feMerge><feMergeNode in="halo"/><feMergeNode in="rim"/><feMergeNode in="body"/><feMergeNode in="ring2"/><feMergeNode in="ring1"/></feMerge></filter>`;
const CSS = `<style>.t{stroke-width:1.3;stroke-linejoin:round}.l1{fill:#6c645b;stroke:#6c645b;opacity:.9}.l2{fill:#4a443d;stroke:#4a443d;opacity:.95}.l3{fill:#2b2622;stroke:#2b2622}.l4{fill:${INK.black};stroke:${INK.black}}.s{fill:none;stroke-linecap:round}.rest{display:none}@media (prefers-reduced-motion:reduce){.live{display:none}.rest{display:inline}}</style>`;
const frames = (a) => ({ v: a.map((f) => f1(f[1])).join(";"), k: a.map((f) => kt(f[0])).join(";") });
const pf = frames([[0, W], [T_P0 - 0.14, W], [T_P0 - 0.1, 0], ...HEAD, [D, X1]]), wf = frames([[0, -120], [T_P0 - 0.01, -120], ...HEAD, [D, X1]]);
const masks = `<linearGradient id="sp-wg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#000"/><stop offset=".055" stop-color="#fff"/></linearGradient>
<mask id="sp-print" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#fff"><animate attributeName="width" ${TM()} values="${pf.v}" keyTimes="${pf.k}"/></rect></mask>
<mask id="sp-wipe" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><rect x="-120" width="1100" height="${H}" fill="url(#sp-wg)"><animate attributeName="x" ${TM()} values="${wf.v}" keyTimes="${wf.k}"/></rect></mask>`;

// ── assemble ───────────────────────────────────────────────────────────────────────────────────────────────────────────
const paper = paperBg({ id: "pp", w: W, h: H, seed: "spill-sheet", mottle: 0.5, vignette: 0.55 });
const art = `<g id="sp-sau">${saucer}</g><g id="sp-up">${upArt}</g><g id="sp-steam"><g fill="${INK.mute}">${steam}</g></g>`;
const inkCell = (c, r, rr) => {
  const x = cellX(c), y = cellY(r, c), j = () => jitter(rr, 0.75), s = S + jitter(rr, 0.35);
  return ptsD([[x + j(), y + j()], [x + s + j(), y + j()], [x + s + j(), y + s + j()], [x + j(), y + s + j()]].map((p) => [r1(p[0]), r1(p[1])]));
};
function build({ DB }) {
  const dots = stainDots(); dots.forEach((o) => (o.b = Math.floor(o.T / DB)));
  const audit = () => coverBuckets(dots.filter((o) => o.g !== "x"));   // specks are not part of the puddle
  let cov = audit();
  for (let it = 0; it < 3 && cov.todo.some((t) => t.b < 0); it++) {      // a day whose corner the dots missed gets a dot there, in a later bucket
    const nb = Math.max(...dots.map((o) => o.b)) + 1;
    cov.todo.filter((t) => t.b < 0).forEach((t) => t.miss.forEach(([x, y]) => dots.push({ x, y, w: 10, T: nb * DB, b: nb, g: "m" })));
    cov = audit();
  }
  if (cov.todo.some((t) => t.b < 0)) throw new Error("a day is never covered by the coffee");
  // days: four paths, one per level, and no animation of their own. The stain is opaque and drawn over them, so a day is swallowed
  // exactly where the front passes (frame for frame identical to hiding each day by hand, which this file used to do), and the print
  // mask alone brings them back. Cells are visited in calendar order, so every square keeps its own hand-set jitter.
  const rr = makeRnd("ink:" + SEED), byLevel = {};
  for (const t of cov.todo) byLevel[t.d.level] = (byLevel[t.d.level] ?? "") + inkCell(t.d.c, t.d.r, rr);
  const days = `<g id="sp-days">${[1, 2, 3, 4].filter((l) => byLevel[l]).map((l) => `<path class="t l${l}" d="${byLevel[l]}"/>`).join("")}</g>`;
  // the stain: dots grouped by arrival bucket and radius class
  const byKey = new Map();
  for (const o of dots) {
    const k = o.g + o.b; if (!byKey.has(k)) byKey.set(k, { g: o.g, b: o.b, w: new Map() });
    const e = byKey.get(k), w = f1(o.w); (e.w.get(w) ?? e.w.set(w, []).get(w)).push([Math.round(o.x), Math.round(o.y)]);
  }
  // a dot is a zero-length round-capped stroke; coordinates are chained as small relative moves (re-anchored every 24 dots, so the
  // 0.01 px that each h.01 adds never shows) which costs about 9 bytes a dot instead of 12
  const dotsD = (pts) => { pts.sort((a, b) => Math.round(a[1] / 10) - Math.round(b[1] / 10) || a[0] - b[0]); let d = "", px = 0, py = 0; pts.forEach(([x, y], i) => { d += i % 24 ? `m${x - px} ${y - py}h.01` : `M${x} ${y}h.01`; px = x; py = y; }); return d.replace(/ -/g, "-"); };
  const bucketSvg = (e) => {
    const a = when(e.b * DB), dd = e.g !== "m" ? 2.1 : lerp(7, 2.4, Math.pow(clamp((e.b * DB) / T_COVER), 0.85));   // thick pool near the cup dries last, thin tongues first
    const dry = e.g === "x" ? SPECK : shade(DRYC, Math.sin(e.b * 1.25) * 0.07 + (e.b % 7 === 0 ? -0.06 : 0) + (e.g === "d" ? 0.04 : 0));
    const paths = [...e.w.entries()].map(([w, pts]) => `<path d="${dotsD(pts)}" stroke-width="${w}"/>`).join("");
    return `<g class="s" stroke="${WET}" opacity="0"><animate attributeName="opacity" ${TM()} values="0;0;1;1" keyTimes="0;${kt(a)};${kt(a + RAMP)};1"/><animate attributeName="stroke" ${TM()} values="${WET};${WET};${dry};${dry}" keyTimes="0;${kt(a)};${kt(a + dd)};1"/>${paths}</g>`;
  };
  const inOrder = [...byKey.values()].sort((a, b) => a.b - b.b || (a.g < b.g ? -1 : 1));
  const bucketsSvg = inOrder.filter((e) => e.g !== "x").map(bucketSvg).join("\n"), specksSvg = inOrder.filter((e) => e.g === "x").map(bucketSvg).join("\n");
  // the stain: hidden (and so never filtered or painted) except while a run needs it; the animated layers are marked .live, and
  // everything the reduced-motion copy needs is drawn once in <defs> and used twice
  const stain = `<g visibility="hidden">${vis(true, T_LAND - 0.05, T_P1 + 0.1)}<g mask="url(#sp-wipe)">${specksSvg}<g filter="url(#sp-goo)">${bucketsSvg}</g></g></g>`;
  const defs = `${paper.defs}${cupDefs(CUPID, { shadow: "none" })}${CSS}${goo}${masks}${days}${art}${monthDefs}`;
  const body = `${paper.body}
<g class="live"><use href="#sp-days" mask="url(#sp-print)"/>${stain}</g>
<use class="rest" href="#sp-days"/>
<g style="mix-blend-mode:multiply">${furniture}</g>
<g class="live">${beads}${cupSvg}</g>
<g class="rest">${cupRest}</g>`;
  const svg = svgDoc({ w: W, h: H, title: `Contribution calendar for the last 12 months (${dateLabel(first)} to ${dateLabel(last)}): a spilled cup of coffee eats the days one at a time`, desc: "Each square is a day. A cup is knocked over and coffee spills across the sheet, covering the days it reaches; then the stain is wiped away and the days are printed back. It plays a few times, then rests.", defs, body });
  return { svg, bytes: Buffer.byteLength(svg), stats: `lit days ${lit.length}, dots ${dots.length}, buckets ${byKey.size}, ${D}s run` };
}
return build;
}

// One sheet within budget: finer stain steps first, coarser if the file is heavy; a calendar that cannot fit fails loudly.
function finish(cfg, file) {
  const build = sheet(cfg);
  let out;
  for (const DB of [0.34, 0.5, 0.75]) { out = build({ DB }); if (out.bytes <= BUDGET) break; console.log(`${file}: over budget (${out.bytes} B), retrying with coarser steps`); }
  if (out.bytes > BUDGET) throw new Error(`${file} is ${out.bytes} bytes, the budget is ${BUDGET}`);
  return out;
}
// Build both before writing either: a failure leaves the previous pair on the output branch, never a new sheet with an old twin.
const outs = [[DESK, OUT], [MOB(), OUT_M]].map(([cfg, file]) => ({ file, ...finish(cfg, file) }));
for (const o of outs) { writeSvg(o.file, o.svg); console.log(o.stats); }
setTimeout(() => process.exit(), 150).unref();                                 // a timed-out request may still hold a socket open: do not wait for it
