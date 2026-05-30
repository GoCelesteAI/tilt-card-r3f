// Deterministic WebGL → video capture.
//
// Spins up a static server for the demo, drives window.__demo.renderAt(progress)
// frame-by-frame, screenshots the canvas, then muxes frames into an mp4 with ffmpeg.
// Because the scene is a pure function of progress, output is frame-perfect and
// independent of render speed — the core capability the whole demo lane needs.
//
// Usage: node capture/capture.mjs [--frames=250] [--fps=25] [--w=1920] [--h=1080]

import puppeteer from "puppeteer";
import http from "node:http";
import { spawnSync } from "node:child_process";
import { readFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const demoDir = path.join(root, "demo");
const framesDir = path.join(root, "out", "frames");
const outArg = process.argv.find((a) => a.startsWith("--out="));
const outName = outArg ? outArg.split("=")[1] : (process.argv.includes("--scroll") ? "demo_scroll" : "demo");
const outMp4 = path.join(root, "out", `${outName}.mp4`);

const arg = (k, d) => {
  const m = process.argv.find((a) => a.startsWith(`--${k}=`));
  return m ? Number(m.split("=")[1]) : d;
};
const FRAMES = arg("frames", 250);
const FPS = arg("fps", 25);
const W = arg("w", 1920);
const H = arg("h", 1080);

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };

function serve(dir) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      let file = path.join(dir, decodeURIComponent(req.url.split("?")[0]));
      if (req.url === "/" || req.url === "") file = path.join(dir, "index.html");
      if (req.url.startsWith("/favicon.ico")) { res.writeHead(204); res.end(); return; }
      try {
        const body = await readFile(file);
        res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
        res.end(body);
      } catch {
        res.writeHead(404); res.end("not found");
      }
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

async function main() {
  await rm(framesDir, { recursive: true, force: true });
  await mkdir(framesDir, { recursive: true });

  const server = await serve(demoDir);
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}/index.html`;

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--no-sandbox",
      `--window-size=${W},${H}`,
    ],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  await page.goto(url, { waitUntil: "networkidle0" });
  await page.waitForFunction("window.__demo && window.__demo.ready === true", { timeout: 15000 });

  const SCROLL = process.argv.includes("--scroll");
  const ROUNDTRIP = process.argv.includes("--roundtrip"); // scroll down 0→1 then back up 1→0
  const smooth = (t) => t * t * (3 - 2 * t);
  // Hide the caption sections by default (the progress bar is separate and stays),
  // so footage matches the minimal taught code. Pass --withtext to keep captions.
  if (!process.argv.includes("--withtext")) {
    await page.addStyleTag({ content: "#track { opacity: 0 !important; }" });
  }

  // Confirm WebGL actually initialized (not a blank software fallback).
  const glInfo = await page.evaluate(() => {
    const c = document.getElementById("view") || document.getElementById("bg");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return { ok: false };
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    return { ok: true, renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "n/a" };
  });
  if (!glInfo.ok) throw new Error("WebGL context failed to initialize in headless Chrome");
  console.log(`WebGL OK — renderer: ${glInfo.renderer}`);

  const canvas = await page.$("#view, #bg");
  const pad = (n) => String(n).padStart(5, "0");
  const t0 = Date.now();
  for (let i = 0; i < FRAMES; i++) {
    const u = FRAMES > 1 ? i / (FRAMES - 1) : 0;
    // Round trip: scroll down (0→1) over the first half, back up (1→0) over the second,
    // eased at both ends so it pauses naturally at the top and bottom.
    const progress = ROUNDTRIP ? smooth(u <= 0.5 ? u / 0.5 : (1 - u) / 0.5) : u;
    const framePath = path.join(framesDir, `frame_${pad(i)}.png`);
    if (SCROLL) {
      // Drive real scroll; screenshot the whole viewport (captions + progress bar).
      await page.evaluate((p, w, h) => window.__demo.scrollTo(p, w, h), progress, W, H);
      await page.screenshot({ path: framePath });
    } else {
      await page.evaluate((p, w, h) => window.__demo.renderAt(p, w, h), progress, W, H);
      await canvas.screenshot({ path: framePath });
    }
    if (i % 25 === 0) process.stdout.write(`\r  frame ${i + 1}/${FRAMES}`);
  }
  process.stdout.write(`\r  frame ${FRAMES}/${FRAMES} — ${((Date.now() - t0) / 1000).toFixed(1)}s\n`);

  await browser.close();
  server.close();

  if (errors.length) {
    console.log("⚠ page errors during capture:");
    for (const e of errors.slice(0, 10)) console.log("   " + e);
  }

  // Frames → mp4 (yuv420p so it plays everywhere; crf 18 = visually lossless-ish).
  console.log("encoding mp4 …");
  const ff = spawnSync("ffmpeg", [
    "-y", "-framerate", String(FPS),
    "-i", path.join(framesDir, "frame_%05d.png"),
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "slow",
    outMp4,
  ], { stdio: ["ignore", "ignore", "inherit"] });
  if (ff.status !== 0) throw new Error("ffmpeg failed");

  if (!existsSync(outMp4)) throw new Error("no mp4 produced");
  console.log(`✓ wrote ${path.relative(root, outMp4)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
