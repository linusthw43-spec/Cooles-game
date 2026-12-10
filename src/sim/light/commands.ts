// Command handlers of sim-light (ARCHITECTURE 8, 12.2). Checks never mutate; day rights compare against ctx.day.
import { DAY_TICKS, DISTRICTS, EPS, idx } from '../../core';
import type { Command, CommandHandler, CommandResult, DistrictId, SimContext } from '../../core';
import { ensureField } from './field';
import { DUNKELSTUNDE_TICKS, dunkelstundeActive, epilogue, ext, hasDaemmer, markAllDirty, runtimeOf, setExt, windowNight } from './runtime';

const OK: CommandResult = { ok: true };
const no = (reason: Exclude<CommandResult, { ok: true }>['reason']): CommandResult => ({ ok: false, reason });

function refreshNow(ctx: SimContext): void {
  markAllDirty(runtimeOf(ctx));
  ensureField(ctx);
}

type Cmd<T extends Command['type']> = Extract<Command, { type: T }>;

function knownDistrict(id: unknown): id is DistrictId {
  return typeof id === 'string' && (DISTRICTS as readonly string[]).includes(id);
}

export function checkNightMode(ctx: SimContext, cmd: Cmd<'light/nightMode'>): CommandResult {
  if (cmd.mode !== 'halten' && cmd.mode !== 'sparen' && cmd.mode !== 'notlicht') return no('invalid');
  if (!ctx.feature('nightModes')) return no('locked');
  return ctx.state.light.nightMode === cmd.mode ? no('nothing') : OK;
}

export function checkPulse(ctx: SimContext, cmd: Cmd<'light/pulse'>): CommandResult {
  if (!knownDistrict(cmd.district)) return no('invalid');
  if (!ctx.districtOpen(cmd.district)) return no('district_closed');
  const pulse = ctx.state.light.pulse;
  if (pulse && ctx.tick < pulse.until) return no('busy');
  return ctx.res.get('funken') + EPS >= ctx.balance.funken.lichtpuls.cost ? OK : no('funken');
}

export function checkStimmung(ctx: SimContext, cmd: Cmd<'light/stimmung'>): CommandResult {
  if (!knownDistrict(cmd.district) || (cmd.mode !== 'strahl' && cmd.mode !== 'kerze')) return no('invalid');
  if (!ctx.feature('stimmung')) return no('locked');
  if (!ctx.districtOpen(cmd.district)) return no('district_closed');
  const cur = ctx.state.light.stimmung[cmd.district];
  if ((cur?.mode ?? 'strahl') === cmd.mode) return no('nothing');
  return cur && cur.day === ctx.day ? no('cooldown') : OK;
}

/** The voluntary dark is a right of the Brauch (an edict with special 'dunkelstunde') or of the last stage of the Sternwarte. */
function dunkelstundeRight(ctx: SimContext): boolean {
  const { state, content } = ctx;
  for (const id of state.edicts.active) {
    if (id && content.edicts.find((e) => e.id === id)?.special === 'dunkelstunde') return true;
  }
  const def = content.megaprojects.mp_sternwarte;
  const done = state.megaprojects.progress.mp_sternwarte?.stage ?? 0;
  return !!def && def.stages.length > 0 && done === def.stages.length - 1;
}

export function checkDunkelstunde(ctx: SimContext, cmd: Cmd<'light/dunkelstunde'>): CommandResult {
  if (cmd.start !== undefined) {
    if (!windowNight(ctx)) return no('locked');
    if (!Number.isInteger(cmd.start) || cmd.start < 0 || cmd.start >= DAY_TICKS) return no('invalid');
    if (ctx.phase === 'nacht') return no('busy');
    return ext(ctx, 'windowDay', -1) === ctx.day ? no('cooldown') : OK;
  }
  if (!dunkelstundeRight(ctx)) return no('locked');
  if (dunkelstundeActive(ctx)) return no('busy');
  const d = ctx.state.light.dunkelstunde;
  return d && d.day === ctx.day ? no('cooldown') : OK;
}

export function checkQuelleTarget(ctx: SimContext, cmd: Cmd<'quelle/target'>): CommandResult {
  const q = ctx.derived.world.quellen.find((x) => x.id === cmd.id);
  if (!q) return no('not_found');
  if (cmd.target !== 'siegeln' && cmd.target !== 'betten') return no('invalid');
  if (!hasDaemmer(ctx) || !ctx.feature('sealing')) return no('locked');
  if (cmd.target === 'betten' && !ctx.feature('bedding')) return no('locked');
  if (ctx.derived.light.explored[idx(q.x, q.y)] !== 1) return no('unexplored');
  const st = ctx.state.light.quellen[q.id];
  if (st && st.mode !== 'offen') return no('requirements');
  return st && st.target === cmd.target ? no('nothing') : OK;
}

export function checkQuelleConvert(ctx: SimContext, cmd: Cmd<'quelle/convert'>): CommandResult {
  if (!ctx.derived.world.quellen.some((x) => x.id === cmd.id)) return no('not_found');
  const st = ctx.state.light.quellen[cmd.id];
  if (!st || st.mode === 'offen') return no('requirements');
  if (!ctx.feature('bedding')) return no('locked');
  return st.changedDay === ctx.day ? no('cooldown') : OK;
}

type Handlers = { [K in Command['type']]?: CommandHandler<Extract<Command, { type: K }>> };

export const lightCommands: Handlers = {
  'light/nightMode': {
    check: checkNightMode,
    run: (ctx, cmd) => {
      ctx.state.light.nightMode = cmd.mode;
      refreshNow(ctx);
    },
  },
  'light/pulse': {
    check: checkPulse,
    run: (ctx, cmd) => {
      const p = ctx.balance.funken.lichtpuls;
      if (!ctx.spendFunken(p.cost, 'lichtpuls')) return;
      ctx.state.light.pulse = { district: cmd.district, until: ctx.tick + Math.round(p.seconds * 4) };
      // light/pulse is emitted once the pulse modifiers are in the index (mods/changed), so the new Saum already exists for its listeners
      // CONTRACT-GAP: emitting light/pulse here would reach sim-city before the pulse radius is in the modifier index
      runtimeOf(ctx).pendingPulse = cmd.district;
      ctx.invalidateMods();
    },
  },
  'light/stimmung': {
    check: checkStimmung,
    run: (ctx, cmd) => {
      ctx.state.light.stimmung[cmd.district] = { mode: cmd.mode, day: ctx.day };
      ctx.invalidateMods();
      refreshNow(ctx);
      ctx.emit({ type: 'light/stimmung', district: cmd.district, mode: cmd.mode });
    },
  },
  'light/dunkelstunde': {
    check: checkDunkelstunde,
    run: (ctx, cmd) => {
      if (cmd.start !== undefined) {
        const epi = epilogue(ctx);
        ctx.setNightWindow({ start: cmd.start, length: Math.max(1, Math.round((epi?.windowSeconds ?? 90) * 4)) });
        setExt(ctx, 'windowDay', ctx.day);
        return;
      }
      ctx.state.light.dunkelstunde = { until: ctx.tick + DUNKELSTUNDE_TICKS, day: ctx.day };
      setExt(ctx, 'dsActive', 1);
      ctx.emit({ type: 'light/dunkelstunde', active: true });
      refreshNow(ctx);
    },
  },
  'quelle/target': {
    check: (ctx, cmd) => {
      ensureField(ctx);
      return checkQuelleTarget(ctx, cmd);
    },
    run: (ctx, cmd) => {
      const st = ctx.state.light.quellen[cmd.id];
      if (st) st.target = cmd.target;                      // progress is cumulative and stays
      else ctx.state.light.quellen[cmd.id] = { progress: 0, mode: 'offen', target: cmd.target, changedDay: -1 };
      refreshNow(ctx);                                     // Hüterlichter may change
    },
  },
  'quelle/convert': {
    check: checkQuelleConvert,
    run: (ctx, cmd) => {
      const st = ctx.state.light.quellen[cmd.id]!;
      st.mode = st.mode === 'lichtquell' ? 'schlafstatt' : 'lichtquell';
      st.target = st.mode === 'lichtquell' ? 'siegeln' : 'betten';
      st.changedDay = ctx.day;
      ctx.invalidateMods();
      ctx.emit({ type: 'quelle/tended', id: cmd.id, mode: st.mode, first: false });
      refreshNow(ctx);
    },
  },
};
