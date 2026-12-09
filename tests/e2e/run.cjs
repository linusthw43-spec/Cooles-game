// E2E smoke run (`npm run e2e`): boots the built app in headless Chromium and plays the shortest possible loop.
// app-integration extends this file with the full list of ARCHITECTURE 19.
'use strict';
const { startPreview, launch, openGame } = require('./pw.cjs');

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== undefined ? ' — ' + JSON.stringify(detail) : ''}`);
}

(async () => {
  const stop = await startPreview();
  const browser = await launch();
  try {
    // 1. boot to the title over the attract city
    const a = await openGame(browser);
    const boot = await a.page.evaluate(() => {
      const h = window.__afterlight;
      h.advance(1);
      return {
        mode: h.game.mode, title: h.ui.isOpen('title'), bootDone: document.getElementById('boot').classList.contains('is-done'),
        stats: h.render.stats(), buildings: h.game.view.state.buildings.list.length, locked: h.game.dispatch({ type: 'game/pause', paused: true }),
      };
    });
    check('boots into attract mode with the title open', boot.mode === 'attract' && boot.title && boot.bootDone, { mode: boot.mode, title: boot.title });
    check('attract city has the root buildings', boot.buildings >= 2, boot.buildings);
    check('renders with draw calls and compiled programs', boot.stats.drawCalls >= 2 && boot.stats.programs >= 2, boot.stats);
    check('commands are locked in attract mode', boot.locked.ok === false && boot.locked.reason === 'locked', boot.locked);

    // 2. new game through the real button, then place a Lichtmast with the fixed bar
    await a.page.click('[data-anchor="title.new"]');
    const started = await a.page.evaluate(() => {
      const h = window.__afterlight;
      h.advance(4);
      return { mode: h.game.mode, title: h.ui.isOpen('title'), chips: document.querySelectorAll('.hud-chips .k-chip').length, save: h.game.hasSave('main') };
    });
    check('new game starts and closes the title', started.mode === 'game' && !started.title, started);
    check('the top row holds at most five chips', started.chips >= 1 && started.chips <= 5, started.chips);
    check('the new city is saved at once', started.save === true);
    await a.page.click('[data-anchor="nav.build"]');
    await a.page.click('[data-anchor="build.card.lichtmast"]');
    await a.page.evaluate(() => window.__afterlight.advance(1));
    const before = await a.page.evaluate(() => window.__afterlight.game.view.state.buildings.list.length);
    await a.page.click('[data-anchor="placement.confirm"]');
    const after = await a.page.evaluate(() => { const h = window.__afterlight; h.advance(8); return { n: h.game.view.state.buildings.list.length, hash: h.hash() }; });
    check('placing with the fixed bar adds a building', after.n === before + 1, { before, after: after.n });

    // 3. reload gives an equal state hash
    await a.page.evaluate(() => window.__afterlight.game.saveNow());
    await a.page.reload();
    await a.page.waitForFunction(() => !!window.__afterlight);
    const again = await a.page.evaluate(() => { const h = window.__afterlight; const ok = h.game.continueGame('main'); return { ok, hash: h.hash(), mode: h.game.mode }; });
    check('reload and continue give the same hash', again.ok && again.hash === after.hash, { before: after.hash, after: again.hash });

    // 4. a two-hour gap produces an offline summary and leaves the time of day unchanged
    const off = await a.page.evaluate(() => {
      const h = window.__afterlight;
      const c0 = h.game.view.clock.tickInDay;
      const s = h.offline(2 * 3600 * 1000);
      return { simulated: s.simulated, moved: h.game.view.clock.tickInDay - c0 };
    });
    check('a two-hour gap is summarised and keeps the time of day', off.simulated === false && off.moved <= 1, off);
    check('no page or console errors', a.errors.length === 0, a.errors);
    await a.context.close();

    // 5. landscape and small portrait: nothing overflows the viewport
    for (const vp of [{ width: 915, height: 412 }, { width: 360, height: 640 }]) {
      const b = await openGame(browser, 'fixture=prolog', vp);
      const layout = await b.page.evaluate(() => {
        const h = window.__afterlight;
        h.advance(1);
        const out = [];
        for (const el of document.querySelectorAll('.hud-root *, .k-sheet *')) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && (r.right > innerWidth + 1 || r.left < -1)) out.push(el.className);
        }
        return { mode: h.game.mode, overflow: out, buildings: h.game.view.state.buildings.list.length };
      });
      check(`fixture prolog at ${vp.width}x${vp.height} fits the viewport`, layout.mode === 'game' && layout.overflow.length === 0 && layout.buildings > 2, layout);
      check(`no errors at ${vp.width}x${vp.height}`, b.errors.length === 0, b.errors);
      await b.context.close();
    }
  } finally {
    await browser.close();
    stop();
  }
  const failed = checks.filter((c) => !c.ok);
  console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((err) => { console.error(err); process.exit(1); });
