// HUD entry (ARCHITECTURE 13.5, 15.4): registers the HUD, build menu, placement, inspector, sheets and dialogue, wires world input,
// automatic opening and event toasts. ui/hud never imports ui/screens; screens are opened by id.
import './hud.css';
import type { SimEvent } from '../../core/events';
import type { PickResult } from '../../core/ports';
import { t } from '../../core/strings';
import { registerIcons } from '../kit';
import type { FocusTarget, UiPort } from '../kit';
import { registerBuild } from './build';
import { HUD_ICONS } from './icons';
import { registerInspector } from './inspector';
import { registerPanels } from './panels';
import type { Hud, PlaceRequest } from './shared';
import { registerDialogue } from './talk';
import { registerTop } from './top';

export function registerHud(ui: UiPort): void {
  const { game, render, audio, platform } = ui.deps;
  registerIcons(HUD_ICONS);

  const hud: Hud = {
    ui, game, render, audio, platform,
    place: null,
    startPlacement(req: PlaceRequest) {
      if (game.mode !== 'game') return;
      if (hud.sweep.active) hud.setSweep(false);
      hud.place = req;
      ui.close('inspector');
      ui.open('placement');
    },
    sweep: { active: false, cleared: 0 },
    setSweep() { /* replaced by registerBuild */ },
    inspect() { /* replaced by registerInspector */ },
    compact: () => document.documentElement.clientWidth < 400 || (game.settings.textScale > 1.1 && document.documentElement.clientWidth < 480),
  };

  registerTop(hud);
  registerBuild(hud);
  registerInspector(hud);
  registerPanels(hud);
  registerDialogue(hud);

  // ---- automatic opening (13.5)
  const sync = (): void => {
    const playing = game.mode === 'game';
    ui.setHudVisible(playing);
    if (playing) { ui.close('title'); ui.close('newgame'); return; }
    if (hud.sweep.active) hud.setSweep(false);
    for (const id of ['placement', 'build', 'inspector', 'resource', 'storage', 'energy', 'goals', 'buildqueue', 'megaproject', 'district', 'dialogue'] as const) ui.close(id);
    ui.open('title');
  };
  // a new, loaded or restarted city replays its opening events in the first host steps: no toasts or panels for those
  // CONTRACT-GAP: events of the opening steps of a new city are not marked as such; a short settle window mutes them
  let settleUntil = 0;
  const settling = (): boolean => Date.now() < settleUntil;
  game.app.on('app/simReplaced', () => { hud.place = null; settleUntil = Date.now() + 1500; sync(); });
  game.app.on('app/offline', (ev) => {
    const s = ev.summary;
    const empty = !s.simulated && s.finishedJobs === 0 && s.reportsWaiting === 0 && s.expeditionsClaimed === 0 && s.arrivals === 0 && s.wissenToQueue === 0 && Object.values(s.ruecklage).every((n) => !n);
    if (!empty && game.mode === 'game') ui.open('offline', { summary: s });
  });

  const toast = (text: string, kind: 'info' | 'good' | 'warn' = 'info', icon?: string, focus?: FocusTarget): void => {
    if (game.mode !== 'game' || settling()) return;
    ui.toast(text, { kind, ...(icon ? { icon } : {}), ...(focus ? { focus } : {}) });
  };
  const bName = (id: number): string => {
    const b = game.view.derived.buildingIndex.get(id);
    return b ? t('building.' + b.type + '.name') : '';
  };
  game.events.onAny((ev: SimEvent) => {
    if (game.mode !== 'game') return;
    switch (ev.type) {
      case 'story/chapter': ui.open('chapter', { chapter: ev.chapter, phase: 'intro' }); break;
      case 'story/chapterComplete': ui.open('chapter', { chapter: ev.chapter, phase: 'outro' }); break;
      case 'story/assembly': ui.open('assembly'); break;
      case 'story/assemblyReady': toast(t('hud.toast.assemblyReady'), 'good', 'seat', { k: 'building', id: 'leuchtfeuer' }); break;
      case 'district/opened': toast(t('hud.toast.district', { name: t('district.' + ev.id + '.name') }), 'good', 'district'); if (!settling()) ui.open('district', { id: ev.id }); break;
      case 'district/altfeuer': toast(t('hud.toast.altfeuer', { name: t('district.' + ev.id + '.name') }), 'good', 'flame', { k: 'district', id: ev.id }); break;
      case 'building/completed': if (ev.level > 1) toast(t('hud.toast.upgraded', { name: bName(ev.id), n: ev.level }), 'good', 'up'); break;
      case 'unlock/building': toast(t('hud.toast.unlock', { name: t('building.' + ev.id + '.name') }), 'good', 'build', { k: 'building', id: ev.id }); break;
      case 'research/completed': toast(t('hud.toast.research', { name: t('research.' + ev.id + '.name') }), 'good', 'flask'); break;
      case 'echo/found': toast(t('hud.toast.echo'), 'good', 'book', { k: 'screen', id: 'wachbuch' }); break;
      case 'specialist/joined': toast(t('hud.toast.specialist', { name: t('spec.' + ev.id + '.name') }), 'good', 'person', { k: 'screen', id: 'specialists' }); break;
      case 'rank/up': toast(t('hud.toast.rank', { n: ev.rank }), 'good', 'star'); break;
      case 'achievement/unlocked': toast(t('hud.toast.achievement', { name: t('ach.' + ev.id + '.name') }), 'good', 'star'); break;
      case 'megaproject/stage': toast(t('hud.toast.megaStage', { name: t('mega.' + ev.id + '.name'), n: ev.stage }), 'good', 'wunder', { k: 'megaproject', id: ev.id }); break;
      case 'megaproject/deed': toast(t('hud.toast.deed', { name: t('mega.' + ev.id + '.name') }), 'good', 'star'); break;
      case 'landmark/restored': toast(t('hud.toast.landmark', { name: t('landmark.' + ev.id + '.name') }), 'good', 'landmark'); break;
      case 'ruin/preserved': toast(t('hud.toast.preserved'), 'good', 'ruin'); break;
      case 'pop/arrived': if (ev.n > 0) toast(t(ev.n === 1 ? 'hud.toast.arrived.1' : 'hud.toast.arrived', { n: ev.n }), 'good', 'people'); break;
      case 'light/shortage': if (ev.active) toast(t('hud.toast.shortage'), 'warn', 'energy', { k: 'screen', id: 'energy' }); break;
      case 'light/forecast': if (!ev.ok) toast(t('hud.toast.forecastBad'), 'warn', 'moon', { k: 'screen', id: 'energy' }); break;
      case 'flood/forecast': toast(t('hud.toast.flood'), 'warn', 'wave', { k: 'screen', id: 'energy' }); break;
      case 'weather/changed': if (ev.today === 'sturm') toast(t('hud.toast.storm'), 'warn', 'storm'); break;
      case 'quelle/tended': if (ev.first) toast(t(ev.mode === 'lichtquell' ? 'hud.toast.sealed' : 'hud.toast.bedded'), 'good', 'quelle'); break;
      case 'expedition/eventPending': if (ev.via === 'funk') toast(t('hud.toast.radio'), 'info', 'radio', { k: 'screen', id: 'expeditions' }); break;
      case 'expedition/returned': if (ev.reportPending) toast(t('hud.toast.returned'), 'info', 'scroll'); break;
      case 'unlock/feature': if (ev.id === 'funken' || ev.id === 'research' || ev.id === 'expeditions' || ev.id === 'forecast') toast(t('hud.toast.feature.' + ev.id), 'good', 'spark'); break;
      default: break;
    }
  });

  // ---- world input: tap inspects, long press too; the first camera gesture is an onboarding fact
  render.onTap((hit: PickResult) => {
    if (game.mode !== 'game' || hud.sweep.active || ui.isOpen('placement')) return;
    hud.inspect(hit);
  });
  render.onLongPress((hit: PickResult) => {
    if (game.mode !== 'game' || hud.sweep.active) return;
    hud.inspect(hit);
  });
  render.onCameraGesture(() => {
    if (game.mode === 'game' && !game.view.state.flags.ui_camera_moved) game.dispatch({ type: 'ui/note', id: 'camera_moved' });
  });

  ui.open('hud');
  // registerScreens runs after registerHud in boot.ts: the boot-time open of `title` waits one microtask (13.5)
  queueMicrotask(sync);
}
