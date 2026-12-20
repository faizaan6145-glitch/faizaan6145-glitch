// Builds dist/stats.svg from real GitHub API data (public repos only). No dependencies.
// Runs inside the daily GitHub Action; locally: GITHUB_TOKEN=$(gh auth token) node scripts/build-stats.mjs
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
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-stats" },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error("GraphQL failed: " + JSON.stringify(json.errors ?? res.status));
const u = json.data.user;

// ── numbers ───────────────────────────────────────────────
const repos = u.repositories.nodes;
const stars = repos.reduce((s, r) => s + r.stargazerCount, 0);
const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
let longest = 0, run = 0;
for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
let current = 0, i = days.length - 1;
if (i >= 0 && days[i].contributionCount === 0) i--; // today may not have commits yet
for (; i >= 0 && days[i].contributionCount > 0; i--) current++;
const activeDays = days.filter((d) => d.contributionCount > 0).length;
const total = u.contributionsCollection.contributionCalendar.totalContributions;

const bytes = {};
for (const r of repos) for (const e of r.languages.edges) bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
const sum = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const langs = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, b]) => ({ name, pct: (b / sum) * 100 }));

// ── render (design tokens match scripts/build-assets.mjs) ──
const T = { bg: "#07090D", s1: "#0B0F15", s2: "#111722", t1: "#F4F6FA", t2: "#A0A9B7", t3: "#707C8D", blue: "#538FFF", cyan: "#56E5DC", purple: "#9676FF", line: "#252D39" };
const SANS = "'Segoe UI','SF Pro Display','Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const palette = [T.cyan, T.blue, T.purple, "#BCD2FF", T.t3];
const nf = (n) => n.toLocaleString("en-US");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const W = 800, H = 340, pad = 36, inner = W - pad * 2;
const label = (x, y, t) => `<text x="${x}" y="${y}" font-family="${MONO}" font-size="10.5" letter-spacing="2.5" fill="${T.t3}">${t}</text>`;
const num = (x, y, v, size = 40) => `<text x="${x}" y="${y}" font-family="${SANS}" font-weight="700" font-size="${size}" fill="${T.t1}">${v}</text>`;

const top = [[u.repositories.totalCount, "PUBLIC REPOS"], [stars, "STARS"], [u.followers.totalCount, "FOLLOWERS"], [total, "CONTRIBUTIONS · 1 YR"]];
const streak = [[current, "CURRENT STREAK", "days"], [longest, "LONGEST STREAK", "days"], [activeDays, "ACTIVE DAYS", "of last 365"]];
let bar = "", legend = "", x = pad;
const psum = langs.reduce((s, l) => s + l.pct, 0);
langs.forEach((l, k) => {
  const w = (l.pct / psum) * inner;
  bar += `<rect x="${x.toFixed(1)}" y="262" width="${Math.max(w - 3, 3).toFixed(1)}" height="8" rx="4" fill="${palette[k]}"/>`;
  x += w;
  const lx = pad + k * (inner / langs.length);
  legend += `<circle cx="${(lx + 4).toFixed(1)}" cy="293" r="4" fill="${palette[k]}"/><text x="${(lx + 14).toFixed(1)}" y="297" font-family="${SANS}" font-size="13" fill="${T.t1}">${esc(l.name)} <tspan fill="${T.t3}">${l.pct.toFixed(1)}%</tspan></text>`;
});

const body = `<defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${T.cyan}"/><stop offset=".5" stop-color="${T.blue}"/><stop offset="1" stop-color="${T.purple}"/><animate attributeName="x1" values="0;${W}" dur="12s" repeatCount="indefinite"/><animate attributeName="x2" values="${W};${W * 2}" dur="12s" repeatCount="indefinite"/></linearGradient></defs>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="${T.s1}"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="none" stroke="${T.line}" stroke-width="1.4"/>
<path d="M40 1H${W - 40}" stroke="url(#g)" stroke-width="1.4" opacity=".85"/>
${label(pad, 44, "GITHUB OVERVIEW")}
${top.map(([v, l], k) => num(pad + k * (inner / 4), 92, nf(v)) + label(pad + k * (inner / 4), 114, l)).join("")}
<path d="M${pad} 136H${W - pad}" stroke="${T.line}"/>
${streak.map(([v, l, sub], k) => num(pad + k * (inner / 3), 184, nf(v), 34) + `<text x="${pad + k * (inner / 3) + String(nf(v)).length * 19 + 8}" y="184" font-family="${SANS}" font-size="13" fill="${T.t2}">${sub}</text>` + label(pad + k * (inner / 3), 206, l)).join("")}
<path d="M${pad} 228H${W - pad}" stroke="${T.line}"/>
${label(pad, 252, "MOST USED LANGUAGES")}
${bar}${legend}
<text x="${W - pad}" y="44" text-anchor="end" font-family="${MONO}" font-size="10" letter-spacing="1.5" fill="${T.t3}">PUBLIC DATA · UPDATED ${new Date().toISOString().slice(0, 10)}</text>`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/stats.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="GitHub overview: ${u.repositories.totalCount} public repositories, ${stars} stars, ${u.followers.totalCount} followers, ${total} contributions in the last year, ${current}-day current streak, ${longest}-day longest streak"><title>GitHub overview</title>${body}</svg>\n`);
console.log("dist/stats.svg", { repos: u.repositories.totalCount, stars, followers: u.followers.totalCount, total, current, longest, activeDays, langs: langs.map((l) => `${l.name} ${l.pct.toFixed(1)}`).join(", ") });
