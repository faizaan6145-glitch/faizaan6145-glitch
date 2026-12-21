// Builds dist/telemetry.svg from real GitHub API data (public only). No dependencies.
// Runs inside the daily GitHub Action; locally: GITHUB_TOKEN=$(gh auth token) node scripts/build-telemetry.mjs
import { writeFileSync, mkdirSync } from "node:fs";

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

const K = { paper: "#ebe8de", ink: "#0c0c0c", red: "#e4191d", dim: "#6f6b60", soft: "#cfcabc", white: "#fbfaf6" };
const DISPLAY = "'Arial Black','Helvetica Neue',Impact,Arial,sans-serif";
const MONO = "'Courier New',Consolas,Menlo,monospace";
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const nf = (n) => n.toLocaleString("en-US");
const mono = (x, y, t, { size = 10, fill = K.ink, weight = 700, anchor = "start", ls = 1 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${MONO}" font-size="${size}" font-weight="${weight}" letter-spacing="${ls}" fill="${fill}">${esc(t)}</text>`;
const disp = (x, y, t, { size = 18, fill = K.ink, anchor = "start", ls = 0 } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${DISPLAY}" font-weight="900" font-size="${size}" letter-spacing="${ls}" fill="${fill}">${esc(t)}</text>`;

const W = 860, H = 330, top = 42, LW = 560;
const stamp = `${today.replaceAll("-", ".")}`;
const stats = [["01 / LAST 12 MO", nf(cal.totalContributions), "CONTRIBUTIONS", K.ink], ["02 / CURRENT", nf(current), "DAY STREAK", K.red], ["03 / BEST", nf(best), "LONGEST STREAK", K.ink], ["04 / PUBLIC", nf(repos.length), "REPOSITORIES", K.ink]];
const cw = LW / 4;
const statSvg = stats.map(([a, v, c, col], k) => `${k ? `<rect x="${k * cw}" y="${top}" width="1.5" height="108" fill="${K.ink}"/>` : ""}${mono(k * cw + 16, top + 26, a, { size: 8.5, fill: K.red, ls: 1.3 })}${disp(k * cw + 16, top + 76, v, { size: v.length > 4 ? 30 : 38, fill: col })}${mono(k * cw + 16, top + 98, c, { size: 8.5, ls: 1.2 })}`).join("");

const aTop = top + 108, base = H - 24, bh = base - (aTop + 44), bw = (LW - 40) / 60;
const bars = last60.map((d, k) => {
  const h = Math.max(d.contributionCount ? 3 : 1.5, (d.contributionCount / peak) * bh);
  const last = k === last60.length - 1;
  return `<rect x="${(20 + k * bw).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${(bw - 2.4).toFixed(1)}" height="${h.toFixed(1)}" fill="${last ? K.red : d.contributionCount ? K.ink : K.soft}"/>`;
}).join("");

const langSvg = langs.map((l, k) => {
  const y = top + 58 + k * 40;
  return `${mono(LW + 24, y, l.name.toUpperCase(), { size: 10, ls: 1 })}${mono(W - 20, y, `${l.pct.toFixed(1)}%`, { size: 10, anchor: "end", ls: 1 })}
<rect x="${LW + 24}" y="${y + 8}" width="${W - LW - 44}" height="7" fill="${K.soft}"/><rect x="${LW + 24}" y="${y + 8}" width="${Math.max(3, ((W - LW - 44) * l.pct) / 100).toFixed(1)}" height="7" fill="${k ? K.ink : K.red}"/>`;
}).join("");

const body = `<defs><filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .08  0 0 0 0 .05  0 0 0 .22 0"/></filter></defs>
<rect width="${W}" height="${H}" fill="${K.paper}"/><rect width="${W}" height="${H}" filter="url(#grain)" opacity=".55"/>
<rect x="0" y="0" width="64" height="40" fill="${K.red}"/>${disp(32, 27, "03", { size: 17, fill: K.white, anchor: "middle" })}${disp(80, 27, "TELEMETRY", { size: 17, ls: 1 })}
${mono(W - 16, 25, `LIVE /// SYNCED ${stamp} UTC`, { size: 8.5, fill: K.dim, anchor: "end", ls: 1.2 })}<rect x="0" y="40" width="${W}" height="2" fill="${K.ink}"/>
<rect x="${LW}" y="42" width="2" height="${H - 44}" fill="${K.ink}"/>
${statSvg}<rect x="0" y="${aTop}" width="${LW}" height="2" fill="${K.ink}"/>
${mono(20, aTop + 26, "05 / ACTIVITY", { size: 8.5, fill: K.red, ls: 1.3 })}${mono(LW - 20, aTop + 26, `LAST 60 DAYS /// PEAK ${peak}`, { size: 8.5, fill: K.dim, anchor: "end", ls: 1.2 })}
${bars}<rect x="14" y="${base}" width="${LW - 28}" height="1.5" fill="${K.ink}"/>
${mono(LW + 24, top + 26, "06 / LANGUAGE SPLIT", { size: 8.5, fill: K.red, ls: 1.3 })}
${langSvg}
<rect x="${LW}" y="${H - 44}" width="${W - LW}" height="2" fill="${K.ink}"/>${mono(LW + 24, H - 18, `${stars} STAR${stars === 1 ? "" : "S"} /// ${u.followers.totalCount} FOLLOWERS`, { size: 9, fill: K.dim, ls: 1.4 })}
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="none" stroke="${K.ink}" stroke-width="2"/>`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/telemetry.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Telemetry: ${cal.totalContributions} contributions in 12 months, ${current}-day streak, ${best}-day longest streak, ${repos.length} public repositories"><title>Telemetry</title>\n${body}\n</svg>\n`);
console.log("dist/telemetry.svg", { total: cal.totalContributions, current, best, repos: repos.length, stars, followers: u.followers.totalCount, langs: langs.map((l) => `${l.name} ${l.pct.toFixed(1)}`).join(", ") });
