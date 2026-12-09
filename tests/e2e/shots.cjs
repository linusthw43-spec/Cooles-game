// Screenshots for review (`npm run shots`): writes PNGs to artifacts/shots/ (git-ignored).
// app-integration extends the list to the twelve pinned views of ARCHITECTURE 19.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { startPreview, launch, openGame, ROOT } = require('./pw.cjs');

const VIEWS = [
  { name: 'title', query: '', viewport: { width: 412, height: 915 } },
  { name: 'prolog_day', query: 'fixture=prolog&tod=0.3', viewport: { width: 412, height: 915 } },
  { name: 'prolog_night', query: 'fixture=prolog&tod=0.8', viewport: { width: 412, height: 915 } },
  { name: 'mid_landscape', query: 'fixture=mid&tod=0.3', viewport: { width: 915, height: 412 } },
];

(async () => {
  const out = path.join(ROOT, 'artifacts', 'shots');
  fs.mkdirSync(out, { recursive: true });
  const stop = await startPreview();
  const browser = await launch();
  try {
    for (const v of VIEWS) {
      const { page, context, errors } = await openGame(browser, v.query, v.viewport);
      await page.evaluate(() => { const h = window.__afterlight; h.advance(2); h.advance(2); });
      await page.screenshot({ path: path.join(out, v.name + '.png') });
      console.log(`${v.name}.png${errors.length ? '  errors: ' + errors.join(' | ') : ''}`);
      await context.close();
    }
  } finally {
    await browser.close();
    stop();
  }
})().catch((err) => { console.error(err); process.exit(1); });
