// Shared GitHub GraphQL access for the build scripts. Public data only, no dependencies.
//   CI:     GITHUB_TOKEN is provided by the workflow.
//   Local:  GITHUB_TOKEN=$(gh auth token) node scripts/build-spill.mjs
//   Offline (design work): node scripts/build-spill.mjs --cal path/to/calendar.json   (a file written by saveCalendar)
import { readFileSync, writeFileSync } from "node:fs";

export const LOGIN = process.env.GH_LOGIN || process.env.GITHUB_REPOSITORY_OWNER || "faizaan6145-glitch";

// One request with a 25 s timeout and up to 3 tries (a transient 5xx or network blip must not fail the whole CI job).
// Errors never contain the token. Answers with GraphQL errors are not retried.
export async function gql(query, variables = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is required (or pass --cal <file> to use a saved calendar)");
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-graphics" },
        body: JSON.stringify({ query, variables }),
        signal: AbortSignal.timeout(25000),
      });
      if (res.status >= 500) throw new Error("GitHub answered HTTP " + res.status);
      const json = await res.json();
      if (!res.ok || json.errors) { const e = new Error("GraphQL failed: " + JSON.stringify(json.errors ?? res.status)); e.final = true; throw e; }
      return json.data;
    } catch (e) {
      last = e;
      if (e.final || attempt === 3) break;
      console.error(`GitHub request ${attempt}/3 failed: ${String(e.message).slice(0, 120)}`);
      await new Promise((r) => setTimeout(r, attempt * 2500));
    }
  }
  throw last;
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

// -> { total, weeks: [ [ { date, row, count, level } ... ] ... ] } with row 0 = Sunday. Weeks are oldest first.
export async function fetchCalendar(login = LOGIN) {
  const d = await gql(`query($login:String!){ user(login:$login){ contributionsCollection{ contributionCalendar{ totalContributions weeks{ contributionDays{ date weekday contributionCount contributionLevel } } } } } }`, { login });
  if (!d?.user) throw new Error(`GitHub has no user "${login}"`);
  const c = d.user.contributionsCollection.contributionCalendar;
  return { total: c.totalContributions, weeks: c.weeks.map((w) => w.contributionDays.map((x) => ({ date: x.date, row: x.weekday, count: x.contributionCount, level: LEVEL[x.contributionLevel] ?? 0 }))) };
}
export const saveCalendar = (file, cal) => writeFileSync(file, JSON.stringify(cal));

// Command-line helper: `--cal file` reads a saved calendar (either our own format or the raw dump), otherwise asks GitHub.
export async function loadCalendar(argv = process.argv) {
  const i = argv.indexOf("--cal");
  if (i < 0) return fetchCalendar();
  const raw = JSON.parse(readFileSync(argv[i + 1], "utf8"));
  if (raw.weeks?.[0]?.contributionDays) { // raw GraphQL dump
    return { total: raw.totalContributions, weeks: raw.weeks.map((w) => w.contributionDays.map((x) => ({ date: x.date, row: x.weekday, count: x.contributionCount, level: LEVEL[x.contributionLevel] ?? 0 }))) };
  }
  return raw;
}
