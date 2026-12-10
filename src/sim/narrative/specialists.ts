// sim-narrative: specialists — joining, levels, assignment, statuses, Fährten and their modifiers.
import { SPECIALIST_IDS, TICKS_PER_MINUTE } from '../../core';
import type { BuildingInst, Command, CommandHandler, CommandResult, MemberStatus, Modifier, SimContext, SpecialistDef, SpecialistId } from '../../core';
import { OK, no } from './rt';

type Cmd<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;

const MAX_LEVEL = 10;
const LEAD_PER_LEVEL = 0.03;                        // each level strengthens the lead effect by 3 %

export function xpNext(ctx: SimContext, level: number): number {
  if (level >= MAX_LEVEL) return 0;
  const curve = ctx.balance.expedition.xp.curve;
  return Math.max(1, Math.round(curve[0] * Math.pow(level, curve[1])));
}

export function join(ctx: SimContext, id: SpecialistId): void {
  const { state, content } = ctx;
  if (!content.specialists[id] || state.specialists[id]) return;
  state.specialists[id] = { level: 1, xp: 0, at: null, status: null, statusUntil: 0, restUntil: 0, faehrte: 0 };
  ctx.emit({ type: 'specialist/joined', id });
  ctx.invalidateMods();
}

export function addXp(ctx: SimContext, id: SpecialistId, base: number): void {
  const s = ctx.state.specialists[id];
  if (!s || base <= 0) return;
  s.xp += base * ctx.stat('specialistXp', 1);
  for (let need = xpNext(ctx, s.level); need > 0 && s.xp >= need; need = xpNext(ctx, s.level)) {
    s.xp -= need;
    s.level += 1;
    ctx.emit({ type: 'specialist/levelUp', id, level: s.level });
    ctx.invalidateMods();
  }
  if (s.level >= MAX_LEVEL) s.xp = 0;
}

export function setStatus(ctx: SimContext, id: SpecialistId, status: MemberStatus, untilTick: number): void {
  const s = ctx.state.specialists[id];
  if (!s) return;
  if (s.status !== null && s.statusUntil >= untilTick) return;   // the longer bench wins
  s.status = status;
  s.statusUntil = untilTick;
  ctx.emit({ type: 'specialist/status', id, status });
  ctx.invalidateMods();
}

function canLead(def: SpecialistDef, b: BuildingInst, category: string): boolean {
  if (b.type === 'leuchtfeuer' && def.onLeuchtfeuer) return true;
  if (def.lead.buildings?.includes(b.type)) return true;
  return def.lead.categories?.some((c) => c === category) ?? false;
}

function checkAssign(ctx: SimContext, id: SpecialistId, building: number | null): CommandResult {
  const { state, content } = ctx;
  if (!ctx.feature('specialists')) return no('locked');
  const s = state.specialists[id];
  const def = content.specialists[id];
  if (!s || !def) return no('not_found');
  if (s.at?.k === 'expedition') return no('leader_busy');
  if (building === null) return s.at === null ? no('nothing') : OK;
  if (s.status !== null) return no('busy');
  if (s.restUntil > ctx.tick) return no('cooldown');
  const b = ctx.building(building);
  if (!b) return no('not_found');
  if (s.at?.k === 'building' && s.at.id === building) return no('nothing');
  const bdef = content.buildings[b.type];
  if (!bdef || !canLead(def, b, bdef.category)) return no('invalid');
  for (const other of SPECIALIST_IDS) {
    const at = other === id ? null : state.specialists[other]?.at;
    if (at && at.k === 'building' && at.id === building) return no('occupied');
  }
  return OK;
}

export const assignCommand: Cmd<'specialist/assign'> = {
  check: (ctx, cmd) => checkAssign(ctx, cmd.id, cmd.building),
  run(ctx, cmd) {
    const s = ctx.state.specialists[cmd.id]!;
    s.at = cmd.building === null ? null : { k: 'building', id: cmd.building };
    ctx.emit({ type: 'specialist/assigned', id: cmd.id });
    ctx.invalidateMods();
  },
};

/** A removed building loses its lead. */
export function onBuildingRemoved(ctx: SimContext, buildingId: number): void {
  for (const id of SPECIALIST_IDS) {
    const s = ctx.state.specialists[id];
    if (s?.at && s.at.k === 'building' && s.at.id === buildingId) {
      s.at = null;
      ctx.emit({ type: 'specialist/assigned', id });
      ctx.invalidateMods();
    }
  }
}

/** Once per second: statuses run out, leads earn XP, Fährten advance. */
export function tickSpecialists(ctx: SimContext): void {
  const { state, content } = ctx;
  const minute = ctx.tick % TICKS_PER_MINUTE === 0;
  for (const id of SPECIALIST_IDS) {
    const s = state.specialists[id];
    const def = content.specialists[id];
    if (!s || !def) continue;
    if (s.status !== null && s.statusUntil <= ctx.tick) {
      s.status = null;
      ctx.emit({ type: 'specialist/status', id, status: null });
      ctx.invalidateMods();
    }
    if (minute && s.at?.k === 'building' && s.status === null) addXp(ctx, id, ctx.balance.expedition.xp.leadPerMin);
    if (s.faehrte < 3 && ctx.req(def.faehrte.steps[s.faehrte as 0 | 1 | 2])) {
      const step = s.faehrte as 0 | 1 | 2;
      s.faehrte = (step + 1) as 1 | 2 | 3;
      ctx.setFlag('faehrte_' + id, s.faehrte);
      ctx.apply(def.faehrte.rewards[step], 'faehrte');
      ctx.emit({ type: 'specialist/faehrte', id, step: s.faehrte });
    }
  }
}

const scaled = (m: Modifier, factor: number, instance?: number): Modifier => {
  const out: Modifier = { ...m };
  if (m.op === 'add' || m.op === 'mul') out.value = m.value * factor;
  if (instance !== undefined) out.instance = instance;
  return out;
};

/** Lead modifiers (scope: the led building, +3 % per level), the Leuchtfeuer effect and passives of everyone who is in the city. */
export function collectSpecialistMods(ctx: SimContext, out: Modifier[]): void {
  const { state, content } = ctx;
  for (const id of SPECIALIST_IDS) {
    const s = state.specialists[id];
    const def = content.specialists[id];
    if (!s || !def) continue;
    if (s.at?.k !== 'expedition' && def.passive) for (const m of def.passive) out.push(m);
    if (s.at?.k !== 'building' || s.status !== null) continue;
    const b = state.buildings.list.find((x) => x.id === (s.at as { id: number }).id);
    if (!b || (b.state !== 'active' && b.state !== 'upgrading')) continue;
    const bdef = content.buildings[b.type];
    if (!bdef) continue;
    const factor = 1 + LEAD_PER_LEVEL * (s.level - 1);
    const matchesLead = (def.lead.buildings?.includes(b.type) ?? false) || (def.lead.categories?.includes(bdef.category) ?? false);
    if (matchesLead) for (const m of def.lead.mods) out.push(scaled(m, factor, b.id));
    if (b.type === 'leuchtfeuer' && def.onLeuchtfeuer) for (const m of def.onLeuchtfeuer) out.push(m);
  }
}
