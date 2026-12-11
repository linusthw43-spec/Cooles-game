// The only place that loads Playwright (ARCHITECTURE 1.1, 20). Playwright is never a dependency in package.json:
// CI installs it ad hoc, the sandbox has it globally. Also starts `vite preview` for the scripts that use it.
'use strict';
const { createRequire } = require('node:module');
const { execSync, spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

function loadPlaywright() {
  try { return require('playwright'); } catch { /* not local: try the global locations */ }
  const roots = (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean);
  try { roots.push(execSync('npm root -g', { encoding: 'utf8' }).trim()); } catch { /* npm not available */ }
  for (const root of roots) {
    try { return createRequire(path.join(root, 'noop.js'))('playwright'); } catch { /* next */ }
  }
  throw new Error('Playwright not found. In CI: npm i --no-save playwright && npx playwright install --with-deps chromium');
}

const ROOT = path.resolve(__dirname, '..', '..');
const PORT = Number(process.env.AFTERLIGHT_E2E_PORT) || 4173;   // override when several previews run side by side
const BASE = `http://127.0.0.1:${PORT}/`;

function ping() {
  return new Promise((resolve) => {
    const req = http.get(BASE, (res) => { res.resume(); resolve(res.statusCode === 200); });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => { req.destroy(); resolve(false); });
  });
}

/** Starts `vite preview` (dist/ must exist) unless something already serves the port. Returns a stop function. */
async function startPreview() {
  if (await ping()) return () => {};
  const bin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(process.execPath, [bin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) {
    if (await ping()) return () => child.kill();
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill();
  throw new Error('vite preview did not start; run `npm run build` first');
}

/** Headless Chromium with WebGL2 through SwiftShader. */
async function launch() {
  const { chromium } = loadPlaywright();
  return chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}

/** Opens the game in test mode and waits for the test hook. Collects page errors and console errors. */
async function openGame(browser, query = '', viewport = { width: 412, height: 915 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  await page.goto(`${BASE}?test=1${query ? '&' + query : ''}`);
  await page.waitForFunction(() => !!window.__afterlight, null, { timeout: 30000 });
  await page.evaluate(() => window.__afterlight.ready);
  return { page, context, errors };
}

module.exports = { loadPlaywright, startPreview, launch, openGame, BASE, ROOT };
