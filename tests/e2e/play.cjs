// Real-input helpers for the e2e run (ARCHITECTURE 19): taps on anchors and on world objects, CDP touch gestures,
// and the steps of the prologue as a player does them. Time moves only through the test hook (advance).
'use strict';

async function adv(page, ticks) { await page.evaluate((t) => window.__afterlight.advance(t), ticks); }

/** Visible anchors (non-zero box). */
async function anchors(page) {
  return page.evaluate(() => [...document.querySelectorAll('[data-anchor]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }).map((e) => e.getAttribute('data-anchor')));
}

/** Touch tap on an anchor (retries while a sheet animates in), then one tick. */
async function tapA(page, id) {
  for (let i = 0; ; i++) {
    try { await page.locator(`[data-anchor="${id}"]`).first().tap({ timeout: 4000 }); break; } catch (e) { if (i >= 2) throw e; await page.waitForTimeout(200); }
  }
  await adv(page, 1);
}

async function tapXY(page, x, y) { await page.touchscreen.tap(x, y); await adv(page, 1); }

/** One-finger drag through CDP touch events. */
async function drag(page, x0, y0, x1, y1, steps = 8) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
  for (let i = 1; i <= steps; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** Two-finger gesture around (cx, cy): spread from r0 to r1 px while turning by `turnDeg`. */
async function twoFinger(page, cx, cy, r0, r1, turnDeg, steps = 10) {
  const cdp = await page.context().newCDPSession(page);
  const pts = (r, a) => [{ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), id: 1 }, { x: cx - r * Math.cos(a), y: cy - r * Math.sin(a), id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(r0, 0) });
  for (let i = 1; i <= steps; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(r0 + ((r1 - r0) * i) / steps, ((turnDeg * Math.PI) / 180) * (i / steps)) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** Double tap and drag (one-finger zoom), dispatched as touch pointer events in one go: under SwiftShader every CDP
 *  input waits for a slow frame, which stretches a real double tap past its 300 ms window. */
async function doubleTapDrag(page, x, y, dy) {
  await page.evaluate(({ x, y, dy }) => {
    const c = document.getElementById('scene');
    const ev = (type, py) => c.dispatchEvent(new PointerEvent(type, { pointerId: 41, pointerType: 'touch', isPrimary: true, clientX: x, clientY: py, bubbles: true, cancelable: true, buttons: type === 'pointerup' ? 0 : 1 }));
    ev('pointerdown', y); ev('pointerup', y);
    ev('pointerdown', y);
    for (let i = 1; i <= 8; i++) ev('pointermove', y + (dy * i) / 8);
    ev('pointerup', y + dy);
  }, { x, y, dy });
}

/** Waits until camera flights and inertia have come to rest (they run in real time, also in test mode). */
async function settle(page) {
  let prev = '';
  for (let i = 0; i < 40; i++) {
    const c = await page.evaluate(() => JSON.stringify(window.__afterlight.render.camera.get(), (_k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)));
    if (c === prev) return;
    prev = c;
    await page.waitForTimeout(120);
  }
}

/** Screen point whose pick() equals `want`, sampled around the world rect, not covered by UI. */
async function findOnScreen(page, want, cx, cy, w = 1, hgt = 1) {
  await settle(page);
  return page.evaluate(({ want, cx, cy, w, hgt }) => {
    const h = window.__afterlight;
    const same = (a) => a && a.k === want.k && Object.keys(want).every((k) => a[k] === want[k]);
    for (let r = 0; r <= 1.6; r += 0.2) for (let a = 0; a < 6.28; a += 0.5) for (const yy of [0, 0.5, 1, 2, 4]) {
      const p = h.render.project(cx + w / 2 + Math.cos(a) * r, yy, cy + hgt / 2 + Math.sin(a) * r);
      if (!p.visible || p.x < 10 || p.y < 10 || p.x > innerWidth - 10 || p.y > innerHeight - 10) continue;
      const el = document.elementFromPoint(p.x, p.y);
      if (el && el.id !== 'scene') continue;
      if (same(h.render.pick(p.x, p.y))) return { x: p.x, y: p.y };
    }
    return null;
  }, { want, cx, cy, w, hgt });
}

async function tapThing(page, want, cx, cy, w, hgt) {
  const p = await findOnScreen(page, want, cx, cy, w, hgt);
  if (!p) return false;
  await tapXY(page, p.x, p.y);
  return true;
}

async function closeIf(page, id) {
  if (await page.evaluate((id) => window.__afterlight.ui.isOpen(id), id)) { await page.evaluate((id) => window.__afterlight.ui.close(id), id); await adv(page, 1); }
}

/** Taps through a dialogue (next / ok / first choice). */
async function dialogueThrough(page, max = 30) {
  for (let i = 0; i < max; i++) {
    const a = await anchors(page);
    const next = a.find((x) => /^dialogue\.(next|close|choice\.\d+|ok)$/.test(x)) ?? a.find((x) => x.startsWith('dialogue.'));
    if (!next) return i;
    await tapA(page, next);
  }
  return max;
}

/** Title -> Neues Spiel -> start -> fire colour -> one camera drag: the first two prologue steps. */
async function startNewGame(page) {
  await adv(page, 1);
  await tapA(page, 'title.new');
  await tapA(page, 'newgame.start');
  await adv(page, 8);
  await (await page.$('[data-anchor="prompt.accent"] > *')).tap();
  await adv(page, 1);
  await tapA(page, 'prompt.accent.ok');
  await adv(page, 4);
  await drag(page, 200, 600, 260, 520);
  await adv(page, 4);
  await closeIf(page, 'inspector');                  // a SwiftShader stall during the drag can read as a long press
}

/** Lit rubble cells whose centre is tappable on screen, nearest to the Leuchtfeuer first. */
async function rubbleOnScreen(page) {
  await settle(page);
  return page.evaluate(() => {
    const h = window.__afterlight; const v = h.game.view;
    const b = v.state.buildings.list.find((x) => x.type === 'leuchtfeuer');
    const out = [];
    for (let y = b.y - 10; y <= b.y + 12; y++) for (let x = b.x - 10; x <= b.x + 12; x++) {
      if (!v.q.city.rubbleAt(x, y) || v.q.light.levelAt(x, y) < 1) continue;
      const p = h.render.project(x + 0.5, 0, y + 0.5);
      if (!p.visible || p.x < 20 || p.y < 20 || p.x > innerWidth - 20 || p.y > innerHeight - 20) continue;
      const hit = h.render.pick(p.x, p.y);
      if (!hit || hit.k !== 'cell' || hit.x !== x || hit.y !== y) continue;
      const el = document.elementFromPoint(p.x, p.y);
      if (el && el.id !== 'scene') continue;
      out.push({ x, y, sx: p.x, sy: p.y, d: Math.hypot(x - b.x, y - b.y) });
    }
    return out.sort((a, c) => a.d - c.d);
  });
}

/** Clears n rubble cells by tapping them (»Zeig mir« recentres the camera when none is on screen). */
async function clearRubble(page, n) {
  for (let i = 0, guard = 0; i < n && guard < 4 * n; guard++) {
    await closeIf(page, 'inspector');
    let rub = await rubbleOnScreen(page);
    for (let k = 0; k < 3 && !rub.length; k++) { await tapA(page, 'coach.show'); await adv(page, 4); rub = await rubbleOnScreen(page); }
    if (!rub.length) throw new Error('no rubble on screen');
    const before = await page.evaluate(() => window.__afterlight.game.view.state.stats.rubbleCleared || 0);
    await tapXY(page, rub[0].sx, rub[0].sy);
    await adv(page, 4);
    const after = await page.evaluate(() => window.__afterlight.game.view.state.stats.rubbleCleared || 0);
    await closeIf(page, 'inspector');
    if (after > before) i += 1;
  }
}

/** Opens the build sheet (on the right tab), picks the card and confirms with the fixed bar. Returns true when placed. */
async function place(page, building) {
  if (!(await page.evaluate(() => window.__afterlight.ui.isOpen('build')))) await tapA(page, 'nav.build');
  if (!(await page.$(`[data-anchor="build.card.${building}"]`))) {
    const label = await page.evaluate((b) => window.__afterlight.game.view.content.strings['cat.' + window.__afterlight.game.view.content.buildings[b].category], building);
    await page.locator('.hud-build__tabs button').filter({ hasText: label }).first().tap();
    await adv(page, 1);
  }
  await tapA(page, 'build.card.' + building);
  await settle(page);
  const disabled = await page.$eval('[data-anchor="placement.confirm"]', (e) => e.disabled || e.getAttribute('aria-disabled') === 'true').catch(() => true);
  if (!disabled) await tapA(page, 'placement.confirm');
  await adv(page, 2);
  await closeIf(page, 'placement');
  await closeIf(page, 'build');
  return !disabled;
}

const tutStep = (page) => page.evaluate(() => window.__afterlight.game.view.state.story.tutorial.step);

/** From a fresh game to the launched first expedition (steps farbe .. aufbruch) with real taps. */
async function playToAufbruch(page) {
  await startNewGame(page);
  await tapA(page, 'coach.show'); await adv(page, 8);
  await clearRubble(page, 3);
  if (!(await place(page, 'lichtmast'))) throw new Error('Lichtmast not placeable');
  await adv(page, 80);
  await tapA(page, 'coach.show'); await adv(page, 8);
  const echo = await page.evaluate(() => window.__afterlight.game.view.state.pickups.list.find((p) => p.kind === 'echo' && window.__afterlight.game.view.q.light.exploredAt(p.x, p.y)));
  if (!echo || !(await tapThing(page, { k: 'pickup', id: echo.id }, echo.x, echo.y))) throw new Error('start Echo not tappable');
  await adv(page, 4);
  await dialogueThrough(page);
  await closeIf(page, 'echo');
  await tapA(page, 'coach.show'); await adv(page, 8);
  if (!(await place(page, 'bergungshof'))) throw new Error('Bergungshof not placeable');
  for (let i = 0; i < 40 && (await tutStep(page)) === 'halde'; i++) await adv(page, 20);
  await dialogueThrough(page);
  await tapA(page, 'nav.expeditions');
  await tapA(page, 'exp.node.n1_apotheke');
  await tapA(page, 'exp.plan');
  await tapA(page, 'team.launch');
  await adv(page, 2);
  for (const id of ['team', 'expeditions']) await closeIf(page, id);
}

module.exports = { adv, anchors, tapA, tapXY, drag, twoFinger, doubleTapDrag, settle, findOnScreen, tapThing, closeIf, dialogueThrough, startNewGame, rubbleOnScreen, clearRubble, place, playToAufbruch, tutStep };
