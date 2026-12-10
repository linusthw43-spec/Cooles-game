// What the city sounds like right now (ARCHITECTURE 16): derives the composer inputs from a SimView and the camera,
// and maps sim events to sound effects. Pure; the engine and index.ts own all timing and state.
import { MAP_H, MAP_W, PHASE_START, DAY_TICKS } from '../core/constants';
import type { CameraState, SfxId } from '../core/ports';
import type { SimEvent } from '../core/events';
import type { SimView } from '../core/sim';
import { defaultContext, tierOf } from './composer';
import type { ComposerContext, Scene } from './composer';

export interface MusicState { tier: 0 | 1 | 2 | 3; night01: number; ctx: ComposerContext; kiVoice: boolean }

const RAMP = 120;                    // ticks of dusk / dawn ramp at the edges of the night

/** 0 by day, 1 at night, ramps through dusk and dawn; the day clock only (never the raw tick). */
export function nightOf(tickInDay: number): number {
  const t = ((tickInDay % DAY_TICKS) + DAY_TICKS) % DAY_TICKS;
  if (t < PHASE_START.daemmerung) return 0;
  if (t < PHASE_START.nacht) return (t - PHASE_START.daemmerung) / RAMP;
  if (t < PHASE_START.morgengrauen) return 1;
  return Math.max(0, 1 - (t - PHASE_START.morgengrauen) / RAMP);
}

// CONTRACT-GAP: the host passes a constant litShareOnScreen (0.5); the darkness is sampled here from the camera disc instead.
/** Share of unlit cells and mean greenery in a disc around the camera target whose radius follows the zoom. */
export function sampleView(view: SimView, cam: CameraState, out: { unlit: number; green: number }): void {
  const level = view.derived.light.level;
  const gruen = view.derived.aura.gruen;
  const r = Math.max(4, Math.min(40, cam.distance * 0.32));
  const step = Math.max(1, Math.floor(r / 6));
  let n = 0, dark = 0, green = 0;
  for (let dy = -r; dy <= r; dy += step) {
    for (let dx = -r; dx <= r; dx += step) {
      if (dx * dx + dy * dy > r * r) continue;
      const x = Math.floor(cam.tx + dx), y = Math.floor(cam.tz + dy);
      n++;
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) { dark++; continue; }
      const i = y * MAP_W + x;
      if (level[i] === 0) dark++;
      else if (gruen[i] > 0) green += Math.min(1, gruen[i] / 3);
    }
  }
  out.unlit = n ? dark / n : 0;
  out.green = n ? green / n : 0;
}

export function createMusicState(): MusicState {
  return { tier: 0, night01: 0, ctx: defaultContext(), kiVoice: true };
}

/** Fills `out` from the view (allocation-free: the audio frame runs ten times a second). */
export function readMusicState(out: MusicState, view: SimView, cam: CameraState, scene: Scene): void {
  const st = view.state;
  const ending = st.story.ending;
  const epilogue = ending ? view.content.endings[ending]?.epilogue ?? null : null;
  sampleView(view, cam, SAMPLE);
  const ctx = out.ctx;
  ctx.scene = scene;
  ctx.density = Math.min(1, st.pop.residents / 600);
  ctx.darkness = SAMPLE.unlit;
  ctx.shortage = view.derived.energy.shortage;
  ctx.storm = st.light.weather.today === 'sturm' && st.districts.anker?.state === 'open' ? 1 : 0;
  ctx.dunkelstunde = !!st.light.dunkelstunde && st.light.dunkelstunde.until > st.time.tick;
  ctx.green = Math.min(1, SAMPLE.green * 2.5);
  ctx.daemmer = epilogue ? epilogue.daemmer : true;
  const noct = st.flags.nocturne ?? 0;
  const klang = st.flags.nocturne_klang ?? 0;
  ctx.nocturne = noct > 0 ? (klang === 2 ? 2 : klang === 3 ? 3 : 1) : 0;
  let konzert = false;
  const active = st.edicts.active;
  for (let i = 0; i < active.length; i++) {
    const id = active[i];
    if (!id) continue;
    const edicts = view.content.edicts;
    for (let j = 0; j < edicts.length; j++) if (edicts[j].id === id && edicts[j].look === 'konzert') konzert = true;
  }
  ctx.konzert = konzert;
  ctx.maglev = (st.megaprojects.progress.mp_schleife?.stage ?? 0) >= 3;
  out.night01 = epilogue?.night === 'window' ? (view.clock.phase === 'nacht' ? 1 : 0) : nightOf(view.clock.tickInDay);
  out.tier = tierOf(st.pop.residents);
  out.kiVoice = epilogue ? epilogue.kiVoice : true;
}
const SAMPLE = { unlit: 0, green: 0 };

export interface Reaction { id: SfxId; delay: number; variant: number; gain: number; pan: number; throttle: number }

/** The sound a sim event makes, or null. `throttle` is the minimum gap in seconds between two plays of that id. */
export function reactionOf(ev: SimEvent): Reaction | null {
  const r = (id: SfxId, o: Partial<Reaction> = {}): Reaction => ({ id, delay: o.delay ?? 0, variant: o.variant ?? 0, gain: o.gain ?? 1, pan: o.pan ?? 0, throttle: o.throttle ?? 0.08 });
  switch (ev.type) {
    case 'building/placed': return r('build.place', { throttle: 0.05 });
    case 'job/queued': return r('build.queue');
    case 'building/completed': return r(ev.level > 1 ? 'build.upgrade' : 'build.complete', { throttle: 0.3 });
    case 'building/removed': return r('build.demolish', { throttle: 0.2 });
    case 'rubble/cleared': return ev.auto ? null : r('rubble.clear', { throttle: 0.07, gain: 0.8 });
    case 'ruin/salvaged': return r('ruin.salvage', { throttle: 0.3 });
    case 'ruin/preserved': return r('ruin.preserve', { throttle: 0.3 });
    case 'landmark/stage': case 'landmark/restored': case 'megaproject/stage': return r('landmark.restore', { throttle: 1.5 });
    case 'district/altfeuer': return r('light.ignite', { throttle: 0.5 });
    case 'light/changed': return ev.from && ev.newlyLit > 0 ? r('light.ignite', { throttle: 0.6, gain: Math.min(1, 0.5 + ev.newlyLit / 40) }) : null;
    case 'light/source': return ev.mode === 'aus' || ev.mode === 'getrennt' ? r('light.fail', { throttle: 1.2 }) : null;
    case 'light/pulse': return r('light.pulse', { throttle: 1 });
    case 'light/forecast': return ev.ok ? null : r('night.warning', { throttle: 20 });
    case 'light/shortage': return ev.active ? r('night.warning', { throttle: 20 }) : null;
    case 'flood/started': return r('flood.start', { throttle: 5 });
    case 'weather/changed': return ev.today === 'sturm' ? r('storm.start', { throttle: 5 }) : null;
    case 'quelle/tended': return ev.first ? r(ev.mode === 'lichtquell' ? 'quelle.sealed' : 'quelle.bedded', { throttle: 1 }) : null;
    case 'pickup/collected': return ev.auto ? null : r('pickup', { throttle: 0.06 });
    case 'expedition/launched': return r('expedition.depart', { throttle: 1 });
    case 'expedition/eventPending': return ev.via === 'funk' ? r('expedition.funk', { throttle: 1 }) : null;
    case 'expedition/returned': return r('expedition.return', { throttle: 1 });
    case 'expedition/eventResolved': return ev.auto ? null : r('expedition.choice', { throttle: 0.2 });
    case 'research/completed': return r('research.done', { throttle: 0.5 });
    case 'echo/found': return r('echo.found', { variant: ev.index, throttle: 0.8 });
    case 'echo/read': return r('echo.open', { throttle: 0.4 });
    case 'rank/up': return r('rank.up', { throttle: 1 });
    case 'achievement/unlocked': return r('achievement', { throttle: 0.8, delay: 0.3 });
    case 'story/chapter': return r('chapter', { throttle: 3 });
    case 'funken/gained': return r('funken', { throttle: 0.25, gain: 0.7 });
    default: return null;
  }
}

/** Follow-up of a decided expedition event: the check result after the choice click. */
export function checkFollowUp(ev: SimEvent): Reaction | null {
  if (ev.type !== 'expedition/eventResolved' || ev.auto) return null;
  return { id: ev.success ? 'check.ok' : 'check.fail', delay: 0.35, variant: 0, gain: 1, pan: 0, throttle: 0.2 };
}
