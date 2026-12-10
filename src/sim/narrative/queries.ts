// sim-narrative: the query object (ARCHITECTURE 10). Pure reads over state + content; the only place of the sim that returns final German text.
import { ENDING_IDS, POOL_KINDS, SKILL_IDS, TICKS_PER_SECOND, clamp, localRng } from '../../core';
import type {
  CommandResult, EchoRef, Effect, EndingId, EventOptionDef, EventPresentation, Expedition, ExpeditionEventDef, ExpeditionNodeDef, NarrativeQueries, NodeId,
  SimContext, SpecialistId,
} from '../../core';
import {
  checkChance, checkLaunch, committedView, crewLimits, currentEvent, findExpedition, nodeStatus, optionLocks, outcomeEffects, rerollInfo, slotUse, supplyCost,
  tripMinutes, undecidedCount,
} from './expeditions';
import { nodeName, placeTokens } from './rings';
import {
  EMPTY_SPECIALIST, TOKEN_LEADER, baseTokens, hasText, kiName, no, nodeDef, residentName, rt, specialistFree, specialistName, teamInfo, text, textOr,
} from './rt';
import { xpNext } from './specialists';
import { FADED_FROM_CHAPTER, canCallAssembly, canNightTalk, catchUpOffer, chapterComplete, endingAvailable, tutorialStep } from './story';

const ZEHR_TICKS_PER_LAMP_HOUR = 14_400;
const GAP = '…';                               // a faded Alltags-Echo shows gaps where words are gone
const FADE_EVERY = 5;
const RISK_SAFE = 65;
const RISK_FAIR = 40;

// ---------------------------------------------------------------------------------------------- expeditions

function allNodes(ctx: SimContext): ExpeditionNodeDef[] {
  return [...ctx.content.nodes, ...ctx.state.expeditions.ringNodes];
}

/** Edges between a node and the cleared part of the map: 0 = cleared itself, 1 = directly behind a cleared node (or a root), 2 = one further. */
function distanceToCleared(ctx: SimContext, def: ExpeditionNodeDef): number {
  const nodes = ctx.state.expeditions.nodes;
  if (nodes[def.id]?.cleared) return 0;
  if (def.links.length === 0 || def.links.some((l) => nodes[l]?.cleared)) return 1;
  for (const l of def.links) {
    const mid = nodeDef(ctx, l);
    if (mid && (mid.links.length === 0 || mid.links.some((m) => nodes[m]?.cleared))) return 2;
  }
  return 3;
}

function eventTokens(ctx: SimContext, exp: Expedition): Record<string, string | number> {
  const def = nodeDef(ctx, exp.node);
  const tokens: Record<string, string | number> = def ? placeTokens(ctx, def, exp.id) : {};
  // CONTRACT-GAP: no string key names a team without a leader; `exp.leader.none` is used when a table has it
  tokens[TOKEN_LEADER] = exp.leader ? specialistName(ctx, exp.leader) : textOr(ctx, ['exp.leader.none'], 'Der Trupp');
  tokens.Name = residentName(ctx, exp.seed, 'a');
  tokens.Bewohner = residentName(ctx, exp.seed, 'b');
  tokens.n = ctx.balance.expedition.scouts + exp.crew + (exp.leader ? 1 : 0);
  return tokens;
}

function presentOption(
  ctx: SimContext, view: Expedition, ev: ExpeditionEventDef, opt: EventOptionDef, lock: 'requirements' | 'supplies' | null, tokens: Record<string, string | number>,
): EventPresentation['options'][number] {
  const out: EventPresentation['options'][number] = {
    id: opt.id,
    label: text(ctx, 'ev.' + ev.id + '.' + opt.id + '.label', tokens),
    locked: lock !== null,
    cost: { ...opt.cost },
  };
  if (lock !== null) out.lockKey = 'reason.' + lock;
  const chance = checkChance(ctx, view, ev, opt);
  if (opt.check && chance !== null) out.check = { skill: opt.check.skill, difficulty: opt.check.difficulty, chance };
  return out;
}

function pendingEvent(ctx: SimContext, id: number): EventPresentation | null {
  const exp = findExpedition(ctx, id);
  if (!exp || exp.phase === 'outbound') return null;
  const ev = currentEvent(ctx, exp);
  if (!ev) return null;
  const view = committedView(ctx, exp);
  const tokens = eventTokens(ctx, exp);
  const locks = optionLocks(ctx, view, ev);
  return {
    expedition: exp.id, event: ev.id, illustration: ev.illustration,
    title: text(ctx, 'ev.' + ev.id + '.title', tokens),
    intro: text(ctx, 'ev.' + ev.id + '.intro', tokens),
    via: exp.phase === 'returned' ? 'bericht' : 'funk',
    manual: ev.manual === true,
    options: ev.options
      .map((o, i) => ({ o, lock: locks[i] ?? null }))
      .filter((x) => !(x.o.hideIfLocked && x.lock === 'requirements'))
      .map((x) => presentOption(ctx, view, ev, x.o, x.lock, tokens)),
    canReroll: rerollInfo(ctx, exp).allowed,
  };
}

/** Typical success chance of this team at this place (a `mittel` check, averaged over the five skills). */
function referenceChance(ctx: SimContext, def: ExpeditionNodeDef, leader: SpecialistId | null, crew: number, supply: Expedition['supply']): number {
  const probe: Expedition = {
    id: 0, node: def.id, foray: false, leader: leader !== null && ctx.state.specialists[leader] ? leader : null, crew: Math.max(0, crew), supply,
    policy: 'selbst', phase: 'outbound', startTick: 0, arriveTick: 0, returnTick: 0, durationTicks: 0, events: [], eventIndex: 0, licht: 0, proviant: 0,
    fails: 0, lootMul: 1, skillBonus: {}, rastPct: 0, seed: 0, rerolled: [], log: [], haul: [], pendingFx: null, rushed: false, recalled: false,
  };
  const ev: ExpeditionEventDef = { id: '', kind: 'authored', illustration: 'strasse', options: [] };
  let sum = 0;
  for (const skill of SKILL_IDS) sum += checkChance(ctx, probe, ev, { id: 'a', check: { skill, difficulty: 'mittel' }, ok: [] }) ?? 100;
  return sum / SKILL_IDS.length;
}

function forecast(ctx: SimContext, node: NodeId, leader: SpecialistId | null, crew: number, supply: Expedition['supply'], foray?: boolean): ReturnType<NarrativeQueries['forecast']> {
  const def = nodeDef(ctx, node);
  const level = ctx.balance.expedition.supply[supply];
  if (!def || !level) return { durationSec: 0, cost: {}, licht: 0, proviant: 0, allowed: no(def ? 'invalid' : 'not_found'), risk: 'niedrig', preview: null };
  const isForay = foray === true;
  const allowed = checkLaunch(ctx, { node, leader, crew, supply, policy: ctx.state.expeditions.lastPolicy, foray: isForay });
  const events = isForay ? 0 : def.events.length;
  const chance = referenceChance(ctx, def, leader, crew, supply);
  const reach = teamInfo(ctx).funkturm ? 2 : 1;
  const known = distanceToCleared(ctx, def);
  const preview = known === 0 || (ctx.state.research.done.includes('ex1') && known <= reach)
    ? { kind: def.kind, events, sure: (isForay || known === 0 ? [] : [...def.rewards]) as Effect[] }
    : null;
  return {
    durationSec: Math.round(tripMinutes(ctx, def, isForay) * 60),
    cost: supplyCost(ctx, def, leader, crew, supply, isForay),
    licht: Math.max(0, Math.round(level.licht + ctx.stat('expLicht', 0))),
    proviant: level.proviant,
    allowed,
    risk: events === 0 || chance >= RISK_SAFE ? 'niedrig' : chance >= RISK_FAIR ? 'mittel' : 'hoch',
    preview,
  };
}

function outcomeText(ctx: SimContext, id: number, logIndex: number): { text: string; effects: Effect[] } {
  // CONTRACT-GAP: GameState keeps no claimed expeditions, so the report of a trip a Vorgabe has already unpacked is readable only for the rest of the session
  const exp = findExpedition(ctx, id) ?? rt(ctx).claimed.find((e) => e.id === id);
  const entry = exp?.log[logIndex];
  if (!exp || !entry) return { text: '', effects: [] };
  const base = 'ev.' + entry.event + '.' + entry.option + '.';
  const keys = [base + entry.key];
  if (entry.success && entry.key !== 'ok') keys.push(base + 'ok');
  return { text: textOr(ctx, keys, '', eventTokens(ctx, exp)), effects: outcomeEffects(ctx, entry) };
}

// ---------------------------------------------------------------------------------------------- echos

function alltagText(ctx: SimContext, ref: Extract<EchoRef, { k: 'alltag' }>): { title: string; body: string } {
  const a = ctx.content.proc.alltag;
  const rng = localRng(ref.seed, 'alltag');
  const part = (kind: string, count: number): string => (count > 0 ? text(ctx, 'alltag.' + kind + '.' + rng.int(count)) : '');
  const rolle = part('rolle', a.rollen);
  const lines = [rolle, part('moment', a.momente), part('detail', a.details), part('geste', a.gesten)].filter((l) => l.length > 0);
  let body = lines.join(' ');
  if (ref.faded) {
    // the Nachleuchten is fading: single words are missing, always the same ones for the same Echo
    const words = body.split(' ');
    const start = 2 + rng.int(FADE_EVERY);
    for (let i = start; i < words.length; i += FADE_EVERY) words[i] = GAP;
    body = words.join(' ');
  }
  return { title: textOr(ctx, ['alltag.title'], rolle), body };
}

function echo(ctx: SimContext, index: number): ReturnType<NarrativeQueries['echo']> {
  const ref = ctx.state.story.echos[index];
  if (!ref) return { ref: { k: 'alltag', seed: 0, read: true, faded: false }, title: '', place: '', body: '', thread: '', carrier: '' };
  if (ref.k === 'alltag') {
    const t = alltagText(ctx, ref);
    return { ref: { ...ref }, title: t.title, place: textOr(ctx, ['alltag.place'], ''), body: t.body, thread: textOr(ctx, ['thread.alltag'], ''), carrier: 'lichtecho' };
  }
  const def = rt(ctx).echos.get(ref.id);
  const key = 'echo.' + ref.id + '.';
  return {
    ref: { ...ref },
    title: text(ctx, key + 'title'), place: text(ctx, key + 'place'), body: text(ctx, key + 'body'),
    thread: def ? text(ctx, 'thread.' + def.thread) : '',
    carrier: def?.carrier ?? '',
  };
}

// ---------------------------------------------------------------------------------------------- legacy

/** CONTRACT-GAP: 12.4 leaves open what `state.legacy.points` holds and how Eide count; here: carried balance + this run's points x every Eid's pointsMul.
 *  Vermächtnispunkte = carried points + floor(LK / 1000) + 2 per ending seen + floor(achievements / 5), raised by every sworn Eid. */
export function legacyPoints(ctx: SimContext): number {
  const { state, content } = ctx;
  let earned = Math.floor(ctx.q.economy.rank().leuchtkraft / 1000) + 2 * state.legacy.endingsSeen.length + Math.floor(Object.keys(state.achievements).length / 5);
  for (const eid of content.eide) if (state.legacy.eide.includes(eid.id)) earned *= eid.pointsMul;
  return state.legacy.points + Math.floor(earned + 1e-9);
}

// ---------------------------------------------------------------------------------------------- the object

export function makeQueries(ctx: SimContext): NarrativeQueries {
  const { state, content } = ctx;
  return {
    nodes: () => allNodes(ctx).map((def) => ({ def, state: nodeStatus(ctx, def), name: nodeName(ctx, def) })),
    forecast: (node, leader, crew, supply, foray) => forecast(ctx, node, leader, crew, supply, foray),
    teams() {
      const use = slotUse(ctx);
      const crew = crewLimits(ctx);
      const info = teamInfo(ctx);
      return { slots: use.slots, used: use.used, resting: use.resting, crewAvailable: crew.available, crewCap: crew.cap, postTier: info.postTier, gearTier: info.gearTier };
    },
    expedition(id) {
      const exp = findExpedition(ctx, id);
      if (!exp) return null;
      const def = nodeDef(ctx, exp.node);
      const span = Math.max(1, exp.returnTick - exp.startTick);
      return {
        exp: committedView(ctx, exp),
        nodeName: def ? nodeName(ctx, def) : '',
        progress: exp.phase === 'returned' ? 1 : clamp((ctx.tick - exp.startTick) / span, 0, 1),
        remainingSec: exp.phase === 'returned' ? 0 : Math.max(0, Math.ceil((exp.returnTick - ctx.tick) / TICKS_PER_SECOND)),
        undecided: undecidedCount(exp),
        reportReady: exp.phase === 'returned',
      };
    },
    pendingEvent: (id) => pendingEvent(ctx, id),
    outcomeText: (id, logIndex) => outcomeText(ctx, id, logIndex),
    specialist(id) {
      const s = state.specialists[id];
      return { def: content.specialists[id], state: s ?? { ...EMPTY_SPECIALIST }, joined: !!s, xpNext: s ? xpNext(ctx, s.level) : 0, available: specialistFree(ctx, id) };
    },
    chapter() {
      const story = state.story;
      const gates = content.chapters[story.chapter]?.gates ?? [];
      return {
        chapter: story.chapter,
        gates: gates.map((g) => (g.focus ? { id: g.id, done: story.gatesDone.includes(g.id), focus: g.focus } : { id: g.id, done: story.gatesDone.includes(g.id) })),
        complete: chapterComplete(ctx),
      };
    },
    echo: (index) => echo(ctx, index),
    inbox() {
      const out: ReturnType<NarrativeQueries['inbox']> = [];
      for (const item of state.story.inbox) {
        const def = rt(ctx).dialogues.get(item.dialogue);
        if (def) out.push({ item: { ...item }, def });
      }
      return out;
    },
    kiName: () => kiName(ctx),
    tokens: () => baseTokens(ctx),
    endings: () => ENDING_IDS.map((id) => {
      const available = endingAvailable(ctx, id);
      return { id, available, hint: available ? null : text(ctx, 'ending.' + id + '.hint') };
    }),
    assembly() {
      const speakers: ReturnType<NarrativeQueries['assembly']>['speakers'] = [];
      for (const id of Object.keys(content.specialists) as SpecialistId[]) {
        const s = state.specialists[id];
        if (!s) continue;
        const def = content.specialists[id];
        // the wording depends on the Fährte: knowing more means agreeing less
        const stance = s.faehrte >= 3 ? def.stance.afterFaehrte : def.stance.default;
        const key = 'assembly.' + id + '.' + stance + '.';
        speakers.push({ id, stance, lines: [text(ctx, key + '1'), text(ctx, key + '2')] });
      }
      const mood = {} as Record<EndingId, number>;
      let total = 0;
      for (const id of ENDING_IDS) mood[id] = 0;
      for (const kind of POOL_KINDS) {
        const people = state.pop.byKind[kind] ?? 0;
        const lean = content.assemblyMood[kind];
        if (people <= 0 || !lean) continue;
        for (const id of ENDING_IDS) {
          const v = people * (lean[id] ?? 0);
          mood[id] += v;
          total += v;
        }
      }
      if (total > 0) for (const id of ENDING_IDS) mood[id] /= total;
      return { state: state.story.assembly, canCall: canCallAssembly(ctx), speakers, mood };
    },
    nightTalk() {
      const allowed: CommandResult = canNightTalk(ctx);
      return { available: allowed.ok, bindung: ctx.flag('kandela_bindung'), allowed };
    },
    nachleuchten() {
      const chapter = state.story.chapter;
      if (chapter < FADED_FROM_CHAPTER) return null;
      const n = content.nachleuchten;
      const zehrLoss = Math.min(n.maxZehrLoss, (state.light.zehrTicks / ZEHR_TICKS_PER_LAMP_HOUR) * n.zehrLossPerLampHour);
      const base = n.pctByChapter[Math.min(chapter, n.pctByChapter.length - 1)] ?? 0;
      return { pct: Math.max(0, base - zehrLoss), zehrLoss };
    },
    catchUp: () => catchUpOffer(ctx),
    tutorial() {
      const step = tutorialStep(ctx);
      return step ? { step, text: text(ctx, 'tut.' + step.id), replay: state.story.tutorial.replay } : null;
    },
    legacy: () => ({
      points: legacyPoints(ctx),
      perks: content.legacyPerks.map((def) => ({ def, owned: state.legacy.perks.includes(def.id) })),
      eide: content.eide,
    }),
    chronik: () => state.story.chronik.map((c) => ({
      day: c.day,
      text: hasText(ctx, 'chronik.' + c.key) ? text(ctx, 'chronik.' + c.key, { n: c.day + 1, ...c.params }) : c.key,
    })),
  };
}
