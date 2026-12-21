// Builds dist/activity.svg and dist/numbers.svg from real GitHub API data (public only). No dependencies.
// Runs inside the daily GitHub Action; locally: GITHUB_TOKEN=$(gh auth token) node scripts/build-activity.mjs
import { writeFileSync, mkdirSync } from "node:fs";

const login = process.env.GH_LOGIN || process.env.GITHUB_REPOSITORY_OWNER || "faizaan6145-glitch";
const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required");

const query = `query($login:String!){ user(login:$login){
  followers{totalCount}
  repositories(ownerAffiliations:OWNER, isFork:false, privacy:PUBLIC, first:100){ totalCount nodes{ stargazerCount } }
  contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } } }
} }`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-activity" },
  body: JSON.stringify({ query, variables: { login } }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error("GraphQL failed: " + JSON.stringify(json.errors ?? res.status));
const u = json.data.user;

mkdirSync("dist", { recursive: true });
const cal = u.contributionsCollection.contributionCalendar;
const weeks = cal.weeks.map((w) => ({
  date: w.contributionDays[0].date,
  sum: w.contributionDays.reduce((s, d) => s + d.contributionCount, 0),
}));
const days = cal.weeks.flatMap((w) => w.contributionDays).sort((a, b) => a.date.localeCompare(b.date));
let best = 0, run = 0;
for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; best = Math.max(best, run); }
const stars = u.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0);
const total = cal.totalContributions;
const nf = (n) => n.toLocaleString("en-US");
const today = new Date();
const updated = `${String(today.getUTCDate()).padStart(2, "0")} ${today.toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase()} ${today.getUTCFullYear()}`;

const C = { card: "#0c0e13", line: "#1c2029", red: "#d4232b", redDim: "#a31c23", t1: "#ecebe8", t3: "#6b7280" };
const SERIF = "Georgia,'Times New Roman','Noto Serif',serif";
const MONO = "'JetBrains Mono','Fira Code',Consolas,'Courier New',monospace";
const wrap = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}"><title>${label}</title>\n${body}\n</svg>\n`;

// ── activity: smooth area chart of weekly contributions ──────────
{
  const W = 860, H = 176, px = 24, top = 62, base = 138, ch = base - top;
  const max = Math.max(...weeks.map((w) => w.sum), 1);
  const xs = (i) => px + (i / (weeks.length - 1)) * (W - px * 2);
  const ys = (v) => base - (v / max) * ch;
  const pts = weeks.map((w, i) => [xs(i), ys(w.sum)]);
  // Catmull-Rom → cubic bezier, clamped so the curve never dips below the baseline
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const cy = (v) => Math.min(base, Math.max(top - 6, v)).toFixed(1);
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${cy(p1[1] + (p2[1] - p0[1]) / 6)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${cy(p2[1] - (p3[1] - p1[1]) / 6)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const area = `${d}L${pts.at(-1)[0].toFixed(1)} ${base}L${pts[0][0].toFixed(1)} ${base}Z`;
  let months = "", last = -1;
  weeks.forEach((w, i) => {
    const m = new Date(w.date + "T00:00:00Z").getUTCMonth();
    if (m !== last && i > 0 && i < weeks.length - 2) months += `<text x="${xs(i).toFixed(1)}" y="${base + 20}" text-anchor="middle" font-family="${MONO}" font-size="8.5" letter-spacing="1" fill="${C.t3}">${new Date(w.date + "T00:00:00Z").toLocaleString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase()}</text>`;
    last = m;
  });
  const grid = [0.33, 0.66].map((f) => `<line x1="${px}" x2="${W - px}" y1="${(base - f * ch).toFixed(1)}" y2="${(base - f * ch).toFixed(1)}" stroke="${C.line}" stroke-dasharray="2 5"/>`).join("");
  writeFileSync("dist/activity.svg", wrap(W, H, `Contribution activity: ${total} contributions in the last year`, `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${C.red}" stop-opacity=".55"/><stop offset="1" stop-color="${C.red}" stop-opacity="0"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="${C.card}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="none" stroke="${C.line}"/>
<text x="${px}" y="28" font-family="${MONO}" font-size="9.5" letter-spacing="3" fill="${C.redDim}">CONTRIBUTION ACTIVITY</text>
<text x="${W - px}" y="28" text-anchor="end" font-family="${MONO}" font-size="9.5" letter-spacing="2" fill="${C.t3}">${nf(total)} IN THE LAST YEAR</text>
<text x="${W - px}" y="42" text-anchor="end" font-family="${MONO}" font-size="8" letter-spacing="1.5" fill="#444b57">UPDATED ${updated}</text>
${grid}
<path d="${area}" fill="url(#a)"/>
<path d="${d}" fill="none" stroke="${C.red}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
<rect x="0" y="${base}" width="${W}" height="2" fill="${C.red}"/>
${months}`));
}

// ── numbers ──────────────────────────────────────────────────────
{
  const W = 860, H = 112;
  const items = [[nf(total), "CONTRIBUTIONS"], [nf(best), "BEST STREAK"], [nf(u.repositories.totalCount), "REPOSITORIES"], [nf(stars), "STARS"], [nf(u.followers.totalCount), "FOLLOWERS"]];
  const cw = W / items.length;
  const cols = items.map(([v, l], i) => `${i ? `<line x1="${i * cw}" x2="${i * cw}" y1="22" y2="${H - 30}" stroke="${C.line}"/>` : ""}
<text x="${i * cw + cw / 2}" y="34" text-anchor="middle" font-family="${MONO}" font-size="8.5" letter-spacing="2.5" fill="${C.redDim}">${l}</text>
<text x="${i * cw + cw / 2}" y="78" text-anchor="middle" font-family="${SERIF}" font-size="38" fill="${C.t1}">${v}</text>`).join("");
  writeFileSync("dist/numbers.svg", wrap(W, H, `Numbers: ${total} contributions, ${best}-day best streak, ${u.repositories.totalCount} repositories, ${stars} stars, ${u.followers.totalCount} followers`, `<rect width="${W}" height="${H}" fill="${C.card}"/>
<rect x=".5" y=".5" width="${W - 1}" height="${H - 1}" fill="none" stroke="${C.line}"/>
${cols}
<text x="16" y="${H - 10}" font-family="${MONO}" font-size="7.5" letter-spacing="1.5" fill="#444b57">UPDATED ${updated}</text>
<rect x="0" y="${H - 2}" width="${W}" height="2" fill="${C.red}"/>`));
}

mkdirSync("dist", { recursive: true });
console.log("dist/activity.svg + dist/numbers.svg", { total, best, repos: u.repositories.totalCount, stars, followers: u.followers.totalCount });
