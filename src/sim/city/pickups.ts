// sim-city: pickups. They never expire; caps keep the Saum tidy (ARCHITECTURE 12.1, GAME_DESIGN 6.5).
import { centerCell, forEachCellInRadius, idx, inMap } from '../../core';
import type { Bundle, Cell, Command, CommandHandler, CommandResult, DayPhase, DistrictId, Pickup, Rng, SimContext } from '../../core';
import { BITTE_RADIUS, OK, epilogue, grant, no, rectOf, rt, scaled } from './rt';

type Handler<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;
type Kind = Pickup['kind'];

const SAUM_SAMPLE = 64;
const CACHE_CHANCE = 0.2;

function addPickup(ctx: SimContext, p: Omit<Pickup, 'id'>): Pickup {
  const pickup: Pickup = { id: ctx.state.pickups.nextId++, ...p };
  ctx.state.pickups.list.push(pickup);
  ctx.emit({ type: 'pickup/spawned', id: pickup.id, kind: pickup.kind });
  return pickup;
}

function countKind(ctx: SimContext, kind: Kind): number {
  let n = 0;
  for (const p of ctx.state.pickups.list) if (p.kind === kind) n++;
  return n;
}

const pickupOn = (ctx: SimContext, x: number, y: number): boolean => ctx.state.pickups.list.some((p) => p.x === x && p.y === y);

const chapterOf = (ctx: SimContext): number => Math.max(1, ctx.state.story.chapter);

/** New game: every echo site of the world becomes an `echo` pickup. */
export function spawnEchoPickups(ctx: SimContext): void {
  for (const site of ctx.derived.world.echoSites) addPickup(ctx, { kind: 'echo', x: site.x, y: site.y, echo: site.echo });
}

/** The pickup kind the Saum produces: saumlicht, or what the chosen ending turned it into. */
function saumKind(ctx: SimContext): 'saumlicht' | 'flocke' | 'bitte' {
  return epilogue(ctx)?.saum ?? 'saumlicht';
}

function make(ctx: SimContext, kind: Kind, cell: Cell, rng: Rng): void {
  if (kind === 'bitte') {
    const n = ctx.content.proc.fensterbitten.length;
    if (n > 0) addPickup(ctx, { kind, x: cell.x, y: cell.y, want: rng.int(n) });
  } else if (kind === 'treibgut') {
    addPickup(ctx, { kind, x: cell.x, y: cell.y, loot: bigLoot(rng, chapterOf(ctx)) });
  } else {
    addPickup(ctx, { kind, x: cell.x, y: cell.y });
  }
}

/**
 * Spawns pickups on dark cells next to the light. `base` is the rolled amount; with `scaled` it goes through
 * `stat('saumRate', base, { district })` (12.1), the district being the one asked for or the one of the first Saum cell drawn.
 */
function spawnAtSaum(ctx: SimContext, kind: Kind, base: number, cap: number, opts: { district?: DistrictId; scaled: boolean }): void {
  if (base <= 0 || countKind(ctx, kind) >= cap) return;
  const rng = ctx.rng('ambient');
  const blass = ctx.state.light.blass;
  let cells = ctx.q.light.saumCells(SAUM_SAMPLE).filter((c) => inMap(c.x, c.y) && !pickupOn(ctx, c.x, c.y) && !blass.includes(idx(c.x, c.y)));
  if (opts.district) {
    const own = cells.filter((c) => ctx.districtAt(c.x, c.y) === opts.district);
    if (own.length > 0) cells = own;
  }
  if (cells.length === 0) return;
  const first = cells.splice(rng.int(cells.length), 1)[0]!;
  const d = opts.district ?? ctx.districtAt(first.x, first.y);
  const total = opts.scaled ? Math.max(0, Math.round(ctx.stat('saumRate', base, d ? { district: d } : undefined))) : base;
  let cell: Cell | undefined = first;
  for (let n = 0; n < total && cell; n++) {
    if (countKind(ctx, kind) >= cap) return;
    make(ctx, kind, cell, rng);
    cell = cells.length > 0 ? cells.splice(rng.int(cells.length), 1)[0] : undefined;
  }
}

function laternenlauf(ctx: SimContext): boolean {
  return ctx.state.edicts.active.some((id) => id !== null && ctx.content.edicts.find((e) => e.id === id)?.special === 'laternenlauf');
}

/** Dusk and dawn (Morgen ending: start and end of the Dunkelstunde window): the Saum brings new pickups. */
export function onPhase(ctx: SimContext, phase: DayPhase): void {
  const window = epilogue(ctx)?.night === 'window';
  const spawnTime = window ? phase === 'nacht' || phase === 'tag' : phase === 'daemmerung' || phase === 'morgengrauen';
  if (!spawnTime) return;
  const kind = saumKind(ctx);
  const cap = ctx.balance.saumlicht.cap;
  if (laternenlauf(ctx)) {
    for (const p of ctx.state.pickups.list.slice()) {
      if (p.kind === 'saumlicht' || p.kind === 'flocke' || (p.kind === 'bitte' && wishHolds(ctx, p))) collect(ctx, p, true);
    }
  }
  for (const b of ctx.state.buildings.list) {
    if (b.type !== 'schlafstatt' || countKind(ctx, 'saumlicht') >= cap || pickupOn(ctx, b.x, b.y)) continue;
    addPickup(ctx, { kind: 'saumlicht', x: b.x, y: b.y });
  }
  const [lo, hi] = ctx.balance.saumlicht.perPhase;
  spawnAtSaum(ctx, kind, lo + ctx.rng('ambient').int(Math.max(0, hi - lo) + 1), cap, { scaled: true });
}

export function onFloodEnded(ctx: SimContext): void {
  spawnAtSaum(ctx, 'treibgut', 3 + ctx.rng('ambient').int(4), ctx.balance.saumlicht.treibgutCap, { scaled: false });
}

export function onPulse(ctx: SimContext, district: DistrictId): void {
  const [lo, hi] = ctx.balance.funken.lichtpuls.saum;
  spawnAtSaum(ctx, saumKind(ctx), lo + ctx.rng('ambient').int(Math.max(0, hi - lo) + 1), ctx.balance.saumlicht.cap, { district, scaled: false });
}

/** A salvaged ruin sometimes leaves a cache on its ground. */
export function onRuinSalvaged(ctx: SimContext, ruin: number): void {
  // CONTRACT-GAP: the contract names the pickup kind `cache` but nothing spawns one; a salvaged ruin leaves one with a seeded chance
  const site = rt(ctx).ruinById.get(ruin);
  const rng = ctx.rng('ambient');
  if (!site || !rng.chance(CACHE_CHANCE) || countKind(ctx, 'cache') >= ctx.balance.saumlicht.cap) return;
  const c = centerCell(site.rect);
  if (!pickupOn(ctx, c.x, c.y)) addPickup(ctx, { kind: 'cache', x: c.x, y: c.y, loot: bigLoot(rng, chapterOf(ctx)) });
}

// ------------------------------------------------------------------------------------------------ rewards

function smallLoot(rng: Rng, chapter: number): Bundle {
  const loot: Bundle = { schrott: 4 + rng.int(5) + 2 * chapter };
  const roll = rng.next();
  if (roll < 0.3) loot.wasser = 3 + rng.int(4);
  else if (roll < 0.6) loot.nahrung = 2 + rng.int(3);
  else if (chapter >= 2 && roll < 0.85) loot.bauteile = 1 + rng.int(2);
  return loot;
}

function bigLoot(rng: Rng, chapter: number): Bundle {
  const loot: Bundle = { schrott: 10 + rng.int(11) + 5 * chapter };
  if (rng.chance(0.5)) loot.bauteile = 2 + rng.int(3) + chapter;
  if (chapter >= 3 && rng.chance(0.3)) loot.lichtglas = 1 + rng.int(3);
  if (chapter >= 4 && rng.chance(0.2)) loot.legierung = 1 + rng.int(2);
  return loot;
}

/** A Fensterbitte can be answered while its wish holds within radius 6 of its cell. */
export function wishHolds(ctx: SimContext, p: Pickup): boolean {
  const want = ctx.content.proc.fensterbitten[p.want ?? -1]?.want;
  if (!want) return true;
  if (want.building !== undefined) {
    for (const b of ctx.state.buildings.list) {
      if (b.type !== want.building || b.level < 1) continue;
      const r = rectOf(ctx, b);
      if (Math.hypot(r.x + r.w / 2 - (p.x + 0.5), r.y + r.h / 2 - (p.y + 0.5)) <= BITTE_RADIUS + 0.5) return true;
    }
  }
  if (want.aura !== undefined) {
    // CONTRACT-GAP: no query exposes aura values; the wish check reads the economy's derived aura grid directly
    const grid = ctx.derived.aura[want.aura];
    let found = false;
    forEachCellInRadius(p.x + 0.5, p.y + 0.5, BITTE_RADIUS, (_x, _y, i) => { if (grid[i]! >= 1) found = true; });
    if (found) return true;
  }
  if (want.accent !== undefined) {
    const d = ctx.districtAt(p.x, p.y);
    const accent = (d ? ctx.state.districts[d].accent : null) ?? ctx.state.style.accent;
    if (accent === want.accent) return true;
  }
  return false;
}

function nearLight(ctx: SimContext, x: number, y: number): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (ctx.q.light.levelAt(x + dx, y + dy) >= 1) return true;
  return false;
}

export function collectCheck(ctx: SimContext, p: Pickup | undefined): CommandResult {
  if (!p) return no('not_found');
  if (p.kind === 'echo' || p.kind === 'cache') return ctx.q.light.exploredAt(p.x, p.y) ? OK : no('unexplored');
  if (!nearLight(ctx, p.x, p.y)) return no('dark');
  return p.kind !== 'bitte' || wishHolds(ctx, p) ? OK : no('requirements');
}

/** Removes the pickup and grants its reward. Funken are granted by sim-economy from the event, never here. */
export function collect(ctx: SimContext, p: Pickup, auto: boolean): void {
  const list = ctx.state.pickups.list;
  const at = list.indexOf(p);
  if (at < 0) return;
  list.splice(at, 1);
  const rng = ctx.rng('loot');
  const material = (b: Bundle): void => grant(ctx, auto ? scaled(b, 0.5, Math.ceil) : b, 'pickup');
  const d = ctx.districtAt(p.x, p.y);
  const chapter = chapterOf(ctx);
  if (p.kind === 'saumlicht') {
    const chance = ctx.stat('alltagChance', ctx.balance.saumlicht.echoChance, d ? { district: d } : undefined);
    if (rng.chance(chance)) ctx.apply([{ k: 'alltagsEcho' }], 'pickup');
    else material(smallLoot(rng, chapter));
  } else if (p.kind === 'flocke') {
    material(smallLoot(rng, chapter));
  } else if (p.kind === 'treibgut' || p.kind === 'cache') {
    material(p.loot ?? {});
  } else if (p.kind === 'echo') {
    if (p.echo !== undefined) ctx.apply([{ k: 'echo', id: p.echo }], 'pickup');
  } else {
    const table = ctx.balance.research.echoWissen;
    const wissen = Math.round((table[Math.min(chapter, table.length - 1)] ?? 0) * ctx.balance.research.alltagShare);
    grant(ctx, { wissen }, 'pickup');
    // CONTRACT-GAP: the Chronik key of an answered Fensterbitte is not named by the contract
    ctx.apply([{ k: 'chronik', key: 'fensterbitte' }], 'pickup');
  }
  ctx.emit({ type: 'pickup/collected', id: p.id, kind: p.kind, x: p.x, y: p.y, auto });
}

/** The pickup under a tap (within one cell); pickups on cells the light never revealed stay hidden. */
export function pickupAt(ctx: SimContext, x: number, y: number): Pickup | null {
  let best: Pickup | null = null;
  for (const p of ctx.state.pickups.list) {
    if (Math.abs(p.x - x) > 1 || Math.abs(p.y - y) > 1 || !ctx.q.light.exploredAt(p.x, p.y)) continue;
    if (p.x === x && p.y === y) return p;
    if (!best && Math.abs(p.x - x) <= 1 && Math.abs(p.y - y) <= 1) best = p;
  }
  return best;
}

const collectCmd: Handler<'pickup/collect'> = {
  check: (ctx, cmd) => collectCheck(ctx, ctx.state.pickups.list.find((p) => p.id === cmd.id)),
  run: (ctx, cmd) => collect(ctx, ctx.state.pickups.list.find((p) => p.id === cmd.id)!, false),
};

export const pickupCommands = { 'pickup/collect': collectCmd };
