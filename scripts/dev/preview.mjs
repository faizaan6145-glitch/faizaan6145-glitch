// Dev tool: render README.md the way github.com does (dark or light), as PNG slices, waiting real time so SMIL plays.
// Remote images from the `output` branch are swapped for the local dist/ files so you can preview unpublished builds.
// Relative images load from the repo. `<picture><source media>` is honoured by the browser, so --w 390 shows mobile variants.
//
//   node scripts/dev/preview.mjs <outPrefix> [--w 900] [--scheme dark|light] [--wait 6] [--slice 1100] [--md README.md] [--open 1] [--rects 1]
//
//   --md      another markdown file to render instead of README.md (try a variant without touching the real one)
//   --open 1  render every <details> open
//   --rects 1 print every image box and the gap to the one above it (measure the page rhythm in px)
//
// The column is what github.com draws: 846 px wide on a desktop (--w 900 and up), viewport minus 54 px on a phone
// (--w 390 gives the 336 px column). The block flow follows GitHub's markdown (CommonMark HTML blocks), which matters for
// spacing: a line that starts with a complete tag on its own (<img ...>, <br>, <picture>, <div>, <details>) is raw HTML and
// gets no margin, but anything else (a line that starts with <a ...>...</a>, <sub>, text) becomes a <p> with a 16 px bottom
// margin, and an <img> alone at the top level (outside every <div>) is wrapped in a <p> too. Checked against
// `gh api -X POST markdown -f mode=markdown` with a generic sample.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve, join, dirname } from "node:path";
import { tmpdir } from "node:os";

const argv = process.argv.slice(2); const prefix = argv[0];
const o = { w: 900, scheme: "dark", wait: 6, slice: 1100, md: "README.md", open: 0, rects: 0 };
for (let i = 1; i < argv.length; i += 2) o[argv[i].slice(2)] = isNaN(Number(argv[i + 1])) ? argv[i + 1] : Number(argv[i + 1]);
if (!prefix) { console.error("usage: node scripts/dev/preview.mjs <outPrefix> [--w 900] [--scheme dark|light] [--wait 6] [--md README.md] [--open 1] [--rects 1]"); process.exit(1); }

const chromePath = process.env.CHROME || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
const root = resolve("."); let md = readFileSync(o.md, "utf8").replace(/\r\n/g, "\n");
md = md.replace(/https:\/\/raw\.githubusercontent\.com\/[^/]+\/[^/]+\/output\/([\w.-]+\.svg)/g, (_, n) => pathToFileURL(resolve("dist", n)).href);

// --- markdown -> html, just enough of CommonMark for this README -------------------------------------------------------
const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
const BLOCK6 = new Set("address article aside base basefont blockquote body caption center col colgroup dd details dialog dir div dl dt fieldset figcaption figure footer form frame frameset h1 h2 h3 h4 h5 h6 head header hr html iframe legend li link main menu menuitem nav noframes ol optgroup option p param search section summary table tbody td tfoot th thead title tr track ul".split(" "));
const ATTR = `(?:\\s+[A-Za-z_:][A-Za-z0-9_.:-]*(?:\\s*=\\s*(?:[^\\s"'=<>\`]+|'[^']*'|"[^"]*"))?)`;
const LONE_TAG = new RegExp(`^ {0,3}(?:<([A-Za-z][A-Za-z0-9-]*)${ATTR}*\\s*/?>|</([A-Za-z][A-Za-z0-9-]*)\\s*>)\\s*$`);
// "raw": CommonMark would start an HTML block here, so GitHub emits it untouched (no <p>)
const isRaw = (first) => {
  if (/^ {0,3}<!--/.test(first)) return true;
  const m6 = first.match(/^ {0,3}<\/?([A-Za-z][A-Za-z0-9-]*)(?:\s|\/?>|$)/); if (m6 && BLOCK6.has(m6[1].toLowerCase())) return true;
  const m7 = first.match(LONE_TAG); const name = m7 && (m7[1] || m7[2]).toLowerCase(); return !!m7 && !["script", "style", "pre", "textarea"].includes(name);
};
const chunks = []; { let cur = [], inComment = false;
  for (const line of md.split("\n")) {
    if (!inComment && /^ {0,3}<!--/.test(line) && cur.length === 0) inComment = true;
    if (!inComment && line.trim() === "") { if (cur.length) chunks.push(cur.join("\n")); cur = []; continue; }
    cur.push(line); if (inComment && line.includes("-->")) inComment = false;
  }
  if (cur.length) chunks.push(cur.join("\n")); }
let depth = 0;
const html = chunks.map((b) => {
  const t = b.trim(), first = t.split("\n")[0];
  const raw = isRaw(first);
  const out = raw ? ((/^<img[\s>]/.test(t) && !t.includes("\n") && depth === 0) ? `<p>${t}</p>` : b) : `<p>${inline(t).replace(/\n/g, " ")}</p>`;
  if (raw) depth += (t.match(/<div[\s>]/g) || []).length - (t.match(/<\/div>/g) || []).length;
  return out;
}).join("\n\n").replace(/<img([^>]*?)\sheight="(\d+)"/g, '<img$1 style="height:auto;max-height:$2px"').replace(/<details>/g, o.open ? "<details open>" : "<details>");

// --- the page: github-markdown-css essentials, 846 px column --------------------------------------------------------------
const dark = o.scheme === "dark";
const css = `body{margin:0;background:${dark ? "#0d1117" : "#ffffff"};color:${dark ? "#e6edf3" : "#1f2328"};font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif}.md{box-sizing:content-box;max-width:846px;margin:0 auto;padding:32px 27px;overflow-wrap:break-word}.md>:first-child{margin-top:0}img{max-width:100%;box-sizing:content-box;border-style:none;background-color:${dark ? "#0d1117" : "#ffffff"}}a{color:${dark ? "#4493f1" : "#0969da"};text-decoration:none}table{border-collapse:collapse;display:block;width:max-content;max-width:100%;overflow:auto}td,th{padding:6px 13px;border:1px solid ${dark ? "#30363d" : "#d0d7de"}}sub{font-size:75%}p,details{margin:0 0 16px}summary{display:list-item;cursor:pointer}strong{font-weight:600}img[align=right]{float:right;padding-left:20px}img[align=left]{float:left;padding-right:20px}`;
const work = join(tmpdir(), "preview-" + process.pid); mkdirSync(work, { recursive: true });
const pageFile = join(work, "readme.html"); writeFileSync(pageFile, `<!doctype html><meta charset=utf-8><base href="${pathToFileURL(root + "/").href}"><style>${css}</style><div class=md>${html}</div>`);

const port = 9900 + Math.floor(Math.random() * 90);
const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, "--allow-file-access-from-files", "--user-data-dir=" + join(work, "p"), "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab; for (let i = 0; i < 60 && !tab; i++) { await sleep(250); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result ?? m.error); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
try {
  await send("Emulation.setDeviceMetricsOverride", { width: o.w, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: o.scheme }] });
  await send("Page.navigate", { url: pathToFileURL(pageFile).href }); await sleep(o.wait * 1000);
  const info = (await send("Runtime.evaluate", { expression: `({h:document.documentElement.scrollHeight, col:Math.round(document.querySelector('.md').getBoundingClientRect().width-54), imgs:[...document.images].length, broken:[...document.images].filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.getAttribute('src')), current:[...document.images].map(i=>i.currentSrc.split('/').slice(-2).join('/')), rects:[...document.images].map(i=>{const r=i.getBoundingClientRect();return {src:i.currentSrc.split('/').pop(), t:Math.round((r.top+scrollY)*10)/10, b:Math.round((r.bottom+scrollY)*10)/10, l:Math.round(r.left*10)/10, w:Math.round(r.width*10)/10, h:Math.round(r.height*10)/10}})})`, returnByValue: true })).result.value;
  mkdirSync(dirname(resolve(prefix)), { recursive: true }); let n = 0;
  for (let y = 0; y < info.h; y += o.slice) { const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y, width: o.w, height: Math.min(o.slice, info.h - y), scale: 1 } }); writeFileSync(`${prefix}-${String(++n).padStart(2, "0")}.png`, Buffer.from(r.data, "base64")); }
  console.log(`page ${o.w}x${info.h} (${o.scheme}, column ${info.col}px) images=${info.imgs} broken=${JSON.stringify(info.broken)} slices=${n}`);
  if (o.rects) { let prev = null; for (const r of info.rects) { console.log(`${r.src.padEnd(22)} x ${String(r.l).padStart(6)} w ${String(r.w).padStart(6)} h ${String(r.h).padStart(6)} top ${String(r.t).padStart(7)} bottom ${String(r.b).padStart(7)} gap_above ${prev ? Math.round((r.t - prev.b) * 10) / 10 : "-"}`); prev = r; } }
  if (process.env.SHOW_SRC) console.log(info.current.join("\n"));
} finally { ws.close(); chrome.kill(); await sleep(300); try { rmSync(work, { recursive: true, force: true }); } catch {} }
