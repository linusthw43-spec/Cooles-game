// HUD entry (ARCHITECTURE 15.4). Foundation stub with the final signature: resource chips, the five-destination
// navigation, a build list and the fixed placement bar. Owner: ui-hud-build replaces the internals.
import './hud.css';
import { fmtNum, t } from '../../core/strings';
import type { BuildingId, ResourceId, UiScreenId } from '../../core/ids';
import type { Rot } from '../../core/types';
import { Button, Chip, CostRow, Icon, Scope, Sheet, h, keyedList, onTap } from '../kit';
import type { UiPort } from '../kit';

const NAV: { id: UiScreenId; icon: string; label: string }[] = [
  { id: 'build', icon: 'build', label: 'hud.nav.build' },
  { id: 'expeditions', icon: 'map', label: 'hud.nav.expeditions' },
  { id: 'research', icon: 'flask', label: 'hud.nav.research' },
  { id: 'stadt', icon: 'city', label: 'hud.nav.stadt' },
  { id: 'wachbuch', icon: 'book', label: 'hud.nav.wachbuch' },
];

export function registerHud(ui: UiPort): void {
  const { game, render } = ui.deps;
  let placing: BuildingId | null = null;

  const openOrSoon = (id: UiScreenId): void => {
    ui.open(id);
    if (!ui.isOpen(id)) ui.toast(t('hud.soon'));
  };

  ui.register({
    id: 'hud', layer: 'hud',
    create() {
      const scope = new Scope();
      const chips = h('div.hud-chips', { 'data-anchor': 'hud.chips' });
      const shown = (): ResourceId[] => {
        const ids = game.view.q.economy.hudResources().slice(0, 3);
        return ids.length ? ids : ['schrott'];
      };
      keyedList(chips, scope, shown, (id) => id, (id, s) => {
        const chip = Chip(s, { icon: 'res.' + id, text: () => fmtNum(Math.floor(game.view.state.res[id])), onTap: () => openOrSoon('storage') });
        chip.dataset.anchor = 'hud.res.' + id;
        return chip;
      });
      const energy = Chip(scope, {
        icon: 'energy',
        text: () => { const e = game.view.q.light.energy(); return fmtNum(Math.round(e.stored)) + ' ' + t('unit.energy'); },
        tone: () => (game.view.q.light.energy().shortage ? 'warn' : 'normal'),
        onTap: () => openOrSoon('energy'),
      });
      energy.dataset.anchor = 'hud.energy';
      const funken = Chip(scope, { icon: 'res.funken', text: () => fmtNum(Math.floor(game.view.state.res.funken)) });
      funken.dataset.anchor = 'hud.funken';
      const row = h('div.hud-chips', null, chips, energy, funken);
      chips.style.display = 'contents';
      const pill = h('div.hud-pill', { 'data-anchor': 'hud.goals' });
      scope.bind(() => `${t('hud.day', { n: game.view.clock.day + 1 })} · ${t('phase.' + game.view.clock.phase)} · ${t('hud.residents', { n: game.view.state.pop.residents })}`, (v) => { pill.textContent = v; });
      const nav = h('nav.hud-nav', null, NAV.map((n) => {
        const b = h('button.hud-nav__btn', { type: 'button', 'data-anchor': 'nav.' + n.id }, Icon(n.icon, 22), h('span', null, t(n.label)));
        onTap(b, () => openOrSoon(n.id));
        return b;
      }));
      return { el: h('div.hud-root', null, h('div.hud-top', null, row, pill), nav), scope };
    },
  });

  ui.register({
    id: 'build', layer: 'sheet',
    create() {
      const scope = new Scope();
      const grid = h('div.hud-build');
      keyedList(grid, scope, () => game.view.q.city.buildList().filter((e) => e.unlocked && game.view.content.buildings[e.id].placement !== 'fixed'), (e) => e.id, (e, s) => {
        const card = h('button.hud-card', { type: 'button', 'data-anchor': 'build.card.' + e.id }, h('span.hud-card__name', null, t('building.' + e.id + '.name')), CostRow(s, () => game.view.q.city.buildCost(e.id)));
        s.bind(() => game.view.q.city.buildList().find((x) => x.id === e.id)?.affordable ?? false, (ok) => { card.classList.toggle('is-poor', !ok); });
        onTap(card, () => { placing = e.id; ui.open('placement'); });
        return card;
      });
      return { el: Sheet({ title: t('hud.build.title'), onClose: () => ui.close('build') }, grid), scope };
    },
  });

  ui.register({
    id: 'placement', layer: 'sheet',
    create() {
      const scope = new Scope();
      const building = placing ?? 'lichtmast';
      const info = h('div.hud-place__info');
      const check = (x: number, y: number, rot: Rot) => game.view.q.city.canPlace(building, x, y, rot);
      const describe = (): void => {
        const c = render.placement.cell();
        const afford = game.can({ type: 'build/place', building, x: c.x, y: c.y, rot: c.rot });
        const reason = !c.check.ok ? c.check.reason : !afford.ok ? afford.reason : undefined;
        info.textContent = reason ? t('reason.' + reason) : t('hud.placement.hint');
        info.classList.toggle('is-bad', !!reason);
      };
      const end = (): void => { render.placement.end(); ui.close('placement'); };
      scope.add(render.placement.onChange(() => {
        describe();
        if (game.mode === 'game') game.dispatch({ type: 'ui/note', id: 'placement_moved' });
      }));
      scope.add(() => render.placement.end());
      scope.bind(() => Math.floor(game.view.state.res.schrott), describe);
      const bar = h('div.hud-place__bar', null,
        Button(scope, {
          label: t('btn.confirm'), kind: 'primary', anchor: 'placement.confirm',
          disabled: () => { const c = render.placement.cell(); return !game.can({ type: 'build/place', building, x: c.x, y: c.y, rot: c.rot }).ok; },
          onTap: () => {
            const c = render.placement.cell();
            const res = game.dispatch({ type: 'build/place', building, x: c.x, y: c.y, rot: c.rot });
            if (!res.ok) { ui.toast(t('reason.' + res.reason), { kind: 'warn' }); return; }
            ui.toast(t('hud.toast.placed', { name: t('building.' + building + '.name') }), { kind: 'good' });
            const def = game.view.content.buildings[building];
            const step = c.rot % 2 === 0 ? def.size[0] : def.size[1];
            render.placement.moveTo(c.x + step, c.y);              // repeat-place: one footprint further
          },
        }),
        Button(scope, { label: t('btn.rotate'), icon: 'rotate', anchor: 'placement.rotate', onTap: () => render.placement.rotate() }),
        Button(scope, { label: t('btn.cancel'), kind: 'ghost', anchor: 'placement.cancel', onTap: end }),
      );
      const el = Sheet({ title: t('building.' + building + '.name'), detent: 'peek' }, h('div.hud-place', null, info, bar));
      // begin after the sheet is attached so the reticle is centred in the free area
      queueMicrotask(() => { render.placement.begin({ building, level: 1, rot: 0 }, check); describe(); });
      return { el, scope, onBack: () => { end(); return true; } };
    },
  });

  // ---- automatic opening (13.5) and world input
  const sync = (): void => {
    const playing = game.mode === 'game';
    ui.setHudVisible(playing);
    if (playing) { ui.close('title'); ui.close('newgame'); } else { ui.close('placement'); ui.close('build'); ui.open('title'); }
  };
  game.app.on('app/simReplaced', sync);
  render.onTap((hit) => {
    if (game.mode !== 'game') return;
    render.select(hit.k === 'cell' ? null : hit);
    if (hit.k === 'building') {
      const b = game.view.state.buildings.list.find((x) => x.id === hit.id);
      if (b) ui.toast(t('building.' + b.type + '.name'));
    }
  });
  render.onCameraGesture(() => {
    if (game.mode === 'game' && !game.view.state.flags.ui_camera_moved) game.dispatch({ type: 'ui/note', id: 'camera_moved' });
  });
  ui.open('hud');
  // registerScreens runs after registerHud in src/main.ts; the boot-time open of `title` therefore waits one microtask.
  queueMicrotask(sync);
}
