// sim-narrative: the story director — dialogues, chapter gates, the Versammlung and the four endings, Kandela-Bindung and
// Nachtgespräche, Echos, tutorial, chronicle, the Aufholhilfe and the routed story effects (ARCHITECTURE 7.5, 12.4).
// CONTRACT-GAP: woken sleepers (Zwielicht) and the fulfilment of Fensterbitten (Morgen) have no state, command or content contract here.
import { ENDING_IDS, GOODS, hashString, localRng } from '../../core';
import type { Command, CommandHandler, CommandResult, DialogueId, Effect, EndingId, GoodId, MegaprojectDef, MegaprojectId, SimContext, TutorialStepDef } from '../../core';
import { echosStillForm } from './expeditions';
import { generateCatchUpNode, generateRing, refreshRingEvents } from './rings';
import { OK, ext, no, rt, setExt } from './rt';
import { join } from './specialists';

type Cmd<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;

const BINDUNG = 'kandela_bindung';
const BINDUNG_TALK_MAX = 12;                        // Nachtgespräche raise the Bindung up to 12
const CHRONIK_MAX = 400;
const NAME_MAX = 24;
const SKIP_KINDS: ReadonlySet<Effect['k']> = new Set(['unlockFeature', 'unlockBuilding', 'clock', 'pool']);
const REPLAY_MIN_TICKS = 12;                        // a replayed guide step stays visible for at least 3 s
export const AUFHOLHILFE: DialogueId = 'aufholhilfe';
export const FADED_FROM_CHAPTER = 5;

// ---------------------------------------------------------------------------------------------- dialogues

const isModal = (ctx: SimContext, id: DialogueId): boolean => rt(ctx).dialogues.get(id)?.modal === true;

export function pushDialogue(ctx: SimContext, id: DialogueId): void {
  const story = ctx.state.story;
  const def = rt(ctx).dialogues.get(id);
  if (!def) return;
  const inbox = ext(ctx, 'nextInbox') + 1;
  setExt(ctx, 'nextInbox', inbox);
  story.inbox.push({ id: inbox, dialogue: id, tick: ctx.tick });
  if (!story.fired.includes(id)) story.fired.push(id);
  ctx.emit({ type: 'story/dialogue', inbox, dialogue: id, modal: def.modal === true });
}

/** At most one new dialogue per second, highest priority first; a modal only while no other modal waits. */
function fireDialogues(ctx: SimContext): void {
  const story = ctx.state.story;
  const modalOpen = story.inbox.some((i) => isModal(ctx, i.dialogue));
  for (const def of rt(ctx).triggered) {
    if (story.fired.includes(def.id) || story.chapter < (def.chapter ?? 0)) continue;
    if (def.modal && modalOpen) continue;
    if (!ctx.req(def.trigger)) continue;
    pushDialogue(ctx, def.id);
    return;
  }
}

const ackCommand: Cmd<'story/ack'> = {
  check(ctx, cmd) {
    const item = ctx.state.story.inbox.find((i) => i.id === cmd.inbox);
    if (!item) return no('not_found');
    const choices = rt(ctx).dialogues.get(item.dialogue)?.choices ?? [];
    if (choices.length === 0) return cmd.choice === undefined ? OK : no('invalid');
    const choice = choices.find((c) => c.id === cmd.choice);
    if (!choice) return no('invalid');
    return ctx.req(choice.requires) ? OK : no('requirements');
  },
  run(ctx, cmd) {
    const story = ctx.state.story;
    const at = story.inbox.findIndex((i) => i.id === cmd.inbox);
    const item = story.inbox.splice(at, 1)[0]!;
    const def = rt(ctx).dialogues.get(item.dialogue);
    if (!def) return;
    if (def.onShown) ctx.apply(def.onShown, 'dialogue');
    const choice = def.choices?.find((c) => c.id === cmd.choice);
    if (choice) ctx.apply(choice.effects, 'dialogue');
    if (def.id === AUFHOLHILFE) answerCatchUp(ctx, cmd.choice === 'ja');
  },
};

// ---------------------------------------------------------------------------------------------- chapters

function startChapter(ctx: SimContext, chapter: number): void {
  const story = ctx.state.story;
  story.chapter = chapter;
  story.chapterStartTick = ctx.state.meta.playTicks;
  story.gatesDone = [];
  ctx.apply(ctx.content.chapters[chapter]?.onStart ?? [], 'chapter');
}

/** Gates are sticky: a gate that was met once stays met, so nothing the chapter needs can be lost again. */
function checkGates(ctx: SimContext): void {
  const { state, content } = ctx;
  const story = state.story;
  const def = content.chapters[story.chapter];
  if (!def) return;
  for (const gate of def.gates) {
    if (story.gatesDone.includes(gate.id) || !ctx.req(gate.req)) continue;
    story.gatesDone.push(gate.id);
    ctx.emit({ type: 'story/gate', chapter: story.chapter, gate: gate.id });
  }
  if (!def.gates.every((g) => story.gatesDone.includes(g.id))) return;
  const last = content.chapters.length - 1;
  if (story.chapter < last) {
    const done = story.chapter;
    ctx.emit({ type: 'story/chapterComplete', chapter: done });
    ctx.apply(def.onComplete, 'chapter');
    startChapter(ctx, done + 1);
    ctx.emit({ type: 'story/chapter', chapter: done + 1 });
    return;
  }
  // The last chapter does not end by itself: the Versammlung becomes callable and the city keeps running.
  if (story.assembly === 'closed' && story.ending === null && ctx.flag('versammlung_offen') === 0) {
    story.assembly = 'ready';
    ctx.setFlag('versammlung_offen', 1);
    ctx.emit({ type: 'story/chapterComplete', chapter: story.chapter });
    ctx.apply(def.onComplete, 'chapter');
    ctx.emit({ type: 'story/assemblyReady' });
  }
}

export function chapterComplete(ctx: SimContext): boolean {
  const story = ctx.state.story;
  const def = ctx.content.chapters[story.chapter];
  return !!def && def.gates.every((g) => story.gatesDone.includes(g.id));
}

// ---------------------------------------------------------------------------------------------- Versammlung and endings

export function canCallAssembly(ctx: SimContext): CommandResult {
  const story = ctx.state.story;
  if (story.assembly === 'ready') return OK;
  if (story.assembly === 'open') return no('busy');
  return story.ending !== null ? no('nothing') : no('requirements');
}

const assemblyCommand: Cmd<'story/assembly'> = {
  check: (ctx) => canCallAssembly(ctx),
  run(ctx) {
    ctx.state.story.assembly = 'open';
    ctx.emit({ type: 'story/assembly' });
  },
};

const endingCommand: Cmd<'story/ending'> = {
  check(ctx, cmd) {
    if (ctx.state.story.assembly !== 'open') return no('locked');
    const def = ENDING_IDS.includes(cmd.ending) ? ctx.content.endings[cmd.ending] : undefined;
    if (!def) return no('invalid');
    return ctx.req(def.requires) ? OK : no('requirements');
  },
  run(ctx, cmd) {
    const { state, content } = ctx;
    const def = content.endings[cmd.ending];
    state.story.ending = cmd.ending;
    state.story.assembly = 'closed';
    if (!state.legacy.endingsSeen.includes(cmd.ending)) state.legacy.endingsSeen.push(cmd.ending);
    ctx.apply(def.effects, 'ending');
    // every ending opens the endless game: it transforms the rules (epilogue), it never switches the loop off
    ctx.apply([{ k: 'unlockFeature', id: 'wunder' }, { k: 'unlockFeature', id: 'rings' }, { k: 'unlockFeature', id: 'legacy' }], 'ending');
    refreshRingEvents(ctx);
    ctx.emit({ type: 'story/ending', ending: cmd.ending });
    ctx.invalidateMods();
  },
};

export function endingAvailable(ctx: SimContext, id: EndingId): boolean {
  return ctx.req(ctx.content.endings[id]?.requires);
}

// ---------------------------------------------------------------------------------------------- Kandela: Splitter and Nachtgespräche

function kiSpeaks(ctx: SimContext): boolean {
  const ending = ctx.state.story.ending;
  return !ending || ctx.content.endings[ending].epilogue.kiVoice;
}

export function canNightTalk(ctx: SimContext): CommandResult {
  const { state, content } = ctx;
  if (!ctx.feature('nightTalks') || !kiSpeaks(ctx)) return no('locked');
  if (content.nightTalks.authored.length === 0 && !rt(ctx).dialogues.has(content.nightTalks.askAt.dialogue)) return no('nothing');
  if (ctx.phase !== 'nacht') return no('requirements');
  return state.story.nightTalks.lastNight === ctx.day ? no('cooldown') : OK;
}

function nextNightTalk(ctx: SimContext, index: number): DialogueId | undefined {
  const list = ctx.content.nightTalks.authored.filter((id) => rt(ctx).dialogues.has(id));
  if (list.length === 0) return undefined;
  if (index < list.length) return list[index];
  // after the last authored talk: again from the start, each cycle in its own seeded order
  const order = list.map((_, i) => i);
  const rng = localRng(ctx.state.seed, 'nacht:' + Math.floor(index / list.length));
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }
  return list[order[index % list.length]!];
}

const nightTalkCommand: Cmd<'story/nightTalk'> = {
  check: (ctx) => canNightTalk(ctx),
  run(ctx) {
    const { state, content } = ctx;
    const talks = state.story.nightTalks;
    const ask = content.nightTalks.askAt;
    const asks = ctx.flag(BINDUNG) >= ask.bindung && state.story.splitter >= ask.splitter && ctx.flag('und_du') === 0 && rt(ctx).dialogues.has(ask.dialogue);
    talks.lastNight = ctx.day;
    if (asks) {
      pushDialogue(ctx, ask.dialogue);              // »Und was willst du?«
      ctx.setFlag('und_du', 1);
    } else {
      const id = nextNightTalk(ctx, talks.count);
      if (id !== undefined) pushDialogue(ctx, id);
      talks.count += 1;
    }
    ctx.apply([{ k: 'flag', id: BINDUNG, op: 'add', v: ctx.flag(BINDUNG) >= BINDUNG_TALK_MAX ? 0 : 1, max: Math.max(BINDUNG_TALK_MAX, ctx.flag(BINDUNG)) }], 'nightTalk');
    ctx.setFlag('nachtgespraeche', ctx.flag('nachtgespraeche') + 1);
  },
};

// ---------------------------------------------------------------------------------------------- Echos

function addEcho(ctx: SimContext, id: string): void {
  const story = ctx.state.story;
  if (!rt(ctx).echos.has(id) || story.echos.some((e) => e.k === 'echo' && e.id === id)) return;
  story.echos.push({ k: 'echo', id, read: false });
  story.unread += 1;
  ctx.emit({ type: 'echo/found', index: story.echos.length - 1 });
}

function addAlltagsEcho(ctx: SimContext): void {
  const { state } = ctx;
  if (!echosStillForm(ctx)) return;
  const n = ext(ctx, 'alltagSeq') + 1;
  setExt(ctx, 'alltagSeq', n);
  state.story.echos.push({ k: 'alltag', seed: hashString(state.seed + ':alltag:' + state.legacy.run + ':' + n) & 0x7fffffff, read: false, faded: state.story.chapter >= FADED_FROM_CHAPTER });
  state.story.unread += 1;
  ctx.emit({ type: 'echo/found', index: state.story.echos.length - 1 });
}

const readEchoCommand: Cmd<'story/readEcho'> = {
  check(ctx, cmd) {
    const ref = ctx.state.story.echos[cmd.index];
    if (!ref) return no('not_found');
    return ref.read ? no('nothing') : OK;
  },
  run(ctx, cmd) {
    const { state, balance } = ctx;
    const ref = state.story.echos[cmd.index]!;
    ref.read = true;
    state.story.unread = Math.max(0, state.story.unread - 1);
    const table = balance.research.echoWissen;
    const base = ref.k === 'echo'
      ? rt(ctx).echos.get(ref.id)?.wissen ?? 0
      : (table[Math.min(state.story.chapter, table.length - 1)] ?? 0) * balance.research.alltagShare;
    const wissen = ctx.stat('echoWissen', base);
    if (wissen > 0) ctx.res.add('wissen', wissen);
    ctx.emit({ type: 'echo/read', index: cmd.index });
  },
};

const constellationCommand: Cmd<'story/constellation'> = {
  check(ctx, cmd) {
    if (!ctx.content.codex.sternbilder.includes(cmd.id)) return no('not_found');
    if (!ctx.state.codex.sternbilder.includes(cmd.id)) return no('locked');
    const name = typeof cmd.name === 'string' ? cmd.name.trim() : '';
    return name.length >= 1 && name.length <= NAME_MAX ? OK : no('invalid');
  },
  run(ctx, cmd) {
    ctx.state.story.constellations[cmd.id] = cmd.name.trim();
  },
};

// ---------------------------------------------------------------------------------------------- tutorial

export function tutorialStep(ctx: SimContext): TutorialStepDef | undefined {
  const id = ctx.state.story.tutorial.step;
  return id === null ? undefined : ctx.content.tutorial.find((s) => s.id === id);
}

function setTutorialStep(ctx: SimContext, id: string | null): void {
  const tut = ctx.state.story.tutorial;
  tut.step = id;
  if (id === null) {
    tut.done = true;
    tut.replay = false;
  }
  setExt(ctx, 'tutSince', id === null ? 0 : ctx.tick + 1);
  ctx.emit({ type: 'tutorial/step', id });
}

function tickTutorial(ctx: SimContext): void {
  const tut = ctx.state.story.tutorial;
  if (tut.step === null) return;
  const steps = ctx.content.tutorial;
  const at = steps.findIndex((s) => s.id === tut.step);
  const step = steps[at];
  if (!step) { setTutorialStep(ctx, null); return; }
  if (!ctx.req(step.completeWhen)) return;
  if (tut.replay && ctx.tick + 1 - ext(ctx, 'tutSince') < REPLAY_MIN_TICKS) return;
  if (!tut.replay && step.effects) ctx.apply(step.effects, 'tutorial');
  setTutorialStep(ctx, steps[at + 1]?.id ?? null);
}

const tutorialSkip: Cmd<'tutorial/skip'> = {
  check: (ctx) => (ctx.state.story.tutorial.step === null ? no('nothing') : OK),
  run(ctx) {
    const tut = ctx.state.story.tutorial;
    const steps = ctx.content.tutorial;
    if (!tut.replay) {
      // nothing may stay locked behind a skipped step: unlocks, the clock release and pools still happen
      for (let i = Math.max(0, steps.findIndex((s) => s.id === tut.step)); i < steps.length; i++) {
        ctx.apply((steps[i]!.effects ?? []).filter((e) => SKIP_KINDS.has(e.k)), 'tutorial');
      }
    }
    setTutorialStep(ctx, null);
  },
};

const tutorialRestart: Cmd<'tutorial/restart'> = {
  check(ctx) {
    if (ctx.content.tutorial.length === 0) return no('nothing');
    return ctx.state.story.tutorial.step === null ? OK : no('busy');
  },
  run(ctx) {
    ctx.state.story.tutorial.replay = true;         // a guide in the existing city: no effect is applied, no state is reset
    setTutorialStep(ctx, ctx.content.tutorial[0]!.id);
  },
};

// ---------------------------------------------------------------------------------------------- Aufholhilfe

function chapterProject(ctx: SimContext, chapter: number): MegaprojectDef | undefined {
  const all = ctx.content.megaprojects;
  for (const id of Object.keys(all) as MegaprojectId[]) if (all[id].kind === 'chapter' && all[id].chapter === chapter) return all[id];
  return undefined;
}

/** The good the chapter megaproject misses most (in SE), counting what is delivered and what is in stock. */
export function largestShortfall(ctx: SimContext, chapter: number): GoodId | null {
  const def = chapterProject(ctx, chapter);
  if (!def) return null;
  const progress = ctx.state.megaprojects.progress[def.id];
  const stage = progress?.stage ?? 0;
  let best: GoodId | null = null;
  let bestSe = 0;
  for (const g of GOODS) {
    let need = -(progress?.delivered[g] ?? 0) - ctx.res.get(g);
    for (let i = stage; i < def.stages.length; i++) need += def.stages[i]!.cost[g] ?? 0;
    const se = need * ctx.balance.se[g];
    if (se > bestSe + 1e-9) { bestSe = se; best = g; }
  }
  return best;
}

const catchKey = (chapter: number): string => 'catchUp.' + chapter;   // 1 offered · 2 accepted · 3 declined
const catchGood = (chapter: number): string => 'catchGood.' + chapter;

/** Once per chapter, voluntary and visible: offered when active play time exceeds catchUpFactor × the chapter's target and goods are still missing. */
function tickCatchUp(ctx: SimContext): void {
  const { state, balance } = ctx;
  const chapter = state.story.chapter;
  if (chapter < 1 || ext(ctx, catchKey(chapter)) !== 0 || !rt(ctx).dialogues.has(AUFHOLHILFE)) return;
  const target = balance.chapterTargetMinutes[chapter];
  if (target === undefined || !ctx.req({ k: 'chapterMinutes', min: balance.catchUpFactor * target })) return;
  const good = largestShortfall(ctx, chapter);
  if (good === null) return;
  setExt(ctx, catchKey(chapter), 1);
  setExt(ctx, catchGood(chapter), GOODS.indexOf(good) + 1);
  pushDialogue(ctx, AUFHOLHILFE);
}

function answerCatchUp(ctx: SimContext, accept: boolean): void {
  // the offer belongs to the chapter in which it was made
  let chapter = ctx.state.story.chapter;
  while (chapter > 0 && ext(ctx, catchKey(chapter)) !== 1) chapter--;
  if (chapter < 1) return;
  if (!accept) { setExt(ctx, catchKey(chapter), 3); return; }
  const good = GOODS[ext(ctx, catchGood(chapter)) - 1] ?? largestShortfall(ctx, chapter) ?? 'schrott';
  const node = generateCatchUpNode(ctx, chapter, good);
  setExt(ctx, catchKey(chapter), 2);
  ctx.emit({ type: 'story/catchUp', chapter, node: node.id });
}

export function catchUpOffer(ctx: SimContext): { node: string; good: GoodId } | null {
  const X = ctx.state.expeditions;
  for (let chapter = ctx.state.story.chapter; chapter >= 1; chapter--) {
    const s = ext(ctx, catchKey(chapter));
    const id = 'aufhol_' + chapter;
    const pending = s === 1 && ctx.state.story.inbox.some((i) => i.dialogue === AUFHOLHILFE);
    const open = s === 2 && X.ringNodes.some((n) => n.id === id) && !X.nodes[id]?.cleared;
    if (pending || open) return { node: id, good: GOODS[ext(ctx, catchGood(chapter)) - 1] ?? 'schrott' };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------- routed effects, lifecycle

/** Effect kinds the kernel forwards to sim-narrative (7.5). Expedition-only kinds never arrive here. */
export function applyStoryEffect(ctx: SimContext, e: Effect): void {
  const { state } = ctx;
  switch (e.k) {
    case 'echo': addEcho(ctx, e.id); break;
    case 'alltagsEcho': addAlltagsEcho(ctx); break;
    case 'specialist': join(ctx, e.id); break;
    case 'splitter':
      state.story.splitter += 1;
      if (e.bindung !== 0) ctx.setFlag(BINDUNG, ctx.flag(BINDUNG) + e.bindung);
      ctx.emit({ type: 'splitter/recovered', n: state.story.splitter });
      break;
    case 'revealNode': {
      const entry = state.expeditions.nodes[e.id] ?? (state.expeditions.nodes[e.id] = { cleared: false, revealed: false, forays: 0 });
      if (!entry.revealed) {
        entry.revealed = true;
        ctx.emit({ type: 'node/revealed', id: e.id });
      }
      break;
    }
    case 'dialogue': pushDialogue(ctx, e.id); break;
    case 'chronik':
      state.story.chronik.push({ day: ctx.day, key: e.key });
      if (state.story.chronik.length > CHRONIK_MAX) state.story.chronik.splice(0, state.story.chronik.length - CHRONIK_MAX);
      break;
    default: break;
  }
}

/** New game: the prologue starts, the first tutorial step is shown, owned legacy perks hand over their gifts. */
export function createStory(ctx: SimContext): void {
  const { state, content } = ctx;
  const story = state.story;
  story.unread = story.echos.filter((e) => !e.read).length;
  startChapter(ctx, 0);
  const first = content.tutorial[0];
  story.tutorial = first ? { step: first.id, done: false, replay: false } : { step: null, done: true, replay: false };
  if (first) setExt(ctx, 'tutSince', 1);
  for (const perk of content.legacyPerks) if (state.legacy.perks.includes(perk.id)) ctx.apply(perk.effects, 'legacy');
}

/** The endless rings open with feature `rings` (research ex6 or any ending). */
function ensureRing(ctx: SimContext): void {
  if (ctx.state.expeditions.ring === 0 && ctx.feature('rings')) generateRing(ctx, 1);
}

/** Once per second. */
export function tickStory(ctx: SimContext): void {
  tickTutorial(ctx);
  fireDialogues(ctx);
  checkGates(ctx);
  tickCatchUp(ctx);
  ensureRing(ctx);
}

export const storyCommands: {
  'story/ack': Cmd<'story/ack'>; 'story/readEcho': Cmd<'story/readEcho'>; 'story/assembly': Cmd<'story/assembly'>; 'story/ending': Cmd<'story/ending'>;
  'story/nightTalk': Cmd<'story/nightTalk'>; 'story/constellation': Cmd<'story/constellation'>; 'tutorial/skip': Cmd<'tutorial/skip'>; 'tutorial/restart': Cmd<'tutorial/restart'>;
} = {
  'story/ack': ackCommand, 'story/readEcho': readEchoCommand, 'story/assembly': assemblyCommand, 'story/ending': endingCommand,
  'story/nightTalk': nightTalkCommand, 'story/constellation': constellationCommand, 'tutorial/skip': tutorialSkip, 'tutorial/restart': tutorialRestart,
};
