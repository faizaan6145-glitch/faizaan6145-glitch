// Dev tool: render one or more SVG files to a PNG with headless Chrome, at a chosen point on the SMIL timeline.
// No dependencies (uses Node's built-in WebSocket + the Chrome DevTools protocol).
//
//   node scripts/dev/render.mjs <out.png> [options] <a.svg> [b.svg ...]
//
//   --w 860            render width in CSS px (each SVG is scaled to this width, stacked top to bottom)
//   --t 0,4,9          animation times in seconds; one PNG per time (out-t4.png ...). Default: 0 (single file, no suffix)
//   --bg "#0d1117"     page colour behind the SVGs (use #ffffff to check light mode)
//   --gap 16           px between stacked SVGs
//   --scale 1          device scale factor (2 = retina, good for checking fine detail)
//   --crop x,y,w,h     crop (in output px, before --scale) after layout, to zoom into a region
//
// Chrome: set CHROME=/path/to/chrome if it is not in a standard location.
import { spawn } from "node:child_process";
import { writeFileSync, existsSync, rmSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve, join, dirname } from "node:path";
import { tmpdir } from "node:os";

const argv = process.argv.slice(2);
const opts = { w: 860, t: "0", bg: "#0d1117", gap: 16, scale: 1, crop: null };
const files = []; let out = null;
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith("--")) { const k = a.slice(2); const v = argv[++i]; if (k === "crop") opts.crop = v.split(",").map(Number); else opts[k] = ["w", "gap", "scale"].includes(k) ? Number(v) : v; }
  else if (!out) out = a; else files.push(a);
}
if (!out || !files.length) { console.error("usage: node scripts/dev/render.mjs <out.png> [--w 860] [--t 0,4] [--bg #fff] [--crop x,y,w,h] a.svg [b.svg ...]"); process.exit(1); }

const chromePath = process.env.CHROME || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find(existsSync);
if (!chromePath) { console.error("Chrome not found; set CHROME=/path/to/chrome"); process.exit(1); }

const times = String(opts.t).split(",").map(Number);
const port = 9300 + Math.floor(Math.random() * 600);
const work = join(tmpdir(), "render-" + port); mkdirSync(work, { recursive: true });
const frames = files.map((f) => `<iframe src="${pathToFileURL(resolve(f)).href}" style="display:block;border:0;margin:0 0 ${opts.gap}px 0;width:${opts.w}px;height:10px"></iframe>`).join("");
const page = `<!doctype html><meta charset=utf-8><body style="margin:0;background:${opts.bg}">${frames}<script>
window.setT = (t) => { let total = 0; for (const f of document.querySelectorAll("iframe")) { const r = f.contentDocument.documentElement; let w = ${opts.w}, h = 10;
  try { const vb = r.viewBox.baseVal; if (vb && vb.width) h = Math.round(${opts.w} * vb.height / vb.width); else h = Math.round(${opts.w} * r.height.baseVal.value / r.width.baseVal.value); } catch (e) {}
  f.style.height = h + "px"; r.setAttribute("width", w); r.setAttribute("height", h); try { r.pauseAnimations(); r.setCurrentTime(t); } catch (e) {} total += h + ${opts.gap}; }
  return total - ${opts.gap}; };
</script>`;
const pageFile = join(work, "page.html"); writeFileSync(pageFile, page);

const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", "--hide-scrollbars", `--remote-debugging-port=${port}`, "--allow-file-access-from-files", "--user-data-dir=" + join(work, "profile"), "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab; for (let i = 0; i < 60 && !tab; i++) { await sleep(250); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
if (!tab) { chrome.kill(); console.error("could not reach Chrome DevTools"); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result ?? m.error); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
try {
  await send("Emulation.setDeviceMetricsOverride", { width: opts.w, height: 800, deviceScaleFactor: opts.scale, mobile: false });
  await send("Page.navigate", { url: pathToFileURL(pageFile).href });
  await sleep(900); // let iframes load
  for (let k = 0; k < 40; k++) { const n = (await send("Runtime.evaluate", { expression: "[...document.querySelectorAll('iframe')].every(f=>f.contentDocument&&f.contentDocument.documentElement&&f.contentDocument.readyState==='complete')", returnByValue: true })).result.value; if (n) break; await sleep(250); }
  for (const t of times) {
    const total = (await send("Runtime.evaluate", { expression: `setT(${t})`, returnByValue: true })).result.value;
    await sleep(350);
    const clip = opts.crop ? { x: opts.crop[0], y: opts.crop[1], width: opts.crop[2], height: opts.crop[3], scale: 1 } : { x: 0, y: 0, width: opts.w, height: total, scale: 1 };
    const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip });
    const target = times.length > 1 ? out.replace(/\.png$/i, `-t${t}.png`) : out;
    mkdirSync(dirname(resolve(target)), { recursive: true }); writeFileSync(target, Buffer.from(shot.data, "base64"));
    console.log("wrote", target, `${opts.w}x${total}`, `t=${t}s`);
  }
} finally { ws.close(); chrome.kill(); await sleep(300); try { rmSync(work, { recursive: true, force: true }); } catch {} }
