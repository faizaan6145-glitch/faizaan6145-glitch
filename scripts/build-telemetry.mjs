// Builds the live telemetry ledger from real GitHub data (public only, no dependencies):
//   dist/telemetry.svg    860 wide, shown on desktop        dist/telemetry-m.svg   430 wide, served below 600 px by <picture>
// One page of ledger paper lying on the black desk (a little crooked, a flat paper shadow, torn along the foot so the red margin rules
// stop at the tear, like the index card in quote.svg): four numbers as a column (one lead figure, three entries under it, a hand-inked
// rule between each, no two alike), a 60-day bar chart inked by hand with a dried coffee stain under the busiest day (and a ballpoint
// note aimed at that bar), and the top languages on a taped slip. The stain lies UNDER the ink, so every bar stays black and readable.
// Fully static (no SMIL), so gentle filters are fine.
//
//   CI:       node scripts/build-telemetry.mjs                                (GITHUB_TOKEN comes from the workflow)
//   local:    GITHUB_TOKEN=$(gh auth token) node scripts/build-telemetry.mjs [--out dist/telemetry.svg]
//   offline:  node scripts/build-telemetry.mjs --data raw.json               (the GraphQL `data` object, for design work)
//             node scripts/build-telemetry.mjs --cal calendar.json           (calendar from a file; languages still need the API)
//
// Every number comes from the API: today is the last day of the contribution calendar (no system clock in the picture), the coffee
// is seeded by that date so it changes daily. A missing field omits its element; only a total API failure ends the run, with a clean
// message (the token is never printed) and a non-zero exit so the workflow keeps the last good files instead of publishing holes.
import { readFileSync } from "node:fs";
import { svgDoc, writeSvg, f1 } from "./lib/svg.mjs";
import { INK } from "./lib/tokens.mjs";
import { makeRnd, jitter, range, gauss } from "./lib/rng.mjs";
import { rad, poly, clamp, blobPoints, spline, TAU } from "./lib/geom.mjs";
import { paperBg, tape, shadowDefs, halftoneDefs, sheetOutline } from "./lib/paper.mjs";
import { textPath, measure, metrics } from "./lib/type.mjs";
import { scrawlArrow, scrawlLine, brush } from "./lib/hand.mjs";
import { ring } from "./lib/coffee.mjs";
import { L as LIQ } from "./liquid.mjs";
import { gql, LOGIN } from "./lib/gh.mjs";

const arg = (name, dflt) => { const i = process.argv.indexOf(name); const v = process.argv[i + 1]; return i > 0 && v && !v.startsWith("--") ? v : dflt; };
const OUT = arg("--out", "dist/telemetry.svg");
const OUT_M = OUT.replace(/(\.svg)?$/i, "-m.svg");

// ── data ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// `allPublic` is what the Repositories tab shows (forks included); the language bytes come from the original, non-fork repositories only.
const REPOS_Q = `allPublic: repositories(ownerAffiliations:OWNER, privacy:PUBLIC){ totalCount } repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100){ totalCount nodes{ languages(first:10, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name } } } } }`;
const CAL_Q = `contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scrub = (e) => { let m = String(e?.message ?? e); const t = process.env.GITHUB_TOKEN; if (t) m = m.split(t).join("***"); return m.slice(0, 400); };
// a hung connection must not eat the job's whole time limit (lib/gh.mjs gql() has no timeout of its own)
const withTimeout = (p, ms, what) => { let t; return Promise.race([p, new Promise((_, rej) => { t = setTimeout(() => rej(new Error(`${what} timed out after ${ms / 1000}s`)), ms); })]).finally(() => clearTimeout(t)); };

async function fetchUser(parts) {
  if (!process.env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN is required (or build offline with --data raw.json or --cal calendar.json)");
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const d = await withTimeout(gql(`query($login:String!){ user(login:$login){ ${parts.join(" ")} } }`, { login: LOGIN }), 25000, "GitHub request");
      if (!d?.user) throw new Error(`no GitHub user "${LOGIN}"`);
      return d.user;
    } catch (e) { last = e; console.error(`GitHub request ${attempt}/3 failed: ${scrub(e)}`); if (attempt < 3) await sleep(attempt * 2500); }
  }
  throw new Error(scrub(last));
}

// -> { user } shaped like the GraphQL answer; calendar optionally replaced by a saved file (lib/gh.mjs format or a raw dump)
async function load() {
  const dataFile = arg("--data"), calFile = arg("--cal");
  if (dataFile) { const j = JSON.parse(readFileSync(dataFile, "utf8")); return j.data?.user ?? j.user ?? j; }
  if (calFile) {
    const raw = JSON.parse(readFileSync(calFile, "utf8"));
    const days = raw.weeks?.[0]?.contributionDays ? raw.weeks.flatMap((w) => w.contributionDays.map((x) => ({ date: x.date, contributionCount: x.contributionCount }))) : raw.weeks.flat().map((x) => ({ date: x.date, contributionCount: x.count }));
    const user = { contributionsCollection: { contributionCalendar: { totalContributions: raw.totalContributions ?? raw.total, weeks: [{ contributionDays: days }] } } };
    if (process.env.GITHUB_TOKEN) { try { Object.assign(user, await fetchUser([REPOS_Q])); } catch (e) { console.error("repositories skipped:", scrub(e)); } }
    return user;
  }
  return fetchUser([REPOS_Q, CAL_Q]);
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], MONU = MON.map((m) => m.toUpperCase());
const dateParts = (iso) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso ?? ""); return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null; };
const dayLabel = (iso, up) => { const p = dateParts(iso); return p ? `${p.d} ${(up ? MONU : MON)[p.m]}` : ""; };
const fullDate = (iso) => { const p = dateParts(iso); return p ? `${p.d} ${MONU[p.m]} ${p.y}` : ""; };   // 22 DEC 2026, the same style as the contribution sheet

function derive(user) {
  const cal = user?.contributionsCollection?.contributionCalendar;
  const horizon = new Date(Date.now() + 864e5).toISOString().slice(0, 10);           // a calendar can run a day ahead of UTC, never further
  const days = (cal?.weeks ?? []).flatMap((w) => w?.contributionDays ?? []).filter((d) => d && dateParts(d.date) && d.date <= horizon)
    .map((d) => ({ date: d.date, n: Math.max(0, Math.floor(Number(d.contributionCount) || 0)) })).sort((a, b) => a.date.localeCompare(b.date));
  const m = { days, today: days.at(-1)?.date ?? null };
  if (Number.isFinite(cal?.totalContributions)) m.total = cal.totalContributions;
  if (days.length) {
    let best = 0, run = 0;
    for (const d of days) { run = d.n > 0 ? run + 1 : 0; best = Math.max(best, run); }
    let cur = 0, i = days.length - 1;
    if (days[i].n === 0) i--;                                                         // today may not have commits yet
    for (; i >= 0 && days[i].n > 0; i--) cur++;
    m.best = best; m.current = cur;
    m.series = days.slice(-60);
    m.sig = days.filter((d) => d.n === 30).length;                                    // days of exactly 30: the signature commits (see SIGNATURE_LEGEND)
    let pk = -1; m.series.forEach((d, k) => { if (d.n > 0 && (pk < 0 || d.n >= m.series[pk].n)) pk = k; });   // busiest day, the latest wins a tie
    m.peak = pk;
  }
  const repos = user?.repositories, all = user?.allPublic?.totalCount;
  if (Number.isFinite(all)) { m.repoCount = all; m.repoQual = "public"; }             // the number the Repositories tab shows
  if (repos) {
    const nodes = repos.nodes ?? [];
    if (m.repoCount == null) { m.repoCount = Number.isFinite(repos.totalCount) ? repos.totalCount : nodes.length; m.repoQual = "original"; }   // forks not counted: say so
    const bytes = {};
    for (const r of nodes) for (const e of r?.languages?.edges ?? []) if (e?.node?.name && e.size > 0) bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
    const sum = Object.values(bytes).reduce((a, b) => a + b, 0);
    m.langs = sum ? Object.entries(bytes).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([name, b]) => ({ name, pct: (b / sum) * 100 })) : [];
  }
  m.seed = `${m.today}:${m.series?.[m.peak]?.date ?? ""}:${m.series?.[m.peak]?.n ?? 0}`;
  return m;
}

// ── small helpers ────────────────────────────────────────────────────────────────────────────────────────────────────────
const nf = (n) => n.toLocaleString("en-US");
const c = (n) => String(f1(n)).replace(/^(-?)0\./, "$1.");                           // compact number: .5, -.3
const T10 = (v) => { if (!v) return "0"; const a = Math.abs(v), i = (a / 10) | 0, f = a % 10; return (v < 0 ? "-" : "") + (i || "") + (f ? "." + f : ""); };
// closed polygons as relative path data in whole tenths of a px (no rounding drift, about 6 bytes a corner)
const ringsD = (rings) => rings.map((p) => { const q = p.map(([x, y]) => [Math.round(x * 10), Math.round(y * 10)]); let d = `M${T10(q[0][0])} ${T10(q[0][1])}l`, prev = ""; for (let i = 1; i < q.length; i++) for (const v of [q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]]) { const t = T10(v); d += !prev || t[0] === "-" || (t[0] === "." && prev.includes(".")) ? t : " " + t; prev = t; } return d + "z"; }).join("");

// Typed text from shared glyphs. A 24 px Courier Prime letter costs about 330 bytes as a path, so each distinct letter is drawn once in
// <defs> and every use is a ~25 byte <use>. Courier has no kerning, so a glyph's place is just the width of the text before it.
// Each letter is nudged a hair off the baseline (a typewriter is never level). `rot` tilts every letter (handwriting).
function makeType(prefix) {
  const defs = new Map();
  const glyph = (font, size, ch) => {
    const k = `${font}|${size}|${ch}`;
    if (!defs.has(k)) { const d = /\sd="([^"]*)"/.exec(textPath(font, ch, { size, prec: 1, missing: "skip" }))?.[1]; defs.set(k, d ? { id: prefix + defs.size.toString(36), d } : null); }
    return defs.get(k);
  };
  const text = (font, size, str, x, y, { track = 0, fill, anchor = "start", jx = 0.22, jy = 0.38, rot = 0, attrs = "" } = {}) => {
    const rnd = makeRnd("typed:" + str + ":" + Math.round(x) + ":" + Math.round(y)), chars = [...str], m = { size, track, missing: "skip" };
    const total = measure(font, str, m), x0 = anchor === "middle" ? x - total / 2 : anchor === "end" ? x - total : x, tr = (track / 1000) * size;
    let out = "";
    chars.forEach((ch, i) => {
      if (ch === " ") return;
      const g = glyph(font, size, ch); if (!g) return;
      const px = (i ? measure(font, chars.slice(0, i).join(""), m) + tr : 0) + jitter(rnd, jx), py = jitter(rnd, jy);
      if (rot) out += `<use href="#${g.id}" transform="translate(${c(px)} ${c(py)}) rotate(${c(jitter(rnd, rot))})"/>`;
      else out += `<use href="#${g.id}"${Math.abs(px) >= 0.05 ? ` x="${c(px)}"` : ""}${Math.abs(py) >= 0.05 ? ` y="${c(py)}"` : ""}/>`;
    });
    return `<g transform="translate(${f1(x0)} ${f1(y)})"${fill ? ` fill="${fill}"` : ""}${attrs ? " " + attrs : ""}>${out}</g>`;
  };
  return { text, width: (font, size, str, track = 0) => measure(font, str, { size, track, missing: "skip" }), defs: () => [...defs.values()].filter(Boolean).map((g) => `<path id="${g.id}" d="${g.d}"/>`).join("") };
}

// ── the pieces ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// An optional plain caption for the plateaus of 30. The repository timestamppp (public, linked from the README) draws FAIZAAN in the
// contribution calendar with 30 dated commits per lit day, and the API shows nearly all of the year's commits come from it, which is why
// most active days read exactly 30. It is new public copy, so it stays OFF until the owner says yes: set this to true and rebuild. When on, it
// is drawn only while the data still shows the pattern (10+ days of exactly 30 in the year, 3+ in the chart): between the two axis labels
// if it fits there, otherwise on a row of its own under the axis (the phone sheet).
const SIGNATURE_LEGEND = false;
const SIG_TEXT = "30s spell FAIZAAN";
const RULE = "#a99b82";
const MUTE2 = "#4a443b";                      // INK.mute (#6c645b) is too faint in Courier's thin weight; this is about 7:1 on the paper, and its anti-aliased stems still clear 4.5:1
const RULE0 = 10, PITCH = 30;                 // the ruled lines: every number, label and the chart's axis sits on one
// The rules between the ledger entries are drawn by hand, so no two are alike: where each sits in its gap (dy), how much of the column it
// crosses (b), which way it leans, how hard the pen pressed (w).
const HAIR = [{ a: 0, b: 1, dy: 19, lean: 0.8, w: 1.6 }, { a: 5, b: 0.88, dy: 25, lean: -0.5, w: 1.3 }, { a: 0, b: 0.97, dy: 16, lean: 0.4, w: 1.8 }];
const snap = (y) => RULE0 + Math.ceil((y - RULE0) / PITCH - 1e-6) * PITCH;   // the first ruled line at or below y

// Sixty days of ink. Every bar is its own slightly crooked polygon: width +-14 %, corners +-0.6 px, a hair of lean; days with nothing get
// a short tick so the baseline still counts the days (they stand on the axis stroke). Today is printed red, and when it is still empty
// (the build runs at midnight UTC) it is a short, stubby red mark instead of a 2 px sliver.
function chartBars({ series, x0, x1, base, hMax, seed, wk }) {
  const rnd = makeRnd("bars:" + seed), n = series.length, pitch = (x1 - x0) / Math.max(n, 60), max = Math.max(1, ...series.map((d) => d.n));
  const full = [], ticks = [], geo = [];
  let red = "";
  series.forEach((d, i) => {
    const now = i === n - 1, stub = now && !d.n;
    const cx = x1 - (n - i - 0.5) * pitch, w = pitch * wk * (1 + jitter(rnd, 0.14)) * (stub ? 1.7 : 1), h = d.n ? Math.max(3.4, (d.n / max) * hMax) : stub ? 5.4 : 1.9;
    const j = () => jitter(rnd, 0.6), lean = jitter(rnd, 0.55), top = base - h;
    const poly4 = [[cx - w / 2 + j(), base + 1.6 + j() * 0.4], [cx + w / 2 + j(), base + 1.6 + j() * 0.4], [cx + w / 2 + lean + j(), top + j()], [cx - w / 2 + lean + j(), top + j()]];
    geo.push({ cx, top, h, w, d });
    if (now) red += ringsD([poly4]);
    else (d.n ? full : ticks).push(poly4);
  });
  // the axis is one pen stroke along the bars' feet (through points, so it cannot wander off them), thinning where the pen lifts
  const ay = base + 1.1, L = x1 - x0 + 14, axis = brush([[x0 - 7, ay], [x0 + L * 0.33, ay + 0.35], [x0 + L * 0.68, ay - 0.15], [x1 + 7, ay + 0.3]], { w: 2.3, rough: 0.3, seed: "axis", fill: INK.black, taper: [0.75, 0.45] });
  const svg = `<path d="${ringsD(full)}" fill="${INK.black}"/>${ticks.length ? `<path d="${ringsD(ticks)}" fill="${INK.black}" opacity=".5"/>` : ""}${axis}<path d="${red}" fill="${INK.red}"/>`;
  return { svg, geo, pitch };
}

// The stain. Coffee that was spilled on the printed page and dried there: it lies UNDER the ink (so the chart is printed on top of it and
// every bar stays black and readable, whatever it covers), it is thin and translucent, and what shows of it is the tide line at its edge
// and the darker band where it pooled before it dried. lib/coffee.mjs supplies the cup ring; the rest is drawn here, because its splotch()
// is three nested lobes, its drip() has a hard cap and its splatter() draws clip-art teardrops.
const DRY = "#b98c5a";                                                   // dried coffee, as the palette in docs/DESIGN.md has it (wet is #42250f); the rim and the drops stay on LIQ
const WASH = 0.4;                                                        // fill opacity of the dried wash
const BODY = 0.4;                                                        // fill opacity of a run where it leaves the stain (the wash plus a little of the tide band)

// A run: wide where it leaves the stain, thinning, ending in a round bead. It fades in (through a vertical gradient of its own opacity)
// from nothing inside the stain to BODY at the rim, so the two read as one liquid and no cap or darker overlap shows. The outline is an
// open stroke with the same fade (no line across the top where it joins the stain).
function run({ id, x, y, len, w, lean, bead, rim }) {
  const tx = x + lean, ty = y + len, fw = w * 1.05, nk = Math.max(bead * 0.5, w * 0.34), ramp = Math.max(7, rim - y + 2);
  const d = `M${c(x - fw)} ${c(y)}C${c(x - w * 0.42)} ${c(y + len * 0.32)} ${c(tx - nk)} ${c(ty - bead * 2.1)} ${c(tx - bead)} ${c(ty - bead * 0.5)}A${c(bead)} ${c(bead)} 0 1 0 ${c(tx + bead)} ${c(ty - bead * 0.5)}C${c(tx + nk)} ${c(ty - bead * 2.1)} ${c(x + w * 0.42)} ${c(y + len * 0.32)} ${c(x + fw)} ${c(y)}`;
  const grad = (gid, col, op) => `<linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="${c(y)}" x2="0" y2="${c(y + ramp)}"><stop offset="0" stop-color="${col}" stop-opacity="0"/><stop offset="1" stop-color="${col}" stop-opacity="${op}"/></linearGradient>`;
  return `${grad(id + "f", DRY, BODY)}${grad(id + "s", LIQ.deep, 0.5)}<path d="${d}Z" fill="url(#${id}f)"/><path d="${d}" fill="none" stroke="url(#${id}s)" stroke-width="1"/>`;
}

// Flung drops: a power law of sizes (many specks, a few beads). Beads are lumpy ovals stretched along the throw (no pointed water-drop
// icons), and each bigger one throws a speck or two of satellites on ahead of it. They are dried too: a pale body inside a dark rim.
// `ok(x, y, size)` says whether a drop may land there.
function flung({ cx, cy, rx, ry, n, dir, seed, ok }) {
  const rnd = makeRnd("flung:" + seed); let out = "";
  for (let i = 0; i < n; i++) {
    const a = rad(dir + gauss(rnd) * 58), ca = Math.cos(a), sa = Math.sin(a);
    const edge = (rx * ry) / Math.hypot(ry * ca, rx * sa), size = 1 + Math.pow(rnd(), 2.5) * 4.6, dist = edge * (1.1 + Math.pow(rnd(), 1.6) * 1.05) * (1 + 0.25 * Math.cos(a - rad(dir)));
    const x = cx + ca * dist, y = cy + sa * dist, stretch = range(rnd, 1.05, 1.5), sat = rnd() < 0.7 ? 2 : 1, sd = range(rnd, 1.9, 3), a0 = rnd() * TAU;
    const lumps = Array.from({ length: 8 }, () => 1 + jitter(rnd, 0.16));                      // always rolled, so a rejected drop does not reshuffle the rest
    if (size > 2.2) {
      if (!ok(x, y, size * stretch)) continue;
      const pts = lumps.map((k, j) => { const t = a0 + (j / 8) * TAU, u = Math.cos(t) * size * stretch * k, v = Math.sin(t) * size * k; return [x + u * ca - v * sa, y + u * sa + v * ca]; });
      out += `<path d="${spline(pts, true)}" fill="${LIQ.base}" fill-opacity=".5" stroke="${LIQ.deep}" stroke-opacity=".6" stroke-width=".8"/>`;
    } else {
      if (!ok(x, y, size)) continue;
      out += `<circle cx="${c(x)}" cy="${c(y)}" r="${c(size)}" fill="${LIQ.mid}" fill-opacity=".7"/>`;
    }
    if (size > 3) for (let k = 0; k < sat; k++) {
      const sr = range(rnd, 0.7, 1.25), d2 = size * stretch * sd * (1 + k * 0.7), sx = x + ca * d2 + jitter(rnd, 1.2), sy = y + sa * d2 + jitter(rnd, 1.2);
      if (ok(sx, sy, sr)) out += `<circle cx="${c(sx)}" cy="${c(sy)}" r="${c(sr)}" fill="${LIQ.mid}" fill-opacity=".7"/>`;
    }
  }
  return out;
}

// ring (where the cup stood) + stain + two runs + flung drops, in that order. The stain is a wash, a darker band just inside its edge
// (it pooled there while it dried; the band is thicker on the side it ran to) and a thin tide line, all roughened and mottled by one
// filter (tl-st). The runs leave from the stain's real lower rim and are cut short of the axis.
function coffee({ cx, cy, rx, ry, seed, dir, base, side, box, keep = [], rot }) {
  const rnd = makeRnd("cof:" + seed);
  const ok = (x, y, s) => x - s >= box.x0 && x + s <= box.x1 && y - s >= box.y0 && y + s <= box.y1 && !keep.some(([a, b, c2, d]) => x + s > a && x - s < c2 && y + s > b && y - s < d);
  const rr = ry * 0.95;
  let s = ring({ cx: cx + side * rx * 0.72, cy: Math.min(cy + ry * 0.3, base - rr * 0.85), r: rr, seed: seed + "r", op: 0.5, w: 3 });
  const o = blobPoints(cx, cy, rx, ry, { n: 34, amp: 0.1, lobes: 3, lobeAmp: 0.34, seed, rot }), ph = rnd() * TAU, flow = side > 0 ? 0.5 : Math.PI - 0.5;
  const inner = o.map(([x, y], i) => { const a = Math.atan2(y - cy, x - cx), k = 0.79 + 0.13 * (0.5 + 0.5 * Math.cos(a - flow)) + 0.035 * Math.sin(i * 1.9 + ph); return [cx + (x - cx) * k, cy + (y - cy) * k]; });
  const d = spline(o, true), di = spline(inner, true);
  const rim = (x) => { let y = -Infinity; for (let i = 0; i < o.length; i++) { const [x1, y1] = o[i], [x2, y2] = o[(i + 1) % o.length]; if ((x1 - x) * (x2 - x) <= 0 && x1 !== x2) y = Math.max(y, y1 + ((y2 - y1) * (x - x1)) / (x2 - x1)); } return y === -Infinity ? cy + ry : y; };
  const xa = cx - rx * range(rnd, 0.2, 0.42), xb = cx + rx * range(rnd, 0.28, 0.5), ya = Math.min(rim(xa - 10), rim(xa), rim(xa + 10)) - 5, yb = Math.min(rim(xb - 4), rim(xb), rim(xb + 4)) - 8;
  const lenA = Math.min(rr * range(rnd, 0.28, 0.36) + rim(xa) - ya, base - 9 - ya), lenB = Math.min(rr * range(rnd, 0.48, 0.58) + rim(xb) - yb, base - 9 - yb);   // lengths run from inside the rim to the bead
  let runs = "";
  if (lenA - (rim(xa) - ya) > 7) runs += run({ id: "tlra", x: xa, y: ya, len: lenA, w: 9.4, lean: 2.4, bead: 4.7, rim: rim(xa) });     // short and fat, leaning right
  if (lenB - (rim(xb) - yb) > 10) runs += run({ id: "tlrb", x: xb, y: yb, len: lenB, w: 3.6, lean: -3.1, bead: 2.4, rim: rim(xb) });    // long and thin, leaning left
  s += `<g filter="url(#tl-st)"><path d="${d}" fill="${DRY}" fill-opacity="${WASH}"/><path d="${d}${di}" fill="${LIQ.deep}" fill-opacity=".3" fill-rule="evenodd"/><path d="${d}" fill="none" stroke="${LIQ.deep}" stroke-opacity=".5" stroke-width="1.5" stroke-linejoin="round"/><path d="${di}" fill="none" stroke="${LIQ.deep}" stroke-opacity=".2" stroke-width="1"/>${runs}</g>`;
  s += flung({ cx, cy, rx, ry, n: 26, dir, seed, ok });
  return s;
}

// ── composition ────────────────────────────────────────────────────────────────────────────────────────────────────────────
// One printing run for the numbers and the bars: edges roughened a hair and a few specks of paper tooth knocked out of the ink.
const INK_FILTER = `<filter id="tl-ink" x="-1%" y="-1%" width="102%" height="102%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="1.1" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -20 0 0 0 15.9" result="k"/><feComposite in="d" in2="k" operator="in"/></filter>`;

// The stain's own filter: the edge is roughened (a slow wander, so the blob stops being a clean spline) and the density is mottled (the
// wash is thinner in places, the tide line breaks up), the way coffee dries into paper fibre. Static, like INK_FILTER.
const STAIN_FILTER = `<filter id="tl-st" x="-14%" y="-14%" width="128%" height="136%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="3" seed="11" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="7" xChannelSelector="R" yChannelSelector="G" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".1" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.6 0 0 0 .08" result="a"/><feComposite in="d" in2="a" operator="in"/></filter>`;

function compose(m, P) {
  const T = makeType("tg"), PW = P.PW, seed = m.seed;
  // small outlined labels (the axis ends, the sync stamp): Courier Prime outlined like everything else, not live <text>, so every viewer sees the same face
  const lab = (str, x, y, { bold = false, ...o } = {}) => T.text(bold ? "typeBold" : "type", P.lab, str, x, y, { fill: MUTE2, track: 70, ...o });

  // ── the ledger: a lead figure, then entries, each closed by a hand-inked rule. Every entry reads numeral, LABEL, qualifier.
  // Desktop: the lead stacks (numeral / label / qualifier); the rest set the numeral beside a two-line label+qualifier block whose top
  // and baseline match the numeral's. Phone: a 2 x 2 block of stacked entries. Baselines stay on the ruled lines.
  const E = [];
  if (m.total != null) E.push({ num: nf(m.total), label: "CONTRIBUTIONS", qual: "last 12 months", k: "total" });
  if (m.current != null) E.push({ num: nf(m.current), label: "DAY STREAK", qual: "right now", k: "cur", hot: true });
  if (m.best != null) E.push({ num: nf(m.best), label: "BEST STREAK", qual: "past year", k: "best" });
  if (m.repoCount != null) E.push({ num: nf(m.repoCount), label: "REPOSITORIES", qual: m.repoQual ?? "public", k: "repos" });
  const S0 = P.stats, numW = (e, size) => measure("anton", e.num, { size, track: -8 });
  const fitSize = (e, size) => { const w = numW(e, size); return w > S0.maxNumW ? size * (S0.maxNumW / w) : size; };
  const numeral = (e, x, y, size) => textPath("anton", e.num, { x, y, size, track: -8, fill: e.hot ? INK.red : INK.black, prec: 1 });
  const label = (e, x, y) => T.text("typeBold", 24, e.label, x, y, { fill: INK.black, track: S0.track });
  const qual = (e, x, y) => T.text("type", 24, e.qual, x, y, { fill: MUTE2 });
  const hair = (h, x, x2, y, k) => scrawlLine(x + h.a, y, x + (x2 - x) * h.b, y + h.lean, { w: h.w, rough: 0.35, fill: INK.black, opacity: 0.6, seed: "hl" + k });
  const capOf = (size) => metrics("anton", size).cap;
  let nums = "", typed = "", seps = "", statsBottom = 0, gridRule = "";
  const stacked = (e, x, N, size) => { nums += numeral(e, x, N, size); typed += label(e, x, N + 30) + qual(e, x, N + 60); return N + 60; };   // -> last baseline

  if (P.mode === "column") {
    // entries with a short numeral go beside their label; a long one (a streak of 100+ days) stacks instead of crowding the divider
    const sideOk = (e) => numW(e, S0.size) <= S0.sideMax, side = E.filter((e) => e.k !== "total" && sideOk(e));
    const lx = S0.x + Math.max(0, ...side.map((e) => numW(e, S0.size))) + 14;
    const sideFits = side.every((e) => lx + Math.max(T.width("typeBold", 24, e.label, S0.track), T.width("type", 24, e.qual)) <= S0.limit);
    let last = null;
    E.forEach((e, i) => {
      const lead = e.k === "total", beside = !lead && sideOk(e) && sideFits, size = lead ? fitSize(e, S0.big) : fitSize(e, S0.size);
      const top = last == null ? S0.top : last + 46;                                // a rule somewhere in the 46 px under the last line (see HAIR), then air
      const N = snap(top + (beside ? 44 : capOf(size)));
      if (last != null) { const h = HAIR[(i - 1) % HAIR.length]; seps += hair(h, S0.x, S0.hr, last + h.dy, i); }
      if (beside) { nums += numeral(e, S0.x, N, size); typed += label(e, lx, N - 30) + qual(e, lx, N); last = N; }
      else last = stacked(e, S0.x, N, size);
    });
    statsBottom = last == null ? 0 : last + 6;
  } else {
    const cols = [E.filter((e) => e.k === "total" || e.k === "repos"), E.filter((e) => e.k === "cur" || e.k === "best")];
    const rows = Math.max(cols[0].length, cols[1].length);
    let N = snap(S0.top + capOf(S0.big)), last = 0;
    for (let r = 0; r < rows; r++) {
      if (r) { const h = HAIR[((r - 1) * 2) % HAIR.length]; seps += hair(h, S0.x, S0.hr, last + h.dy, "m" + r); N = snap(last + 46 + capOf(S0.size)); }
      cols.forEach((col, ci) => { const e = col[r]; if (e) stacked(e, ci ? S0.x2 : S0.x, N, fitSize(e, e.k === "total" ? S0.big : S0.size)); });
      last = N + 60;
    }
    statsBottom = last + 6;
    if (cols[0].length && cols[1].length) gridRule = scrawlLine(S0.rule, 26, S0.rule + 0.8, statsBottom + 4, { w: 2, rough: 0.4, fill: INK.black, seed: "gr", opacity: 0.7 });
  }

  // ── the chart: sixty inked bars, today in red, a coffee stain under the busiest day with a ballpoint note aimed at its bar
  const S = m.series, C = P.chart;
  let bars = "", spillSvg = "", noteSvg = "", axis = "", chartBottom = 0, legendRow = false;
  if (S?.length) {
    const n = S.length, aly = C.base + 30, ns = P.noteSize, lp = ns * 0.92, hN = ns * 0.8 + lp + ns * 0.37, bandTop = P.titleY + 12;   // lp: line pitch; hN: first cap top to last descender
    // Where the stain and the note go for bars of a given height. The stain sits round the busiest bar's tip and runs toward the lower days
    // (the clear paper); the note goes on the other side and its arrow points at the bar, never into the stain. It needs a clear band above
    // the bars beside it. The stain is printed under the ink, so it never hides a bar whatever it covers.
    const place = (hMax) => {
      const b = chartBars({ series: S, x0: C.x0, x1: C.x1, base: C.base, hMax, seed, wk: C.wk });
      if (m.peak < 0) return { b, hMax };
      const g = b.geo[m.peak], r = C.r, pk = S[m.peak];
      const near = b.geo.filter((q, i) => i !== m.peak && Math.abs(q.cx - g.cx) <= r * 1.3).map((q) => q.top).sort((p, z) => p - z);
      const med = near.length ? near[near.length >> 1] : C.base, nb = clamp((C.base - med) / Math.max(1, C.base - g.top), 0, 1), wide = clamp((0.7 - nb) / 0.3, 0, 1);
      const mean = (sg) => { const a = b.geo.filter((q, i) => i !== m.peak && (q.cx - g.cx) * sg > 0 && Math.abs(q.cx - g.cx) <= r * 2.3).map((q) => C.base - q.top); return a.length ? a.reduce((p, z) => p + z, 0) / a.length : 0; };
      const hl = mean(-1), hr = mean(1), roomR = C.x1 - g.cx, roomL = g.cx - C.x0;
      let side = Math.abs(hl - hr) > 5 ? (hr < hl ? 1 : -1) : roomR >= roomL ? 1 : -1;
      if (side > 0 && roomR < r * 0.8) side = -1; else if (side < 0 && roomL < r * 0.8) side = 1;
      const rx = r * (1.12 + C.widen * wide), ry = r * 0.84, lo = C.x0 + rx * 0.85, hi = Math.min(C.x1 + 4, PW - 14) - rx * 0.85;   // the stain stays off the divider and inside the sheet
      const cx = lo < hi ? clamp(g.cx + side * rx * (0.55 + 0.4 * wide), lo, hi) : (lo + hi) / 2, cy = clamp(g.top + ry * 0.55, bandTop + ry, C.base - ry * 1.05);
      const dir = side > 0 ? -24 : 204;                                                         // thrown up and out, over the clear paper
      const forms = [[`busiest day: ${dayLabel(pk.date)}`, `${nf(pk.n)} contribution${pk.n === 1 ? "" : "s"}`], ["busiest day:", `${dayLabel(pk.date)}, ${nf(pk.n)}`]];
      let spot = null, any = null;
      for (const lines of forms) {
        const nw = Math.max(...lines.map((t) => T.width("hand", ns, t)));
        for (const s of side > 0 ? ["L", "R", "T"] : ["R", "L", "T"]) {
          const reach = P.noteGap + 14;                                                             // the arrow is never shorter than a shaft and a head
          const x0 = s === "L" ? Math.min(g.cx - reach, cx - rx - P.noteGap + 10) - nw : s === "R" ? Math.max(g.cx + reach, cx + rx + P.noteGap - 10) : g.cx - nw / 2, x1 = x0 + nw;
          if (x0 < C.x0 - 4 || x1 > Math.min(C.x1 + 12, PW - 16)) continue;
          let floor = Math.min(C.base, ...b.geo.filter((q) => q.cx > x0 - 8 && q.cx < x1 + 8).map((q) => q.top)) - 6;
          if (s === "T") floor = Math.min(floor, g.top - 16);
          const slack = floor - bandTop - hN, cand = { s, nw, x0, x1, lines, slack, y: bandTop + Math.max(slack, 0) * 0.6 };
          if (slack >= 0) { spot = cand; break; }
          if (!any || slack > any.slack) any = cand;                                            // nothing clear: the least crowded place still gets the note
        }
        if (spot) break;
      }
      return { b, hMax, g, cx, cy, rx, ry, side, dir, spot: spot ?? any };
    };
    // full height first; when tall days leave no clear band for the note anywhere (a plateau as tall as the peak), print the bars a little lower
    let P1 = null;
    for (const k of [1, 0.92, 0.84, 0.76, 0.68, 0.6]) {
      const cand = place(C.hMax * k);
      if (!P1 || (cand.spot?.slack ?? 0) > (P1.spot?.slack ?? 0)) P1 = cand;
      if (m.peak < 0 || cand.spot?.slack >= 0) { P1 = cand; break; }
    }
    const { b, g, cx, cy, rx, ry, side, dir, spot } = P1, tx = b.geo[n - 1].cx;
    bars = b.svg;
    const sigShown = SIGNATURE_LEGEND && m.sig >= 10 && S.filter((d) => d.n === 30).length >= 3;
    let legend = "";
    if (sigShown) {
      const w0 = T.width("type", P.lab, SIG_TEXT, 70), left = n >= 60 ? b.geo[0].cx - b.pitch * 0.4 + T.width("type", P.lab, dayLabel(S[0].date, true), 70) + 20 : C.x0, right = C.x1 + 4 - T.width("typeBold", P.lab, "TODAY", 70) - 20;
      if (right - left >= w0) legend = lab(SIG_TEXT, right, aly, { anchor: "end" });                  // between the two axis labels, under the plateaus
      else { legend = lab(SIG_TEXT, C.x0, aly + PITCH); legendRow = true; }                             // too narrow: a row of its own under the axis
    }
    axis = `${n >= 60 ? lab(dayLabel(S[0].date, true), b.geo[0].cx - b.pitch * 0.4, aly) : ""}${lab("TODAY", C.x1 + 4, aly, { anchor: "end", fill: INK.red, bold: true })}${legend}${T.text("type", 24, `LAST ${n} DAYS`, C.x0, P.titleY, { fill: MUTE2 })}<path d="M${f1(tx - 5)} ${C.base + 13}h10l-5-9z" fill="${INK.red}"/>`;
    chartBottom = aly + 8 + (legendRow ? PITCH : 0);
    if (m.peak >= 0) {
      // flung droplets stay on the chart and off today's marker, the TODAY label and the handwriting (and, on the narrow sheet, off the bars)
      const box = { x0: C.x0 - 6, x1: Math.min(C.x1 + 18, PW - 14), y0: P.titleY + 14, y1: C.base + 10 };
      const keep = [[tx - 14, C.base - 16, tx + 14, C.base + 20], [C.x1 - 50, aly - 14, C.x1 + 8, aly + 6]];
      if (P.keepBars) keep.push([C.x0 - 6, C.base - P1.hMax - 4, C.x1 + 8, C.base + 4]);
      if (spot) keep.push([spot.x0 - 8, spot.y - 8, spot.x1 + 8, spot.y + hN + 8]);
      const tilt = rad(((dir + 270) % 180) - 90) * 0.35;                                       // the stain leans a little the way it was thrown (the direction folded into -90..90)
      spillSvg = coffee({ cx, cy, rx, ry, seed, dir, base: C.base, side, box, keep, rot: tilt });
      if (spot) {
        const { s, nw, x0, lines, y } = spot, ny = y + ns * 0.8, rot = s === "L" ? -4 : 3.5;
        const sx = s === "L" ? x0 + nw + 8 : s === "R" ? x0 - 8 : g.cx, sy = s === "T" ? y + hN + 2 : ny + ns * 1.05;
        const ex = g.cx + (s === "L" ? -7 : s === "R" ? 7 : 0), ey = g.top + (s === "T" ? -6 : 7);      // the arrow lands on the bar itself, beside its tip
        noteSvg = `<g transform="rotate(${rot} ${f1(x0 + nw / 2)} ${f1(y + ns)})" opacity=".94">${T.text("hand", ns, lines[0], x0, ny, { fill: INK.blue, jx: 0.3, jy: 0.8, rot: 2.5 })}${T.text("hand", ns, lines[1], x0, ny + lp, { fill: INK.blue, jx: 0.3, jy: 0.8, rot: 2.5 })}</g>${scrawlArrow(sx, sy, ex, ey, { w: 2.5, fill: INK.blue, seed: "note-arrow", curve: s === "L" ? -0.24 : s === "R" ? 0.24 : 0.2, opacity: 0.94 })}`;
      }
    }
  }

  // ── languages on a taped slip
  const L = m.langs ?? [], Q = P.slip;
  let slip = "", slipDefs = "", slipBottom = 0;
  if (L.length) {
    const rows = L.map((l) => { let name = l.name; if (name.length > Q.nameMax) name = name.split(/[\s-]/)[0].slice(0, Q.nameMax); return { name, pct: `${l.pct.toFixed(1)}%`, v: l.pct }; });
    const nameW = Math.max(...rows.map((r) => T.width("type", 24, r.name))), pctW = Math.max(...rows.map((r) => T.width("type", 24, r.pct)));
    const padX = 18, barX = padX + nameW + 14, barW = Q.w - padX - pctW - 14 - barX, top = Q.rowTop, h = top + (rows.length - 1) * Q.pitch + Q.bottom;
    const maxV = Math.max(...rows.map((r) => r.v)), rnd = makeRnd("slip:" + seed);
    slipDefs += [1.8, 1.58, 1.36, 1.16, 1].slice(0, rows.length).map((r, i) => halftoneDefs("tlh" + i, { pitch: 4.4, r, angle: 45 })).join("");
    let rowSvg = "";
    rows.forEach((r, i) => {
      const y = top + i * Q.pitch, len = Math.max(6, (r.v / maxV) * barW), j = () => jitter(rnd, 0.7), by = y - 17, bh = 20 + jitter(rnd, 1);
      const box = [[barX + j(), by + j()], [barX + len + j(), by + j()], [barX + len + j(), by + bh + j()], [barX + j(), by + bh + j()]];
      rowSvg += T.text("type", 24, r.name, padX, y, { fill: INK.black }) + `<path d="${ringsD([box])}" fill="url(#tlh${i}-ht)" stroke="${INK.black}" stroke-width="1.2" stroke-linejoin="round"/>` + T.text("type", 24, r.pct, Q.w - padX, y, { fill: INK.black, anchor: "end" });
    });
    const o = sheetOutline({ x: 0, y: 0, w: Q.w, h, tear: { left: true }, amp: 3, seed: "slip" + seed.slice(0, 4) });
    const lx = Q.w * Q.labelAt, lbl = T.text("hand", 26, "languages", lx, 13, { fill: INK.black, anchor: "middle", jx: 0.2, jy: 0.5, rot: 2 });
    const qy = S?.length ? Q.y + (legendRow ? PITCH : 0) : P.titleY - 14;                                              // no chart: the slip moves up into its place
    slip = `<g transform="translate(${Q.x} ${qy}) rotate(${Q.rot} ${f1(Q.w / 2)} ${f1(h / 2)})" filter="url(#tl-sh)"><path d="${poly(o.outer)}" fill="#fbf7ee"/><path d="${poly(o.inner)}" fill="#f1e9da"/><path d="${poly(o.inner)}" fill="url(#tl-vg)"/><path d="${poly(o.inner)}" fill="url(#tl-grain)"/>${rowSvg}${tape({ ...Q.tape, seed: "t-slip-l" })}${tape({ x: lx, y: 4, w: 148, h: 30, rot: -2.5, seed: "t-lang" })}${lbl}</g>`;
    slipBottom = qy + h + 8;
  }

  // ── the page on the desk. The sheet is Hp tall in its own coordinates; the canvas adds the desk round it. Everything printed on the
  // sheet is clipped to its torn outline, so the red margin rules and the ruled lines stop exactly at the tear.
  const Hp = Math.round(Math.max(statsBottom + 36, chartBottom + 20, slipBottom + 24)), CH = Math.round(P.PY + Hp + P.PB);
  const desk = paperBg({ id: "tld", w: P.W, h: CH, fill: "#161311", hi: "#2b2622", lo: "#080706", mottle: 0.9, vignette: 0.95, seed: "desk-ledger" });
  const deskDefs = desk.defs.replace(/<pattern id="tld-grain"[\s\S]*?<\/pattern>/, ""), deskBody = desk.body.replaceAll("tld-grain", "tl-grain");   // the desk uses the page's grain tile: one raster in the file, not two
  const paper = paperBg({ id: "tl", w: PW, h: Hp, seed: "ledger", mottle: 0.5, vignette: 0.5, clip: "tl-pc" });
  const o = sheetOutline({ x: 0, y: 0, w: PW, h: Hp, tear: { bottom: true }, amp: 3.4, seed: "ledger-foot" });
  const frame = `translate(${P.PX} ${P.PY}) rotate(${P.rot} ${f1(PW / 2)} ${f1(Hp / 2)})`;
  const rules = []; for (let y = RULE0; y < Hp - 14; y += PITCH) rules.push(`M0 ${y}H${PW}`);
  const margin = `<path d="M${P.margin[0]} 0V${Hp}M${P.margin[1]} 0V${Hp}" stroke="${INK.red}" stroke-width="1.3" opacity=".55"/>`;
  const vr = (P.vrule ? scrawlLine(P.vrule, 22, P.vrule + 1, Hp - 22, { w: 2, rough: 0.4, fill: INK.black, seed: "vr", opacity: 0.7 }) : "") + gridRule;
  const sync = m.today ? (P.syncStack ? lab("SYNCED", P.sync.x, P.sync.y - PITCH, { anchor: "end" }) + lab(fullDate(m.today), P.sync.x, P.sync.y, { anchor: "end" }) : lab(`SYNCED ${fullDate(m.today)}`, P.sync.x, P.sync.y, { anchor: "end" })) : "";

  const defs = deskDefs + paper.defs + `<clipPath id="tl-pc"><path d="${poly(o.inner)}"/></clipPath>` + slipDefs + INK_FILTER + STAIN_FILTER + shadowDefs("tl-ps", { dx: 1, dy: 4, blur: 3, alpha: 0.5 }) + shadowDefs("tl-sh", { dy: 4, blur: 3.2, alpha: 0.46 }) + T.defs();
  const body = `${deskBody}
<g transform="${frame}" filter="url(#tl-ps)"><path d="${poly(o.outer)}" fill="${INK.paperHi}"/></g>
<g transform="${frame}">${paper.body}
<g clip-path="url(#tl-pc)"><path d="${rules.join("")}" stroke="${RULE}" stroke-opacity=".36" stroke-width="1" fill="none"/>${margin}${vr}${seps}
${spillSvg}
<g filter="url(#tl-ink)">${nums}${bars}</g>
${typed}
${axis}${sync}
${noteSvg}</g>
${slip}</g>`;
  const desc = [m.total != null && `${nf(m.total)} contributions in the last 12 months`, m.current != null && `current streak ${m.current} days`, m.best != null && `best streak ${m.best} days`, m.repoCount != null && `${m.repoCount} ${m.repoQual === "original" ? "original (non-fork) public" : "public"} repositories`,
    m.peak >= 0 && `busiest of the last ${S.length} days: ${dayLabel(S[m.peak].date)} with ${S[m.peak].n}`, L.length && `top languages by bytes: ${L.map((l) => `${l.name} ${l.pct.toFixed(1)}%`).join(", ")}`].filter(Boolean).join("; ");
  return svgDoc({ w: P.W, h: CH, title: "Telemetry ledger from live GitHub data", desc, defs, body });
}

// ── layouts ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// W x CH is the canvas (the desk); PX / PY / PW place the page on it (24 px of desk each side, 22 above, PB below the page's own foot),
// rot is its tilt in degrees. Every other x and y below is in the PAGE's own coordinates.
const DESK = {
  W: 860, PX: 24, PY: 22, PW: 812, PB: 30, rot: 0.7, mode: "column", margin: [26, 31], vrule: 304, lab: 20, titleY: 40, noteSize: 30, noteGap: 40,
  stats: { x: 48, top: 34, big: 76, size: 50, track: 30, limit: 288, hr: 284, maxNumW: 220, sideMax: 48 },
  chart: { x0: 324, x1: 772, base: 220, hMax: 120, r: 42, wk: 0.56, widen: 0.34 },
  slip: { x: 380, y: 272, w: 392, rot: 1.2, rowTop: 44, pitch: 28, bottom: 14, nameMax: 13, labelAt: 0.42, tape: { x: 8, y: 8, w: 58, h: 24, rot: -38 } },
  sync: { x: 772, y: 40 },
};
const MOB = {
  W: 430, PX: 10, PY: 14, PW: 410, PB: 26, rot: 0.5, mode: "grid", margin: [5, 9], lab: 20, syncStack: true, titleY: 400, noteSize: 28, noteGap: 30, keepBars: true,
  stats: { x: 16, x2: 239, rule: 229, top: 34, big: 76, size: 50, track: 0, hr: 398, maxNumW: 200 },
  chart: { x0: 18, x1: 390, base: 580, hMax: 100, r: 34, wk: 0.58, widen: 0.34 },
  slip: { x: 18, y: 644, w: 374, rot: -1.2, rowTop: 44, pitch: 28, bottom: 14, nameMax: 11, labelAt: 0.4, tape: { x: 18, y: 12, w: 46, h: 22, rot: -40 } },
  sync: { x: 390, y: 400 },
};


try {
  const m = derive(await load());
  if (!m.days.length && m.repoCount == null) throw new Error("GitHub answered without a calendar or repositories: nothing to draw");
  writeSvg(OUT, compose(m, DESK));
  writeSvg(OUT_M, compose(m, MOB));
  console.log({ today: m.today, total: m.total, current: m.current, best: m.best, repos: m.repoCount, peak: m.peak >= 0 ? `${m.series[m.peak].date} (${m.series[m.peak].n})` : "none", langs: (m.langs ?? []).map((l) => `${l.name} ${l.pct.toFixed(1)}`).join(", ") });
} catch (e) {
  console.error("build-telemetry failed: " + scrub(e));
  process.exit(1);                                                                    // keep the last good files: the publish step is skipped
}
setTimeout(() => process.exit(), 150).unref();                                        // a timed-out request may still hold a socket open: do not wait for it
