// Dev tool: screenshot the REAL rendered profile README on github.com (public page, no login), as PNG slices.
// This is the ground truth the local preview (preview.mjs) only approximates: GitHub's own sanitiser, CSS and image proxy.
//
//   node scripts/dev/live.mjs <outPrefix> [--user faizaan6145-glitch] [--w 1280] [--scheme dark|light] [--wait 10] [--slice 1100]
//
//   --w 1280    browser width in CSS px (use 390 for a phone: GitHub then serves its mobile layout and `<source media>` kicks in)
//   --wait 10   seconds to let images (and SMIL) settle before the shot; images come through camo and may take a moment
//
// Prints the README box size, how many images loaded or failed, and which <picture> source each one picked.
// Chrome: set CHROME=/path/to/chrome if it is not in a standard location.
import { spawn } from "node:child_process";
import { writeFileSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { tmpdir } from "node:os";

const argv = process.argv.slice(2), prefix = argv[0];
const o = { user: "faizaan6145-glitch", w: 1280, scheme: "dark", wait: 10, slice: 1100 };
for (let i = 1; i < argv.length; i += 2) o[argv[i].slice(2)] = isNaN(Number(argv[i + 1])) ? argv[i + 1] : Number(argv[i + 1]);
if (!prefix) { console.error("usage: node scripts/dev/live.mjs <outPrefix> [--user name] [--w 1280] [--scheme dark|light] [--wait 10]"); process.exit(1); }

const chromePath = process.env.CHROME || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find(existsSync);
if (!chromePath) { console.error("Chrome not found; set CHROME=/path/to/chrome"); process.exit(1); }
const port = 9700 + Math.floor(Math.random() * 90), work = join(tmpdir(), "live-" + port); mkdirSync(work, { recursive: true });
const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, "--user-data-dir=" + join(work, "p"), "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab; for (let i = 0; i < 60 && !tab; i++) { await sleep(250); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
if (!tab) { chrome.kill(); console.error("could not reach Chrome DevTools"); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result ?? m.error); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result?.value;
try {
  const mobile = o.w < 600;
  await send("Emulation.setDeviceMetricsOverride", { width: o.w, height: 900, deviceScaleFactor: mobile ? 2 : 1, mobile });
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: o.scheme }] });
  await send("Page.navigate", { url: `https://github.com/${o.user}` });
  await sleep(4000);
  // scroll through the page so lazy images load, then back to the top
  const total = await ev("document.documentElement.scrollHeight");
  for (let y = 0; y < total; y += 600) { await ev(`window.scrollTo(0, ${y})`); await sleep(120); }
  await ev("window.scrollTo(0, 0)"); await sleep(o.wait * 1000);
  const box = await ev(`(() => { const a = document.querySelector("article.markdown-body"); if (!a) return null; const r = a.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, mode: document.documentElement.getAttribute("data-color-mode"), theme: document.documentElement.getAttribute("data-" + (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") + "-theme") }; })()`);
  if (!box) throw new Error("README article not found (is the profile README repo public?)");
  const imgs = await ev(`[...document.querySelectorAll("article.markdown-body img")].map(i => ({ src: (i.currentSrc || i.src).replace(/^https:\\/\\/camo\\.githubusercontent\\.com\\/[^/]+\\//, "camo/").slice(0, 110), ok: i.complete && i.naturalWidth > 0, w: i.naturalWidth, shown: Math.round(i.getBoundingClientRect().width) }))`);
  mkdirSync(dirname(resolve(prefix)), { recursive: true }); let n = 0;
  for (let y = 0; y < box.h; y += o.slice) {
    const h = Math.min(o.slice, box.h - y);
    const r = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: box.x, y: box.y + y, width: box.w, height: h, scale: 1 } });
    writeFileSync(`${prefix}-${String(++n).padStart(2, "0")}.png`, Buffer.from(r.data, "base64"));
  }
  const bad = imgs.filter((i) => !i.ok);
  console.log(`README ${Math.round(box.w)}x${Math.round(box.h)} (${o.scheme}, mode=${box.mode}, theme=${box.theme}) images=${imgs.length} failed=${bad.length} slices=${n}`);
  for (const b of bad) console.log("  FAILED", b.src);
  if (process.env.SHOW_SRC) for (const i of imgs) console.log(`  ${i.ok ? "ok  " : "FAIL"} shown ${String(i.shown).padStart(4)}px  natural ${String(i.w).padStart(4)}px  ${i.src}`);
} finally { ws.close(); chrome.kill(); await sleep(300); try { rmSync(work, { recursive: true, force: true }); } catch {} }
