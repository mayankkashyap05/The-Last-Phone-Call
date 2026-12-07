#!/usr/bin/env node
/**
 * THE LAST PHONE CALL — V3 offline frame renderer.
 *
 * Drives a deterministic Three.js scene inside a headless Chromium build
 * (SwiftShader software WebGL2, one process, one tab) and writes every frame
 * as an atomically-committed PNG with a manifest entry, so that rendering is
 * resumable and cache-aware.
 *
 * Usage (see README for the full matrix):
 *   node tools/render.mjs --profile draft  --scene 3
 *   node tools/render.mjs --profile preview --scenes 1-12
 *   node tools/render.mjs --profile still --master 917 --out output/v3/tests/s07_still.png
 *   node tools/render.mjs --profile preview --frames 150-174 --force
 */
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync, statSync, renameSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { extname, join, resolve, dirname } from 'node:path';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';

const ROOT = resolve(dirname(new URL(import.meta.url).pathname), '..');
const CONFIG = JSON.parse(readFileSync(join(ROOT, 'config/render-profiles.json'), 'utf8'));

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
const argv = process.argv.slice(2);
const arg = (name, fallback = null) => {
  const i = argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = argv[i + 1];
  return v && !v.startsWith('--') ? v : true;
};
const has = (name) => argv.includes(`--${name}`);

const profileName = arg('profile', 'draft');
const profile = CONFIG.profiles[profileName];
if (!profile) throw new Error(`unknown profile ${profileName}`);
if (profile.locked && !has('i-know-this-is-locked')) {
  throw new Error(
    `Profile "${profileName}" is locked by policy (production rendering requires explicit user approval).\n` +
      `Pass --i-know-this-is-locked only after that approval has been recorded.`
  );
}

function parseRange(spec) {
  if (!spec || spec === true) return null;
  const out = [];
  for (const part of String(spec).split(',')) {
    const m = part.match(/^(\d+)-(\d+)$/);
    if (m) for (let i = +m[1]; i <= +m[2]; i++) out.push(i);
    else out.push(+part);
  }
  return out;
}

const sceneSel = parseRange(arg('scene') ?? arg('scenes'));
const frameSel = parseRange(arg('frames'));
const masterSel = parseRange(arg('master'));
const force = has('force');
const outOverride = arg('out');
const budgetMinutes = Number(arg('budget-minutes', 0)) || 0;
const W = Number(arg('width', profile.width));
const H = Number(arg('height', profile.height));

const PREVIEW_FPS = CONFIG.previewFps;
const MASTER_FPS = CONFIG.masterFps;
const SCENE_SECONDS = CONFIG.sceneSeconds;

// ---------------------------------------------------------------------------
// Cache identity: shared assets + per-scene shot file.
// ---------------------------------------------------------------------------
function hashFiles(files) {
  const h = createHash('sha1');
  for (const rel of files.sort()) {
    const p = join(ROOT, rel);
    if (!existsSync(p)) continue;
    const st = statSync(p);
    h.update(rel);
    h.update(String(st.size));
    h.update(String(Math.floor(st.mtimeMs)));
    h.update(readFileSync(p));
  }
  return h.digest('hex').slice(0, 16);
}

function walk(dir, filter, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, filter, acc);
    else if (filter(p)) acc.push(p.replace(`${ROOT}/`, ''));
  }
  return acc;
}

const sharedSources = walk(join(ROOT, 'src/v3'), (p) => /\.(ts|glsl)$/.test(p) && !p.includes('/film/shots/'));
const assetFiles = walk(join(ROOT, 'public'), (p) => /\.(glb|jpg|png|webp|json|ktx2)$/.test(p) && !p.includes('/effects/'));
const sharedHash = hashFiles([...sharedSources, ...assetFiles]);
const shotHashes = {};
for (let s = 1; s <= CONFIG.scenes; s++) {
  const id = String(s).padStart(2, '0');
  const files = walk(join(ROOT, 'src/v3'), (p) => p.includes(`/film/shots/scene${id}`));
  shotHashes[s] = hashFiles([...files, ...sharedSources, ...assetFiles]).slice(0, 16);
}

// ---------------------------------------------------------------------------
// Static file server (loopback only, used exclusively by the sandbox browser)
// ---------------------------------------------------------------------------
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
  '.srt': 'text/plain', '.glsl': 'text/plain',
};
const server = createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/__film.html') {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(`<!doctype html><html><head><meta charset="utf-8"><style>
      html,body{margin:0;padding:0;background:#000;overflow:hidden}
      canvas{display:block}
    </style></head><body>
    <canvas id="stage" width="${W}" height="${H}"></canvas>
    <script src="/__film.bundle.js"></script></body></html>`);
    return;
  }
  const path = url === '/__film.bundle.js' ? join(ROOT, '.cache/v3/bundle.js') : join(ROOT, url);
  if (!path.startsWith(ROOT) || !existsSync(path)) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(path)] || 'application/octet-stream' });
  createReadStream(path).pipe(res);
});

// ---------------------------------------------------------------------------
// Build the browser bundle
// ---------------------------------------------------------------------------
async function buildBundle() {
  mkdirSync(join(ROOT, '.cache/v3'), { recursive: true });
  const t0 = Date.now();
  const result = await build({
    entryPoints: [join(ROOT, 'src/v3/web/main.ts')],
    bundle: true,
    format: 'iife',
    target: ['chrome120'],
    outfile: join(ROOT, '.cache/v3/bundle.js'),
    sourcemap: false,
    logLevel: 'warning',
    loader: { '.glsl': 'text' },
    define: { 'process.env.NODE_ENV': '"production"' },
  });
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  return Date.now() - t0;
}

// ---------------------------------------------------------------------------
// PNG helpers
// ---------------------------------------------------------------------------
function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function framePath(scene, previewIndex) {
  const id = String(scene).padStart(2, '0');
  return join(ROOT, 'output/v3/frames', profileName, `scene${id}`, `f_${String(previewIndex).padStart(4, '0')}.png`);
}

const manifestPath = join(ROOT, 'output/v3/frame_manifest.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {
  film: 'THE LAST PHONE CALL — V3', generatedAt: null, profiles: {},
};
manifest.frames = manifest.frames || {};
manifest.profiles[profileName] = { width: W, height: H, sharedHash, shots: {} };
for (let s = 1; s <= CONFIG.scenes; s++) manifest.profiles[profileName].shots[s] = shotHashes[s];

// ---------------------------------------------------------------------------
// Frame plan
// ---------------------------------------------------------------------------
function planFrames() {
  const plan = [];
  if (masterSel) {
    for (const mf of masterSel) {
      const scene = Math.min(CONFIG.scenes, Math.floor(mf / (SCENE_SECONDS * MASTER_FPS)) + 1);
      plan.push({ scene, masterFrame: mf, previewIndex: Math.round(mf / (MASTER_FPS / PREVIEW_FPS)) });
    }
    return plan;
  }
  const previewIndexes = [];
  if (frameSel) previewIndexes.push(...frameSel);
  else {
    const scenes = sceneSel || Array.from({ length: CONFIG.scenes }, (_, i) => i + 1);
    const perScene = CONFIG.previewFrameCount / CONFIG.scenes;
    for (const s of scenes) {
      if (s < 1 || s > CONFIG.scenes) continue;
      for (let i = 0; i < perScene; i++) previewIndexes.push((s - 1) * perScene + i);
    }
  }
  for (const pi of previewIndexes) {
    if (pi < 0 || pi >= CONFIG.previewFrameCount) continue;
    const scene = Math.floor(pi / (CONFIG.previewFrameCount / CONFIG.scenes)) + 1;
    plan.push({ scene, previewIndex: pi, masterFrame: pi * (MASTER_FPS / PREVIEW_FPS) });
  }
  return plan;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
const frames = planFrames();
const manifestFor = (f) => manifest.frames[`${profileName}/${f.previewIndex}`];

const todo = [];
let cached = 0;
for (const f of frames) {
  const path = framePath(f.scene, f.previewIndex);
  const entry = manifestFor(f);
  const validCache =
    !force &&
    existsSync(path) &&
    entry &&
    entry.sceneHash === shotHashes[f.scene] &&
    entry.width === W &&
    entry.height === H &&
    pngSize(readFileSync(path))?.width === W;
  if (validCache) cached++;
  else todo.push(f);
}

console.log(
  `[render] profile=${profileName} ${W}x${H} frames=${frames.length} cached=${cached} todo=${todo.length} shared=${sharedHash}`
);

if (todo.length === 0) {
  console.log('[render] nothing to do');
  process.exit(0);
}

const buildMs = await buildBundle();
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;

const shimDir = join(ROOT, '.cache/chromium-shims');
if (!existsSync(join(shimDir, 'libnss3.so'))) {
  const { execSync } = await import('node:child_process');
  execSync(`bash ${join(ROOT, 'tools/chromium-shims/build-shims.sh')} ${shimDir}`, { stdio: 'inherit' });
}

const browser = await puppeteer.launch({
  args: [
    ...chromium.args,
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage',
    '--force-device-scale-factor=1',
    '--disable-background-timer-throttling',
    '--js-flags=--max-old-space-size=1536',
    `${W},${H}`,
  ],
  executablePath: await chromium.executablePath(),
  headless: true,
  protocolTimeout: 600000,
  env: { ...process.env, LD_LIBRARY_PATH: `${shimDir}:${process.env.LD_LIBRARY_PATH || ''}` },
});

const page = await browser.newPage();
page.setDefaultTimeout(600000);
const consoleErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
  if (process.env.VERBOSE) console.log('[page]', m.type(), m.text());
});
page.on('pageerror', (e) => consoleErrors.push(String(e)));

await page.setViewport({ width: W, height: H });
const t0 = Date.now();
await page.goto(`http://127.0.0.1:${port}/__film.html${process.env.FILM_QUERY ? `?${process.env.FILM_QUERY}` : ""}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__film && window.__film.ready === true', { timeout: 600000, polling: 250 });
const loadMs = Date.now() - t0;

const sceneStats = {};
let rendered = 0;
let failed = 0;
const startedAt = Date.now();

mkdirSync(join(ROOT, 'output/v3'), { recursive: true });

for (const f of todo) {
  if (budgetMinutes && (Date.now() - startedAt) / 60000 > budgetMinutes) {
    console.log('[render] budget exhausted — stopping cleanly, cache preserved');
    break;
  }
  const path = framePath(f.scene, f.previewIndex);
  mkdirSync(dirname(path), { recursive: true });
  const t = Date.now();
  let dataUrl;
  try {
    dataUrl = await page.evaluate((mf) => window.__film.renderFrame(mf), f.masterFrame);
  } catch (err) {
    failed++;
    console.error(`[render] FAILED master=${f.masterFrame}: ${err.message}`);
    continue;
  }
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
    failed++;
    console.error(`[render] bad payload for master=${f.masterFrame}`);
    continue;
  }
  const buf = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64');
  const size = pngSize(buf);
  if (!size || size.width !== W || size.height !== H) {
    failed++;
    console.error(`[render] PNG validation failed master=${f.masterFrame}`);
    continue;
  }
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, buf);
  renameSync(tmp, path);
  const ms = Date.now() - t;

  manifest.frames[`${profileName}/${f.previewIndex}`] = {
    profile: profileName,
    scene: f.scene,
    previewIndex: f.previewIndex,
    masterFrame: f.masterFrame,
    timeSeconds: +(f.masterFrame / MASTER_FPS).toFixed(3),
    width: W,
    height: H,
    sceneHash: shotHashes[f.scene],
    sharedHash,
    bytes: buf.length,
    renderMs: ms,
    engineVersion: await page.evaluate(() => window.__film.versions),
  };
  rendered++;
  const st = (sceneStats[f.scene] = sceneStats[f.scene] || { n: 0, ms: 0 });
  st.n++;
  st.ms += ms;

  if (rendered % 5 === 0 || rendered === todo.length) {
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
    const avg = (Date.now() - startedAt) / rendered / 1000;
    const left = todo.length - rendered;
    console.log(
      `[render] ${rendered}/${todo.length} scene${String(f.scene).padStart(2, '0')} mf=${f.masterFrame} ${(
        ms / 1000
      ).toFixed(2)}s avg=${avg.toFixed(2)}s eta=${((avg * left) / 60).toFixed(1)}min`
    );
  }
}

manifest.generatedAt = new Date().toISOString();
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));

const statsPath = join(ROOT, 'output/v3/render_statistics.json');
const stats = existsSync(statsPath) ? JSON.parse(readFileSync(statsPath, 'utf8')) : { runs: [] };
stats.runs.push({
  at: new Date().toISOString(),
  profile: profileName,
  width: W,
  height: H,
  requested: frames.length,
  rendered,
  failed,
  cacheHits: cached,
  buildMs,
  browserLoadMs: loadMs,
  totalMs: Date.now() - startedAt,
  perSceneAvgSeconds: Object.fromEntries(
    Object.entries(sceneStats).map(([s, v]) => [s, +(v.ms / v.n / 1000).toFixed(2)])
  ),
  peakRssMb: +(process.memoryUsage().rss / 1048576).toFixed(0),
  consoleErrors: consoleErrors.slice(0, 12),
});
writeFileSync(statsPath, JSON.stringify(stats, null, 2));

await browser.close();
server.close();
console.log(`[render] done rendered=${rendered} failed=${failed} cached=${cached}`);
process.exit(failed > 0 ? 1 : 0);
