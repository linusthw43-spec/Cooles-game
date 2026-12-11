// Screenshots for review (`npm run shots`, ARCHITECTURE 19): pinned views written to artifacts/shots/ (git-ignored),
// plus semantic checks of the core promise on the night views: unlit areas dark, lit areas bright, amber near the beacon.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { startPreview, launch, openGame, ROOT, BASE } = require('./pw.cjs');

const PORTRAIT = { width: 412, height: 915 };
const DISTRICTS = ['laternenviertel', 'glashafen', 'athenaeum', 'sohle', 'wabe', 'lichthof', 'anker'];

/** name, query, viewport, optional setup in the page, and whether the night checks apply. `resume`: save the fixture
 *  city and continue it after a reload (the ending fixtures would otherwise show the Versammlung and the ending film). */
const VIEWS = [
  { name: '01_title', query: '' },
  { name: '02_prolog_day', query: 'fixture=prolog&tod=0.3' },
  { name: '03_first_night', query: 'fixture=prolog&tod=0.8', night: true },
  { name: '04_mid_day', query: 'fixture=mid&tod=0.3' },
  { name: '05_mid_night', query: 'fixture=mid&tod=0.8', night: true },
  { name: '06_mid_landscape', query: 'fixture=mid&tod=0.35', viewport: { width: 915, height: 412 } },
  { name: '07_late_night', query: 'fixture=late&tod=0.8', night: true, distance: 110 },
  ...DISTRICTS.slice(1).map((d, i) => ({ name: `${String(8 + i).padStart(2, '0')}_district_${d}`, query: 'fixture=late&tod=0.35', district: d })),
  { name: '14_kerzenhoehe', query: 'fixture=late&tod=0.8', night: true, setup: 'kerze' },
  { name: '15_after_abend', query: 'fixture=end_abend&tod=0.8', night: true, resume: 'tod=0.8' },
  { name: '16_after_morgen', query: 'fixture=end_morgen&tod=0.3', resume: 'tod=0.3' },
];

// ---- a small PNG decoder (8-bit RGB/RGBA, non-interlaced: what Chromium writes)
function decodePng(buf) {
  let pos = 8;
  let width = 0, height = 0, channels = 4;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('latin1', pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); channels = data[9] === 6 ? 4 : 3; }
    if (type === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = Buffer.alloc(width * height * 4);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    for (let i = 0; i < stride; i++) {
      const a = i >= channels ? line[i - channels] : 0, b = prev[i], c = i >= channels ? prev[i - channels] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      line[i] = (line[i] + pred) & 255;
    }
    for (let x = 0; x < width; x++) {
      out[(y * width + x) * 4] = line[x * channels]; out[(y * width + x) * 4 + 1] = line[x * channels + 1]; out[(y * width + x) * 4 + 2] = line[x * channels + 2]; out[(y * width + x) * 4 + 3] = 255;
    }
    prev = line;
  }
  return { width, height, data: out };
}

/** Mean relative luminance (0..1) and mean colour of a square around (cx, cy). */
function sample(img, cx, cy, r) {
  let n = 0, l = 0, R = 0, G = 0, B = 0;
  for (let y = Math.max(0, Math.round(cy - r)); y < Math.min(img.height, Math.round(cy + r)); y++) {
    for (let x = Math.max(0, Math.round(cx - r)); x < Math.min(img.width, Math.round(cx + r)); x++) {
      const i = (y * img.width + x) * 4;
      const [r8, g8, b8] = [img.data[i], img.data[i + 1], img.data[i + 2]];
      R += r8; G += g8; B += b8; l += (0.2126 * r8 + 0.7152 * g8 + 0.0722 * b8) / 255; n++;
    }
  }
  return n ? { lum: l / n, r: R / n, g: G / n, b: B / n } : null;
}

(async () => {
  const out = path.join(ROOT, 'artifacts', 'shots');
  fs.mkdirSync(out, { recursive: true });
  const stop = await startPreview();
  const browser = await launch();
  const failures = [];
  try {
    for (const v of VIEWS) {
      const { page, context, errors } = await openGame(browser, v.query, v.viewport ?? PORTRAIT);
      if (v.resume) {
        await page.evaluate(() => window.__afterlight.game.saveNow());
        await page.goto(`${BASE}?test=1&${v.resume}`);
        await page.waitForFunction(() => !!window.__afterlight, null, { timeout: 30000 });
        await page.evaluate(() => { const h = window.__afterlight; h.game.continueGame('main'); h.advance(1); });
      }
      const probe = await page.evaluate(({ district, distance, setup }) => {
        const h = window.__afterlight; const view = h.game.view;
        if (district) {
          const grid = view.derived.world.district; const want = ['laternenviertel', 'glashafen', 'athenaeum', 'sohle', 'wabe', 'lichthof', 'anker'].indexOf(district) + 1;
          let sx = 0, sy = 0, n = 0;
          for (let i = 0; i < grid.length; i++) if (grid[i] === want) { sx += i % 128; sy += Math.floor(i / 128); n++; }
          if (n) h.render.camera.set({ tx: sx / n, tz: sy / n, distance: 70 });
        }
        if (distance) h.render.camera.set({ distance });
        if (setup === 'kerze') h.game.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'kerze' });
        h.advance(2); h.advance(2);
        if (h.game.mode !== 'game') return null;
        // the beacon and a dark, unexplored cell on screen for the night checks
        const b = view.state.buildings.list.find((x) => x.type === 'leuchtfeuer');
        const beacon = h.render.project(b.x + 1.5, 0.5, b.y + 1.5);
        let dark = null;
        for (let r = 8; r < 60 && !dark; r += 2) {
          for (let a = 0; a < 6.28 && !dark; a += 0.2) {
            const x = Math.round(b.x + 1 + r * Math.cos(a)), y = Math.round(b.y + 1 + r * Math.sin(a));
            if (x < 0 || y < 0 || x > 127 || y > 127 || view.q.light.exploredAt(x, y)) continue;
            const p = h.render.project(x + 0.5, 0, y + 0.5);
            if (p.visible && p.x > 30 && p.x < innerWidth - 30 && p.y > innerHeight * 0.35 && p.y < innerHeight - 140) dark = p;
          }
        }
        return { beacon, dark };
      }, { district: v.district, distance: v.distance, setup: v.setup });
      await page.screenshot({ path: path.join(out, v.name + '.png') });
      let note = '';
      if (v.night && probe) {
        await page.evaluate(() => { document.getElementById('ui').style.visibility = 'hidden'; });
        const img = decodePng(await page.screenshot());
        await page.evaluate(() => { document.getElementById('ui').style.visibility = ''; });
        const lit = probe.beacon.visible ? sample(img, probe.beacon.x, probe.beacon.y + 20, 18) : null;
        const dark = probe.dark ? sample(img, probe.dark.x, probe.dark.y, 10) : null;
        const ok = lit && dark && lit.lum > 0.2 && dark.lum < 0.14 && lit.lum > 3 * dark.lum && lit.r > lit.b * 1.15 && lit.r >= lit.g * 0.95;
        note = ` lit ${lit ? lit.lum.toFixed(3) + ' rgb ' + [lit.r, lit.g, lit.b].map(Math.round).join('/') : '-'} dark ${dark ? dark.lum.toFixed(3) : '-'}`;
        if (!ok) failures.push(v.name + note);
      }
      if (errors.length) failures.push(v.name + ' errors: ' + errors.join(' | '));
      console.log(`${v.name}.png${note}${errors.length ? '  errors: ' + errors.join(' | ') : ''}`);
      await context.close();
    }
  } finally {
    await browser.close();
    stop();
  }
  if (failures.length) {
    console.log('\nFAILED:\n' + failures.join('\n'));
    process.exit(1);
  }
  console.log(`\n${VIEWS.length} views written to artifacts/shots; night checks passed`);
})().catch((err) => { console.error(err); process.exit(1); });
