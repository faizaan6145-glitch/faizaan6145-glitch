// Dev tool: shrink a photo for embedding in an SVG (SVG-in-<img> on github.com ships the photo as a base64 data URI, so
// every KB here is paid three times: file, base64 +33 %, and the visitor's download).
// No dependencies: headless Chrome decodes, resamples (high quality) and re-encodes through a canvas.
//
//   node scripts/dev/photo.mjs <in.jpg> <out.jpg> [--w 560] [--q 0.7] [--crop x,y,w,h] [--gray]
//
//   --w 560          output width in px (height follows; never upscales)
//   --q 0.7          JPEG quality 0..1
//   --crop x,y,w,h   crop in SOURCE pixels first (to frame the subject, not to save bytes)
//   --gray           drop colour (saves ~25 %, use for photos that are graded to one ink anyway)
//
// Prints "<out> <w>x<h> <bytes>". Chrome: set CHROME=/path/to/chrome if it is not in a standard location.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { tmpdir } from "node:os";

const argv = process.argv.slice(2);
const opts = { w: 560, q: 0.7, crop: null, gray: false };
const pos = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === "--gray") opts.gray = true;
  else if (a.startsWith("--")) { const k = a.slice(2), v = argv[++i]; opts[k] = k === "crop" ? v.split(",").map(Number) : Number(v); }
  else pos.push(a);
}
if (pos.length !== 2) { console.error("usage: node scripts/dev/photo.mjs <in.jpg> <out.jpg> [--w 560] [--q 0.7] [--crop x,y,w,h] [--gray]"); process.exit(1); }
const [inFile, outFile] = pos;

const chromePath = process.env.CHROME || [
  "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find(existsSync);
if (!chromePath) { console.error("Chrome not found; set CHROME=/path/to/chrome"); process.exit(1); }

const port = 9100 + Math.floor(Math.random() * 150);
const work = join(tmpdir(), "photo-" + port); mkdirSync(work, { recursive: true });
const chrome = spawn(chromePath, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${port}`, "--user-data-dir=" + join(work, "profile"), "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tab; for (let i = 0; i < 60 && !tab; i++) { await sleep(250); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch {} }
if (!tab) { chrome.kill(); console.error("could not reach Chrome DevTools"); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result ?? m.error); pend.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });

try {
  const b64 = readFileSync(resolve(inFile)).toString("base64");
  const expr = `(async () => {
    const img = new Image(); img.src = "data:image/jpeg;base64,${b64}"; await img.decode();
    const c = ${JSON.stringify(opts.crop)} || [0, 0, img.naturalWidth, img.naturalHeight];
    const w = Math.min(${opts.w}, c[2]), h = Math.round(w * c[3] / c[2]);
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d"); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    ${opts.gray ? 'g.filter = "grayscale(1)";' : ""}
    g.drawImage(img, c[0], c[1], c[2], c[3], 0, 0, w, h);
    return { w, h, data: cv.toDataURL("image/jpeg", ${opts.q}).split(",")[1] };
  })()`;
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  if (!r.result || !r.result.value) throw new Error("conversion failed: " + JSON.stringify(r.exceptionDetails || r));
  const { w, h, data } = r.result.value, bytes = Buffer.from(data, "base64");
  mkdirSync(dirname(resolve(outFile)), { recursive: true });
  writeFileSync(outFile, bytes);
  console.log(outFile, `${w}x${h}`, bytes.length);
} finally { ws.close(); chrome.kill(); await sleep(300); try { rmSync(work, { recursive: true, force: true }); } catch {} }
