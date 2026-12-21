// Builds dist/telemetry.svg from real GitHub API data (public only). No dependencies.
// Runs inside the daily GitHub Action; locally: GITHUB_TOKEN=$(gh auth token) node scripts/build-telemetry.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { chartSpill, cornerStain } from "./coffee-art.mjs";

const login = process.env.GH_LOGIN || process.env.GITHUB_REPOSITORY_OWNER || "faizaan6145-glitch";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required");

const query = `query($login:String!){ user(login:$login){
  followers{totalCount}
  repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100){ totalCount nodes{ stargazerCount languages(first:10, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name } } } } }
  contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }
} }`;
const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-telemetry" },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error("GraphQL failed: " + JSON.stringify(json.errors ?? res.status));
const u = json.data.user;

const cal = u.contributionsCollection.contributionCalendar;
const days = cal.weeks.flatMap((w) => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
const today = new Date().toISOString().slice(0, 10);
const past = days.filter((d) => d.date <= today);
let best = 0, run = 0;
for (const d of past) { run = d.contributionCount > 0 ? run + 1 : 0; best = Math.max(best, run); }
let current = 0, i = past.length - 1;
if (i >= 0 && past[i].contributionCount === 0) i--; // today may not have commits yet
for (; i >= 0 && past[i].contributionCount > 0; i--) current++;
const last60 = past.slice(-60);
const peak = Math.max(...last60.map((d) => d.contributionCount), 1);
const repos = u.repositories.nodes;
const stars = repos.reduce((s, r) => s + r.stargazerCount, 0);
const bytes = {};
for (const r of repos) for (const e of r.languages.edges) bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
const sum = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const langs = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, b]) => ({ name, pct: (b / sum) * 100 }));

const N = { bg: "#05060c", panel: "#0a0d18", line: "#1a2036", blue: "#2f7bff", blue2: "#5fbaff", red: "#ff2640", red2: "#ff6b7d", white: "#f4f7ff", dim: "#8a93ad", mute: "#566080" };
const DISPLAY = "'Arial Black','Helvetica Neue',Impact,Arial,sans-serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const nf = (n) => n.toLocaleString("en-US");
const mono = (x, y, t, { size = 10, fill = N.dim, weight = 600, anchor = "start", ls = 2 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" letter-spacing="${ls}" fill="${fill}">${esc(t)}</text>`;

const W = 860, H = 402, pad = 28, LW = 560; // H leaves headroom above the bars for the spilled cup
const stamp = today.replaceAll("-", ".");
const stats = [["CONTRIBUTIONS", nf(cal.totalContributions), "LAST 12 MONTHS", N.blue2], ["DAY STREAK", nf(current), "RIGHT NOW", N.red], ["BEST STREAK", nf(best), "LONGEST RUN", N.blue2], ["REPOSITORIES", nf(repos.length), "PUBLIC", N.red]];
const cw = (LW - pad) / 4;
const statSvg = stats.map(([l, v, c, col], k) => {
  const x = pad + k * cw;
  return `${mono(x, 100, l, { size: 9, fill: col, ls: 2.4, weight: 700 })}<text x="${x}" y="146" font-family="${DISPLAY}" font-weight="900" font-size="${v.length > 4 ? 32 : 42}" fill="${N.white}">${v}</text>${mono(x, 168, c, { size: 8.5, fill: N.mute, ls: 2 })}<rect x="${x}" y="176" width="26" height="3" fill="${col}"/>`;
}).join("");

const top = 262, base = H - 40, bh = base - top, bw = (LW - pad - 8) / 60;
const bars = last60.map((d, k) => {
  const h = Math.max(d.contributionCount ? 4 : 2, (d.contributionCount / peak) * bh);
  const x = pad + k * bw, lastBar = k === last60.length - 1;
  return `<rect x="${x.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${(bw - 2.6).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${lastBar ? N.white : d.contributionCount ? "url(#bar)" : N.line}"/>`;
}).join("");

// ── coffee spill: everything below is derived from this data, so the stain changes as the numbers do ──
const barGeo = last60.map((d, k) => ({ x: pad + k * bw, w: bw - 2.6, h: Math.max(d.contributionCount ? 4 : 2, (d.contributionCount / peak) * bh), count: d.contributionCount }));
let pk = -1; last60.forEach((d, k) => { if (d.contributionCount > 0 && (pk < 0 || d.contributionCount >= last60[pk].contributionCount)) pk = k; }); // busiest day (latest wins a tie)
const spill = pk >= 0 ? chartSpill({ bars: barGeo, pk, base, xMin: pad, xMax: LW - 20, seedStr: last60[pk].date + last60[pk].contributionCount }) : "";
const peakDate = pk >= 0 ? new Date(last60[pk].date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" }).toUpperCase() : "";
const corner = cornerStain({ cx: W - 46, cy: H - 40, seedStr: today });

const langSvg = langs.map((l, k) => {
  const y = 108 + k * 46, bwid = W - LW - pad * 2;
  return `${mono(LW + pad, y, l.name.toUpperCase(), { size: 10.5, fill: N.white, ls: 1.5, weight: 700 })}${mono(W - pad, y, `${l.pct.toFixed(1)}%`, { size: 10.5, fill: k % 2 ? N.blue2 : N.red2, anchor: "end", ls: 1 })}
<rect x="${LW + pad}" y="${y + 10}" width="${bwid}" height="8" rx="4" fill="${N.line}"/><rect x="${LW + pad}" y="${y + 10}" width="${Math.max(6, (bwid * l.pct) / 100).toFixed(1)}" height="8" rx="4" fill="url(#${k % 2 ? "lb" : "lr"})"/>`;
}).join("");

const body = `<defs>
<linearGradient id="rb" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${N.red}"/><stop offset=".5" stop-color="${N.blue}"/><stop offset="1" stop-color="${N.blue2}"/><animate attributeName="x1" values="0;${W}" dur="9s" repeatCount="indefinite"/><animate attributeName="x2" values="${W};${W * 2}" dur="9s" repeatCount="indefinite"/></linearGradient>
<linearGradient id="bar" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${N.blue}"/><stop offset="1" stop-color="${N.red}"/></linearGradient>
<linearGradient id="lb" x1="0" x2="1"><stop offset="0" stop-color="${N.blue}"/><stop offset="1" stop-color="${N.blue2}"/></linearGradient>
<linearGradient id="lr" x1="0" x2="1"><stop offset="0" stop-color="${N.red}"/><stop offset="1" stop-color="${N.red2}"/></linearGradient>
<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter><filter id="glow2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8" fill="${N.panel}"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8" fill="none" stroke="url(#rb)" stroke-width="8" opacity=".3" filter="url(#glow)"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8" fill="none" stroke="url(#rb)" stroke-width="2.5"/>
<circle cx="${pad + 5}" cy="43" r="9" fill="${N.red}" opacity=".6" filter="url(#glow2)"/><circle cx="${pad + 5}" cy="43" r="4.5" fill="${N.red}"><animate attributeName="opacity" values="1;.2;1" dur="1.4s" repeatCount="indefinite"/></circle>
${mono(pad + 20, 47, "LIVE TELEMETRY", { size: 11, fill: N.white, ls: 4, weight: 700 })}${mono(W - pad, 47, `SYNCED ${stamp} UTC`, { size: 9, fill: N.mute, anchor: "end", ls: 2 })}
<rect x="${pad}" y="64" width="${W - pad * 2}" height="1.5" fill="${N.line}"/>
<rect x="${LW}" y="80" width="1.5" height="${H - 110}" fill="${N.line}"/>
${statSvg}
<rect x="${pad}" y="198" width="${LW - pad - 20}" height="1.5" fill="${N.line}"/>
${mono(pad, 220, "ACTIVITY  ·  LAST 60 DAYS", { size: 9, fill: N.blue2, ls: 2.4, weight: 700 })}${mono(LW - 20, 220, `PEAK ${peak}${peakDate ? "  ·  " + peakDate : ""}`, { size: 9, fill: N.red2, anchor: "end", ls: 2 })}
${bars}<rect x="${pad}" y="${base + 2}" width="${LW - pad - 20}" height="1.5" fill="${N.line}"/>
${spill}
${mono(LW + pad, 82 + 4, "LANGUAGE SPLIT", { size: 9, fill: N.red2, ls: 2.4, weight: 700 })}
${langSvg}
${mono(LW + pad, H - 22, `${stars} STAR${stars === 1 ? "" : "S"}  ·  ${u.followers.totalCount} FOLLOWERS`, { size: 9.5, fill: N.dim, ls: 2.4 })}
<clipPath id="cardclip"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="8"/></clipPath><g clip-path="url(#cardclip)">${corner}</g>`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/telemetry.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Telemetry: ${cal.totalContributions} contributions in 12 months, ${current}-day streak, ${best}-day longest streak, ${repos.length} public repositories. A cup of coffee is spilled over the busiest day."><title>Telemetry</title>\n${body}\n</svg>\n`);
console.log("dist/telemetry.svg", { peakDay: pk >= 0 ? `${last60[pk].date} (${last60[pk].contributionCount})` : "none", total: cal.totalContributions, current, best, repos: repos.length, stars, followers: u.followers.totalCount, langs: langs.map((l) => `${l.name} ${l.pct.toFixed(1)}`).join(", ") });
