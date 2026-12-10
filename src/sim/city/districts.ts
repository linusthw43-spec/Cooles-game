// sim-city: districts (sighting, opening, Altfeuer), Praegung, accents, Bezirksgewand, fixed buildings from effects and events.
import type { Command, CommandHandler, CommandResult, DistrictId, Effect, MegaprojectDef, SimContext } from '../../core';
import { OK, PRAEGUNG_LIT_SHARE, litShare, no, rt } from './rt';
import { accentValid, addBuilding, findFixedSite, placeFixed, removeBuilding } from './buildings';

type Handler<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;

/** Effects owned by this system (ARCHITECTURE 7.5). */
export function applyEffect(ctx: SimContext, e: Effect): void {
  const { state } = ctx;
  switch (e.k) {
    case 'sightDistrict': {
      const d = state.districts[e.id];
      if (d && d.state === 'hidden') {
        d.state = 'sighted';
        ctx.emit({ type: 'district/sighted', id: e.id });
      }
      break;
    }
    case 'openDistrict': {
      const d = state.districts[e.id];
      if (d && d.state !== 'open') {
        d.state = 'open';
        ctx.emit({ type: 'district/opened', id: e.id });
        ctx.invalidateMods();
      }
      break;
    }
    case 'igniteAltfeuer': {
      const d = state.districts[e.id];
      if (d && !d.altfeuer) {
        d.altfeuer = true;
        placeFixed(ctx, 'altfeuer', rt(ctx).siteById.get('altfeuer_' + e.id));
        ctx.emit({ type: 'district/altfeuer', id: e.id });
      }
      break;
    }
    case 'beaconLevel': {
      const beacon = state.buildings.list.find((b) => b.type === 'leuchtfeuer');
      const level = Math.max(1, Math.min(ctx.content.buildings.leuchtfeuer.levels.length, Math.floor(e.level)));
      if (beacon && beacon.level !== level) {
        beacon.level = level;
        ctx.emit({ type: 'building/completed', id: beacon.id, level });
      }
      break;
    }
    case 'placeFixed':
      placeFixed(ctx, e.building, findFixedSite(ctx, e.building, e.site));
      break;
    case 'wunderteil':
      if (e.n > 0) {
        state.megaprojects.parts += e.n;
        ctx.emit({ type: 'wunderteil/found', n: e.n });
      }
      break;
    default:
      break;
  }
}

/** A tended Quelle becomes a Lichtquell or a Schlafstatt on its own cell; Umbetten swaps the building in place. */
export function onQuelleTended(ctx: SimContext, id: string, mode: 'lichtquell' | 'schlafstatt'): void {
  const q = ctx.derived.world.quellen.find((x) => x.id === id);
  if (!q) return;
  const old = ctx.state.buildings.list.find((b) => b.site === id);
  if (old?.type === mode) return;
  if (old) removeBuilding(ctx, old);
  const inst = addBuilding(ctx, mode, q.x, q.y, 0, { site: id });
  ctx.emit({ type: 'building/placed', id: inst.id });
  ctx.emit({ type: 'building/completed', id: inst.id, level: 1 });
}

export function praegungCheck(ctx: SimContext, district: DistrictId, praegung?: string): CommandResult {
  if (!ctx.feature('praegung')) return no('locked');
  const d = ctx.state.districts[district];
  if (!d) return no('invalid');
  if (d.state !== 'open') return no('district_closed');
  if (praegung !== undefined) {
    const def = ctx.content.praegungen.find((p) => p.id === praegung);
    if (!def || def.district !== district) return no('invalid');
    if (d.praegung === praegung) return no('nothing');
  }
  if (litShare(ctx, district) + 1e-6 < PRAEGUNG_LIT_SHARE) return no('requirements');
  return d.praegung !== null && d.praegungDay === ctx.day ? no('cooldown') : OK;
}

const praegung: Handler<'district/praegung'> = {
  check: (ctx, cmd) => praegungCheck(ctx, cmd.district, cmd.praegung),
  run(ctx, cmd) {
    const d = ctx.state.districts[cmd.district];
    d.praegung = cmd.praegung;
    d.praegungDay = ctx.day;
    ctx.invalidateMods();
    ctx.emit({ type: 'district/praegung', id: cmd.district });
    ctx.emit({ type: 'style/changed' });
  },
};

const accent: Handler<'district/accent'> = {
  check(ctx, cmd) {
    if (!ctx.feature('accentColors')) return no('locked');
    const d = ctx.state.districts[cmd.district];
    if (!d) return no('invalid');
    if (d.state !== 'open') return no('district_closed');
    if (!accentValid(ctx, cmd.accent) || !accentValid(ctx, cmd.accent2)) return no('invalid');
    if (cmd.accent2 !== undefined && cmd.accent2 !== null) {
      if (!ctx.feature('gradients')) return no('locked');
      if (cmd.accent === null) return no('invalid');
    }
    return OK;
  },
  run(ctx, cmd) {
    const d = ctx.state.districts[cmd.district];
    d.accent = cmd.accent;
    if (cmd.accent === null) d.accent2 = null;
    else if (cmd.accent2 !== undefined) d.accent2 = cmd.accent2;
    ctx.emit({ type: 'style/changed' });
  },
};

export function wunderOf(ctx: SimContext, district: DistrictId): MegaprojectDef | undefined {
  return Object.values(ctx.content.megaprojects).find((m) => m.kind === 'wunder' && m.district === district);
}

const gewand: Handler<'district/gewand'> = {
  check(ctx, cmd) {
    const d = ctx.state.districts[cmd.district];
    if (!d) return no('invalid');
    const wunder = wunderOf(ctx, cmd.district);
    if (!wunder) return no('invalid');
    if ((ctx.state.megaprojects.progress[wunder.id]?.stage ?? 0) < 3) return no('requirements');
    return d.gewand === cmd.on ? no('nothing') : OK;
  },
  run(ctx, cmd) {
    ctx.state.districts[cmd.district].gewand = cmd.on;
    ctx.emit({ type: 'style/changed' });
  },
};

const styleAccent: Handler<'style/accent'> = {
  check: (ctx, cmd) => (typeof cmd.accent === 'number' && accentValid(ctx, cmd.accent) ? OK : no('invalid')),
  run(ctx, cmd) {
    ctx.state.style.accent = cmd.accent;
    ctx.emit({ type: 'style/changed' });
  },
};

export const districtCommands = { 'district/praegung': praegung, 'district/accent': accent, 'district/gewand': gewand, 'style/accent': styleAccent };
