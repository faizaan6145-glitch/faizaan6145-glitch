// Builds dist/stats.svg from real GitHub API data (public repos only). No dependencies.
// Runs inside the daily GitHub Action; locally: GITHUB_TOKEN=$(gh auth token) node scripts/build-stats.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const login = process.env.GH_LOGIN || process.env.GITHUB_REPOSITORY_OWNER || "faizaan6145-glitch";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required");

const query = `query($login:String!){ user(login:$login){
  followers{totalCount}
  repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100){ totalCount nodes{ stargazerCount languages(first:10, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name } } } } }
  contributionsCollection{ contributionCalendar{ totalContributions } }
} }`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-stats" },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error("GraphQL failed: " + JSON.stringify(json.errors ?? res.status));
const u = json.data.user;

const repos = u.repositories.nodes;
const stars = repos.reduce((s, r) => s + r.stargazerCount, 0);
const bytes = {};
for (const r of repos) for (const e of r.languages.edges) bytes[e.node.name] = (bytes[e.node.name] || 0) + e.size;
const total = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const langs = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, b]) => ({ name, pct: (b / total) * 100 }));

const C = { bg: "#080B10", panel: "#0b1019", cyan: "#22d3ee", blue: "#3b82f6", purple: "#8b5cf6", orange: "#ff7a1a", pink: "#e879f9", text: "#e6edf7", muted: "#8b95a7" };
const SANS = "'Segoe UI','SF Pro Display','Helvetica Neue',Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const palette = [C.cyan, C.blue, C.purple, C.orange, C.pink];
const nf = (n) => n.toLocaleString("en-US");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const W = 760, H = 262, pad = 32, barW = W - pad * 2;
const stats = [
  [u.repositories.totalCount, "PUBLIC REPOS"],
  [stars, "STARS EARNED"],
  [u.followers.totalCount, "FOLLOWERS"],
  [u.contributionsCollection.contributionCalendar.totalContributions, "CONTRIBUTIONS · 1 YR"],
];
const colW = barW / 4;
let bar = "", legend = "", x = pad;
const sumPct = langs.reduce((s, l) => s + l.pct, 0);
langs.forEach((l, i) => {
  const w = (l.pct / sumPct) * barW;
  bar += `<rect x="${x.toFixed(1)}" y="168" width="${Math.max(w - 2, 2).toFixed(1)}" height="10" rx="3" fill="${palette[i]}"/>`;
  x += w;
  const lx = pad + i * (barW / langs.length);
  legend += `<circle cx="${(lx + 5).toFixed(1)}" cy="205" r="5" fill="${palette[i]}"/><text x="${(lx + 16).toFixed(1)}" y="209.5" font-family="${SANS}" font-size="14" fill="${C.text}">${esc(l.name)} <tspan fill="${C.muted}">${l.pct.toFixed(1)}%</tspan></text>`;
});

const body = `
<defs><linearGradient id="b" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="0" spreadMethod="reflect"><stop offset="0" stop-color="${C.cyan}"/><stop offset=".4" stop-color="${C.blue}"/><stop offset=".7" stop-color="${C.purple}"/><stop offset="1" stop-color="${C.orange}"/><animate attributeName="x1" values="0;${W}" dur="9s" repeatCount="indefinite"/><animate attributeName="x2" values="${W};${W * 2}" dur="9s" repeatCount="indefinite"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="${C.bg}"/>
<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="${C.panel}"/>
<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="none" stroke="url(#b)" stroke-width="1.4"/>
<text x="${pad}" y="42" font-family="${MONO}" font-size="12" letter-spacing="4" fill="${C.cyan}">GITHUB OVERVIEW</text>
${stats.map(([v, l], i) => `<text x="${(pad + i * colW).toFixed(1)}" y="96" font-family="${SANS}" font-weight="700" font-size="40" fill="#fff">${nf(v)}</text><text x="${(pad + i * colW).toFixed(1)}" y="120" font-family="${MONO}" font-size="10.5" letter-spacing="2" fill="${C.muted}">${l}</text>`).join("")}
<text x="${pad}" y="156" font-family="${MONO}" font-size="12" letter-spacing="4" fill="${C.cyan}">MOST USED LANGUAGES</text>
${bar}${legend}
<text x="${pad}" y="244" font-family="${MONO}" font-size="10.5" letter-spacing="1.5" fill="${C.muted}" opacity=".8">PUBLIC DATA · UPDATED ${new Date().toISOString().slice(0, 10)} UTC</text>`;

mkdirSync("dist", { recursive: true });
writeFileSync("dist/stats.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="GitHub overview: ${u.repositories.totalCount} public repos, ${stars} stars, ${u.followers.totalCount} followers"><title>GitHub overview</title>${body}</svg>\n`);
console.log("dist/stats.svg", { repos: u.repositories.totalCount, stars, followers: u.followers.totalCount, contributions: stats[3][0], langs: langs.map((l) => l.name + " " + l.pct.toFixed(1)).join(", ") });
