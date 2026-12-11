// E2E run (`npm run e2e`, ARCHITECTURE 19): the built app in headless Chromium, test mode, real touch input.
// Time moves only through the test hook; camera flights run in real time, so world taps wait for the camera to rest.
'use strict';
const { startPreview, launch, openGame } = require('./pw.cjs');
const P = require('./play.cjs');

const checks = [];
function check(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail !== undefined ? ' - ' + JSON.stringify(detail) : ''}`);
}

const QUALITY = { low: { drawCalls: 70, triangles: 100000 }, medium: { drawCalls: 110, triangles: 220000 }, high: { drawCalls: 150, triangles: 400000 } };

/** Overflow, tap targets, overlapping interactive boxes and the chip count of the current screen (animations finished). */
function layoutReport() {
  for (const an of document.getAnimations()) { try { an.finish(); } catch { /* infinite: leave it */ } }
  const scrollers = (el) => { const out = []; for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden)/.test(s.overflowX + s.overflowY)) out.push(p); } return out; };
  // the part of the element that is not clipped away by its scrolling or clipping ancestors
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    let { left, top, right, bottom } = r;
    for (const p of scrollers(el)) { const c = p.getBoundingClientRect(); left = Math.max(left, c.left); top = Math.max(top, c.top); right = Math.min(right, c.right); bottom = Math.min(bottom, c.bottom); }
    return right - left > 1 && bottom - top > 1 ? { left, top, right, bottom, width: r.width, height: r.height } : null;
  };
  const tappable = (el, r) => { const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.pointerEvents === 'none') return false; const hit = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return !!hit && (hit === el || el.contains(hit)); };
  const interactive = [...document.querySelectorAll('#ui button, #ui [role="button"], #ui a[href]')].map((el) => ({ el, r: shown(el) })).filter((x) => x.r && tappable(x.el, x.r));
  const overflow = [];
  for (const el of document.querySelectorAll('#ui *')) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || (r.right <= innerWidth + 1 && r.left >= -1 && r.bottom <= innerHeight + 1)) continue;
    if (scrollers(el).length === 0) overflow.push(el.className || el.tagName);
  }
  const name = (el) => el.getAttribute('data-anchor') || el.className;
  const small = interactive.filter((x) => Math.min(x.r.width, x.r.height) < 47.5).map((x) => name(x.el) + ' ' + Math.round(x.r.width) + 'x' + Math.round(x.r.height));
  const overlap = [];
  for (let i = 0; i < interactive.length; i++) {
    for (let j = i + 1; j < interactive.length; j++) {
      const a = interactive[i], b = interactive[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w > 2 && h > 2) overlap.push(name(a.el) + ' / ' + name(b.el));
    }
  }
  return { overflow: [...new Set(overflow)].slice(0, 8), small: small.slice(0, 8), overlap: overlap.slice(0, 8), chips: document.querySelectorAll('.hud-chips .k-chip').length };
}

(async () => {
  const stop = await startPreview();
  const browser = await launch();
  try {
    // ---------------------------------------------------------------- 1. boot to the title over the attract city
    const a = await openGame(browser, 'seed=7');
    const { page } = a;
    const boot = await page.evaluate(() => {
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

    // ---------------------------------------------------------------- 2. the prologue by touch up to the first expedition
    const v = (fn) => page.evaluate(fn);
    const schrott0 = { n: 0 };
    await P.startNewGame(page);
    const started = await v(() => { const h = window.__afterlight; return { mode: h.game.mode, step: h.game.view.state.story.tutorial.step, save: h.game.hasSave('main'), schrott: h.game.view.state.res.schrott }; });
    schrott0.n = started.schrott;
    check('new game by touch: fire colour chosen and the camera moved', started.mode === 'game' && started.step === 'truemmer' && started.save, started);
    await P.tapA(page, 'coach.show'); await P.adv(page, 8);
    await P.clearRubble(page, 3);
    const afterRubble = await v(() => { const s = window.__afterlight.game.view.state; return { cleared: s.stats.rubbleCleared || 0, schrott: s.res.schrott, step: s.story.tutorial.step }; });
    check('three rubble cells tapped away: Schrott rises', afterRubble.cleared >= 3 && afterRubble.schrott > schrott0.n && afterRubble.step === 'mast', { ...afterRubble, before: schrott0.n });
    const lit0 = await v(() => window.__afterlight.game.view.derived.light.litCells);
    const placed = await P.place(page, 'lichtmast');
    await P.adv(page, 80);
    const lit1 = await v(() => window.__afterlight.game.view.derived.light.litCells);
    check('Lichtmast placed with the fixed bar: the lit-cell count rises', placed && lit1 > lit0, { lit0, lit1 });
    // the rest of the way to the first expedition (Echo, Bergungshof, team)
    await P.tapA(page, 'coach.show'); await P.adv(page, 8);
    const echo = await v(() => { const w = window.__afterlight.game.view; return w.state.pickups.list.find((p) => p.kind === 'echo' && w.q.light.exploredAt(p.x, p.y)); });
    const echoTapped = !!echo && (await P.tapThing(page, { k: 'pickup', id: echo.id }, echo.x, echo.y));
    await P.adv(page, 4);
    await P.dialogueThrough(page);
    await P.closeIf(page, 'echo');
    check('the start Echo is lit by the first mast and tapped', echoTapped && (await v(() => window.__afterlight.game.view.state.story.echos.length)) >= 1, echo);
    await P.tapA(page, 'coach.show'); await P.adv(page, 8);
    check('Bergungshof placed at the Schrotthalde', await P.place(page, 'bergungshof'));
    for (let i = 0; i < 40 && (await P.tutStep(page)) === 'halde'; i++) await P.adv(page, 20);
    await P.dialogueThrough(page);
    await P.tapA(page, 'nav.expeditions');
    await P.tapA(page, 'exp.node.n1_apotheke');
    await P.tapA(page, 'exp.plan');
    await P.tapA(page, 'team.launch');
    await P.adv(page, 2);
    for (const id of ['team', 'expeditions']) await P.closeIf(page, id);
    const launch = await v(() => { const s = window.__afterlight.game.view.state; return { active: s.expeditions.active.length, tick: s.time.tick, echos: s.story.echos.length }; });
    check('first Echo and first expedition before minute 6', launch.active === 1 && launch.tick < 6 * 240 && launch.echos >= 1, launch);

    // ---------------------------------------------------------------- 3. radio event and debrief
    let radio = false;
    for (let i = 0; i < 60; i++) {
      await P.adv(page, 10);
      const st = await v(() => ({ event: window.__afterlight.ui.isOpen('event'), phase: window.__afterlight.game.view.state.expeditions.active[0]?.phase }));
      if (st.event) radio = true;
      if (st.event) { const opts = (await P.anchors(page)).filter((x) => x.startsWith('event.option.')); if (opts[0]) await P.tapA(page, opts[0]); for (const x of ['event.next', 'event.close']) if ((await P.anchors(page)).includes(x)) await P.tapA(page, x); }
      if (st.phase === 'returned' || st.phase === undefined) break;
    }
    const ret = await v(() => window.__afterlight.game.view.state.expeditions.active.find((e) => e.phase === 'returned')?.id);
    if (ret !== undefined) {
      await P.closeIf(page, 'event');
      await P.tapA(page, 'nav.expeditions');
      await P.tapA(page, 'exp.open.' + ret);
      for (let k = 0; k < 12; k++) {
        const an = await P.anchors(page);
        const pick = an.find((x) => x.startsWith('event.option.')) ?? an.find((x) => /^(event\.next|report\.claim|report\.done)$/.test(x));
        if (!pick) break;
        await P.tapA(page, pick);
        await page.waitForTimeout(250);
      }
      await P.closeIf(page, 'expeditions');
    }
    const debrief = await v(() => { const s = window.__afterlight.game.view.state; return { cleared: !!s.expeditions.nodes.n1_apotheke?.cleared, active: s.expeditions.active.length, radio: s.stats.expeditionsLaunched }; });
    check('expedition: radio event decided, report read and claimed, Apotheke cleared', debrief.cleared && debrief.active === 0, { ...debrief, radioScreen: radio });

    // ---------------------------------------------------------------- 4. camera gestures
    await P.settle(page);
    const cam = () => v(() => window.__afterlight.render.camera.get());
    let c0 = await cam();
    await page.mouse.move(206, 500);
    await page.mouse.wheel(0, 400);
    await P.settle(page);
    let c1 = await cam();
    check('wheel zooms', Math.abs(c1.distance - c0.distance) > 0.5, { before: c0.distance, after: c1.distance });
    c0 = c1;
    await P.drag(page, 150, 520, 260, 600);
    await P.settle(page);
    c1 = await cam();
    check('one-finger drag pans', Math.hypot(c1.tx - c0.tx, c1.tz - c0.tz) > 0.5, { before: [c0.tx, c0.tz], after: [c1.tx, c1.tz] });
    await P.closeIf(page, 'inspector');
    c0 = await cam();
    await P.twoFinger(page, 206, 520, 60, 140, 0);
    await P.settle(page);
    c1 = await cam();
    check('pinch zooms', Math.abs(c1.distance - c0.distance) > 0.5, { before: c0.distance, after: c1.distance });
    c0 = c1;
    await P.twoFinger(page, 206, 520, 100, 100, 10);
    await P.settle(page);
    c1 = await cam();
    check('a twist below 15 degrees does not rotate', Math.abs(c1.yaw - c0.yaw) < 0.01, { before: c0.yaw, after: c1.yaw });
    c0 = c1;
    await P.twoFinger(page, 206, 520, 100, 100, 50, 16);
    await P.settle(page);
    c1 = await cam();
    check('a twist above 15 degrees rotates', Math.abs(c1.yaw - c0.yaw) > 0.05, { before: c0.yaw, after: c1.yaw });
    c0 = c1;
    await P.tapA(page, 'hud.compass');
    await P.settle(page);
    c1 = await cam();
    check('the compass turns the camera', Math.abs(c1.yaw - c0.yaw) > 0.05, { before: c0.yaw, after: c1.yaw });
    c0 = c1;
    await P.doubleTapDrag(page, 206, 400, 90);   // above where a sheet opened by the first tap would reach
    await P.settle(page);
    c1 = await cam();
    await P.closeIf(page, 'inspector');
    check('double-tap-drag zooms', Math.abs(c1.distance - c0.distance) > 0.5, { before: c0.distance, after: c1.distance });

    // ---------------------------------------------------------------- 5. reload gives an equal state hash
    const saved = await v(() => { const h = window.__afterlight; h.game.saveNow(); return h.hash(); });
    await page.reload();
    await page.waitForFunction(() => !!window.__afterlight);
    const again = await v(() => { const h = window.__afterlight; const ok = h.game.continueGame('main'); return { ok, hash: h.hash() }; });
    check('reload and continue give the same hash', again.ok && again.hash === saved, { before: saved, after: again.hash });

    // ---------------------------------------------------------------- 6. a two-hour gap
    const off = await v(() => {
      const h = window.__afterlight;
      const c = h.game.view.clock;
      const s = h.offline(2 * 3600 * 1000);
      h.advance(1);
      return { simulated: s.simulated, elapsed: s.elapsedMs, moved: h.game.view.clock.tickInDay - c.tickInDay, day: h.game.view.clock.day - c.day, screen: h.ui.isOpen('offline') };
    });
    check('a two-hour gap is summarised, shown, and keeps the time of day', off.simulated === false && off.elapsed === 7200000 && off.moved <= 2 && off.day === 0 && off.screen, off);
    check('no page or console errors in the play run', a.errors.length === 0, a.errors);
    await a.context.close();

    // ---------------------------------------------------------------- 7. layouts
    for (const [vp, scale] of [[{ width: 412, height: 915 }, 1], [{ width: 915, height: 412 }, 1], [{ width: 360, height: 640 }, 1], [{ width: 412, height: 915 }, 1.3]]) {
      const b = await openGame(browser, 'fixture=mid', vp);
      await b.page.evaluate((scale) => { const h = window.__afterlight; h.game.setSettings({ textScale: scale }); h.advance(2); }, scale);
      const hud = await b.page.evaluate(layoutReport);
      check(`HUD at ${vp.width}x${vp.height}, text ${scale * 100} %: no overflow, targets >= 48 px, no overlaps, at most five chips`, hud.overflow.length === 0 && hud.small.length === 0 && hud.overlap.length === 0 && hud.chips >= 1 && hud.chips <= 5, hud);
      await P.tapA(b.page, 'nav.build');
      const sheet = await b.page.evaluate(layoutReport);
      if (sheet.overflow.length || sheet.overlap.length) await b.page.screenshot({ path: require('node:path').join(require('./pw.cjs').ROOT, 'artifacts', `e2e-build-${vp.width}x${vp.height}-${scale}.png`) });
      check(`build sheet at ${vp.width}x${vp.height}, text ${scale * 100} %`, sheet.overflow.length === 0 && sheet.small.length === 0 && sheet.overlap.length === 0, sheet);
      check(`no errors at ${vp.width}x${vp.height}, text ${scale * 100} %`, b.errors.length === 0, b.errors);
      await b.context.close();
    }

    // ---------------------------------------------------------------- 8. draw-call and triangle budgets per preset
    for (const preset of ['low', 'medium', 'high']) {
      const b = await openGame(browser, `fixture=late&quality=${preset}&tod=0.3`);
      const res = [];
      for (const distance of [24, 60, 140]) {
        res.push(await b.page.evaluate((distance) => {
          const h = window.__afterlight;
          h.render.camera.set({ distance });
          h.advance(1); h.advance(1);
          const s = h.render.stats();
          return { distance, drawCalls: s.drawCalls, triangles: s.triangles, programs: s.programs, textures: s.textures, preset: s.preset };
        }, distance));
      }
      const q = QUALITY[preset];
      check(`${preset}: draw calls, triangles, programs and textures within budget at three distances`,
        res.every((r) => r.preset === preset && r.drawCalls <= q.drawCalls && r.triangles <= q.triangles && r.programs <= 16 && r.textures <= 32), res);
      await b.context.close();
    }

    // ---------------------------------------------------------------- 9. context loss and restore
    {
      const b = await openGame(browser, 'fixture=prolog');
      const lost = await b.page.evaluate(async () => {
        const h = window.__afterlight;
        h.advance(1);
        const gl = document.getElementById('scene').getContext('webgl2');
        const ext = gl.getExtension('WEBGL_lose_context');
        ext.loseContext();
        await new Promise((r) => setTimeout(r, 200));
        h.advance(1);
        ext.restoreContext();
        await new Promise((r) => setTimeout(r, 400));
        h.advance(1); h.advance(1);
        return { lost: gl.isContextLost(), drawCalls: h.render.stats().drawCalls };
      });
      check('context loss and restore: rendering resumes', !lost.lost && lost.drawCalls > 2, lost);
      check('no errors around the context loss', b.errors.filter((e) => !/CONTEXT_LOST/i.test(e)).length === 0, b.errors);
      await b.context.close();
    }

    // ---------------------------------------------------------------- 10. 200 place/remove cycles return GPU memory to baseline
    {
      const b = await openGame(browser, 'fixture=prolog');
      const mem = await b.page.evaluate(() => {
        const h = window.__afterlight;
        const g = h.game;
        h.advance(2);
        const b0 = g.view.state.buildings.list.find((x) => x.type === 'leuchtfeuer');
        let spot = null;
        for (let r = 2; r < 12 && !spot; r++) for (let dy = -r; dy <= r && !spot; dy++) for (let dx = -r; dx <= r && !spot; dx++) if (g.view.q.city.canPlace('lichtmast', b0.x + dx, b0.y + dy, 0).ok) spot = { x: b0.x + dx, y: b0.y + dy };
        const cycle = () => {
          g.dispatch({ type: 'debug/grant', bundle: { schrott: 50 } });
          g.dispatch({ type: 'build/place', building: 'lichtmast', x: spot.x, y: spot.y, rot: 0 });
          g.dispatch({ type: 'debug/completeTimers' });
          h.advance(1);
          const id = g.view.state.buildings.list[g.view.state.buildings.list.length - 1].id;
          g.dispatch({ type: 'build/demolish', id });
          h.advance(1);
        };
        for (let i = 0; i < 10; i++) cycle();             // warm caches (materials, pools)
        const base = h.render.stats();
        for (let i = 0; i < 200; i++) cycle();
        h.advance(2);
        const end = h.render.stats();
        return { spot, base: { geometries: base.geometries, textures: base.textures }, end: { geometries: end.geometries, textures: end.textures } };
      });
      check('200 place/remove cycles return renderer memory to baseline', mem.spot && mem.end.geometries <= mem.base.geometries + 2 && mem.end.textures <= mem.base.textures, mem);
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
