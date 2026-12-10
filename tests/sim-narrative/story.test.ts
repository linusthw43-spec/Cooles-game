import { describe, expect, it } from 'vitest';
import type { ContentDB, EndingId, LegacyCarry } from '../../src/core';
import { createSim } from '../../src/sim/kernel';
import { narrativeSystem } from '../../src/sim/narrative';
import { FAKES, grant, makeTestContent } from '../fixtures';
import { lab, launch, playOut } from './lab';
import type { Lab } from './lab';

const inboxIds = (l: Lab): string[] => l.q.inbox().map((i) => i.def.id);
const ack = (l: Lab, dialogue: string, choice?: string): void => {
  const item = l.q.inbox().find((i) => i.def.id === dialogue);
  if (!item) throw new Error('no dialogue ' + dialogue);
  l.ok(choice === undefined ? { type: 'story/ack', inbox: item.item.id } : { type: 'story/ack', inbox: item.item.id, choice });
};

/** A city at the end of chapter 7 with the Versammlung ready. */
function eve(content?: ContentDB): Lab {
  const l = lab({ content });
  l.toChapter(7);
  l.flag('gate_7');
  l.seconds(1);
  return l;
}

describe('new game and tutorial', () => {
  it('create: the prologue starts, chapter 0 onStart is applied, the first step is shown', () => {
    const l = lab({ tutorial: true });
    expect(l.sim.state.story).toMatchObject({ chapter: 0, chapterStartTick: 0, tutorial: { step: 'kamera', done: false, replay: false }, assembly: 'closed', ending: null });
    expect(l.sim.state.res).toMatchObject({ schrott: 150, wasser: 40, nahrung: 40 });
    expect(l.sim.state.pop.residents).toBe(6);
    expect(l.sim.state.time.hold).toBe(true);
    expect(l.q.tutorial()).toMatchObject({ step: { id: 'kamera' }, text: 'Schritt: Kamera', replay: false });
    expect(l.q.chapter()).toEqual({ chapter: 0, complete: false, gates: [{ id: 'mast', done: false, focus: { k: 'building', id: 'lichtmast' } }] });
  });

  it('steps complete on their requirement and apply their effects (features, the clock hold)', () => {
    const l = lab({ tutorial: true });
    l.events();
    l.ok({ type: 'ui/note', id: 'camera_moved' });
    l.seconds(1);
    expect(l.q.tutorial()!.step).toMatchObject({ id: 'farbe', prompt: 'accent' });
    l.ok({ type: 'ui/note', id: 'accent_chosen' });
    l.seconds(1);
    expect(l.sim.state.unlocks.features).not.toContain('expeditions');
    l.place('lichtmast');
    l.seconds(1);
    expect(l.sim.state.unlocks.features).toContain('expeditions');
    expect(l.q.tutorial()!.step.id).toBe('segel');
    expect(l.sim.state.time.hold).toBe(true);
    l.place('solarsegel');
    l.seconds(1);
    expect(l.sim.state.time.hold).toBe(false);
    expect(l.sim.state.unlocks.features).toContain('forecast');
    l.ok({ type: 'ui/note', id: 'city_named' });
    l.seconds(1);
    expect(l.q.tutorial()).toBeNull();
    expect(l.sim.state.story.tutorial).toEqual({ step: null, done: true, replay: false });
    expect(l.eventsOf('tutorial/step').map((e) => e.id)).toEqual(['farbe', 'mast', 'segel', 'name', null]);
    expect(l.reason({ type: 'tutorial/skip' })).toBe('nothing');
  });

  it('tutorial/skip ends it and still applies the remaining unlocks and the clock release', () => {
    const l = lab({ tutorial: true });
    l.ok({ type: 'ui/note', id: 'camera_moved' });
    l.seconds(1);
    l.ok({ type: 'tutorial/skip' });
    expect(l.sim.state.story.tutorial).toEqual({ step: null, done: true, replay: false });
    expect(l.sim.state.unlocks.features).toEqual(expect.arrayContaining(['expeditions', 'forecast']));
    expect(l.sim.state.time.hold).toBe(false);
  });

  it('tutorial/restart walks the steps again as a guide: no effects, no reset, each step stays visible', () => {
    const l = lab({ tutorial: true });
    expect(l.reason({ type: 'tutorial/restart' })).toBe('busy');
    l.ok({ type: 'tutorial/skip' });
    l.ok({ type: 'ui/note', id: 'camera_moved' });
    l.place('lichtmast');
    l.seconds(2);
    const features = [...l.sim.state.unlocks.features];
    const buildings = l.sim.state.buildings.list.length;
    l.ok({ type: 'tutorial/restart' });
    expect(l.q.tutorial()).toMatchObject({ step: { id: 'kamera' }, replay: true });
    l.seconds(2);
    expect(l.q.tutorial()!.step.id).toBe('kamera');                             // already true, but shown for 3 s
    l.seconds(2);
    expect(l.q.tutorial()!.step.id).toBe('farbe');
    l.ok({ type: 'tutorial/skip' });
    expect(l.q.tutorial()).toBeNull();
    expect(l.sim.state.unlocks.features).toEqual(features);
    expect(l.sim.state.buildings.list.length).toBe(buildings);
    l.ok({ type: 'tutorial/restart' });
    l.ok({ type: 'ui/note', id: 'accent_chosen' });
    l.ok({ type: 'ui/note', id: 'city_named' });
    l.place('solarsegel');
    l.seconds(20);
    expect(l.sim.state.story.tutorial).toEqual({ step: null, done: true, replay: false });
    const empty = makeTestContent();
    empty.tutorial = [];
    const none = lab({ content: empty, tutorial: true });
    expect(none.sim.state.story.tutorial).toEqual({ step: null, done: true, replay: false });
    expect(none.reason({ type: 'tutorial/restart' })).toBe('nothing');
  });
});

describe('dialogues', () => {
  it('fires each eligible dialogue once, highest priority first, one per second; ack removes it', () => {
    const l = lab({ tutorial: true });
    l.place('lichtmast');
    l.events();
    l.seconds(1);
    expect(inboxIds(l)).toEqual(['willkommen']);
    l.seconds(1);
    expect(inboxIds(l)).toEqual(['willkommen', 'erster_mast']);
    expect(l.eventsOf('story/dialogue').map((e) => [e.dialogue, e.modal])).toEqual([['willkommen', false], ['erster_mast', true]]);
    const first = l.q.inbox()[0]!;
    expect(l.reason({ type: 'story/ack', inbox: 999 })).toBe('not_found');
    expect(l.reason({ type: 'story/ack', inbox: first.item.id, choice: 'gut' })).toBe('invalid');
    l.ok({ type: 'story/ack', inbox: first.item.id });
    const mast = l.q.inbox()[0]!;
    expect(l.reason({ type: 'story/ack', inbox: mast.item.id })).toBe('invalid');   // a choice is required
    expect(l.reason({ type: 'story/ack', inbox: mast.item.id, choice: 'nie' })).toBe('invalid');
    l.ok({ type: 'story/ack', inbox: mast.item.id, choice: 'gut' });
    expect(l.sim.state.flags.kandela_bindung).toBe(1);
    expect(inboxIds(l)).toEqual([]);
    l.seconds(5);
    expect(inboxIds(l)).toEqual([]);                                            // fired once
    expect(l.sim.state.story.fired).toEqual(['willkommen', 'erster_mast']);
    l.toChapter(2);
    l.seconds(2);
    expect(inboxIds(l)).toEqual(['spaet']);                                     // eligible from its chapter on
  });

  it('only one modal waits at a time; choices may have requirements; onShown is applied; effects can push dialogues', () => {
    const c = makeTestContent();
    c.dialogues.push(
      { id: 'zweites', speaker: 'ki', lines: 1, modal: true, trigger: { k: 'chapter', min: 0 }, priority: 1, onShown: [{ k: 'flag', id: 'gesehen', op: 'set', v: 1 }], choices: [{ id: 'frei', effects: [] }, { id: 'reich', effects: [], requires: { k: 'res', bundle: { photonik: 5 } } }] },
    );
    const l = lab({ content: c, tutorial: true });
    l.place('lichtmast');
    l.seconds(5);
    expect(inboxIds(l)).toEqual(['willkommen', 'zweites']);                     // erster_mast (modal) waits behind the open modal
    const z = l.q.inbox()[1]!;
    expect(l.reason({ type: 'story/ack', inbox: z.item.id, choice: 'reich' })).toBe('requirements');
    l.ok({ type: 'story/ack', inbox: z.item.id, choice: 'frei' });
    expect(l.sim.state.flags.gesehen).toBe(1);
    l.seconds(1);
    expect(inboxIds(l)).toEqual(['willkommen', 'erster_mast']);
    l.fx({ k: 'dialogue', id: 'nacht_1' }, { k: 'dialogue', id: 'gibt_es_nicht' });
    expect(inboxIds(l)).toEqual(['willkommen', 'erster_mast', 'nacht_1']);
    expect(l.q.inbox()[2]!.item.tick).toBe(l.sim.state.time.tick);
  });
});

describe('chapters', () => {
  it('gates are announced once; a complete chapter applies onComplete, advances and applies the next onStart', () => {
    const l = lab();
    l.events();
    l.minutes(1);
    l.place('lichtmast');
    l.seconds(1);
    expect(l.eventsOf('story/gate')).toEqual([{ type: 'story/gate', chapter: 0, gate: 'mast' }]);
    expect(l.eventsOf('story/chapterComplete')).toEqual([{ type: 'story/chapterComplete', chapter: 0 }]);
    expect(l.eventsOf('story/chapter')).toEqual([{ type: 'story/chapter', chapter: 1 }]);
    expect(l.sim.state.story).toMatchObject({ chapter: 1, gatesDone: [], chapterStartTick: l.sim.state.meta.playTicks });
    expect(l.sim.state.unlocks.features).toEqual(expect.arrayContaining(['research', 'specialists', 'funken']));
    expect(l.q.chronik()).toEqual([{ day: 0, text: 'Tag 1: Kapitel 0' }]);
    expect(l.q.chapter()).toMatchObject({ chapter: 1, complete: false, gates: [{ id: 'projekt', done: false }, { id: 'bewohner', done: false }] });
    l.fx({ k: 'residents', n: 20 });
    l.seconds(1);
    expect(l.q.chapter().gates.map((g) => g.done)).toEqual([false, true]);
    l.state.pop.residents = 3;                                                  // a gate that was met stays met
    l.seconds(1);
    expect(l.q.chapter().gates.map((g) => g.done)).toEqual([false, true]);
    l.state.megaprojects.progress.mp_altfeuer = { stage: 2, delivered: {}, partsUsed: 0 };
    l.seconds(1);
    expect(l.sim.state.story.chapter).toBe(2);
    expect(l.sim.state.unlocks.buildings).toContain('garten_der_namen');
    expect(l.sim.state.districts.glashafen.state).toBe('sighted');
  });

  it('chapter 7 does not end by itself: the Versammlung becomes ready and the city keeps running', () => {
    const l = lab();
    l.toChapter(7);
    expect(l.q.assembly()).toMatchObject({ state: 'closed', canCall: { ok: false, reason: 'requirements' } });
    expect(l.reason({ type: 'story/assembly' })).toBe('requirements');
    expect(l.reason({ type: 'story/ending', ending: 'morgen' })).toBe('locked');
    l.events();
    l.flag('gate_7');
    l.seconds(1);
    expect(l.sim.state.story).toMatchObject({ chapter: 7, assembly: 'ready', ending: null });
    expect(l.sim.state.flags.versammlung_offen).toBe(1);
    expect(l.eventsOf('story/assemblyReady').length).toBe(1);
    expect(l.q.chapter().complete).toBe(true);
    l.minutes(3);                                                               // as long as the player likes
    expect(l.sim.state.story.assembly).toBe('ready');
    expect(l.eventsOf('story/assemblyReady').length).toBe(1);
    expect(l.reason({ type: 'story/ending', ending: 'morgen' })).toBe('locked');
    playOut(l, launch(l, 'n1_apotheke'));
    l.ok({ type: 'story/assembly' });
    expect(l.eventsOf('story/assembly').length).toBe(1);
    expect(l.q.assembly()).toMatchObject({ state: 'open', canCall: { ok: false, reason: 'busy' } });
    expect(l.reason({ type: 'story/assembly' })).toBe('busy');
    expect(l.reason({ type: 'story/ending', ending: 'nacht' as EndingId })).toBe('invalid');
    expect(l.reason({ type: 'story/ending', ending: 'zwielicht' })).toBe('requirements');
    expect(l.reason({ type: 'story/ending', ending: 'waechter' })).toBe('requirements');
  });
});

describe('the four endings', () => {
  it('endings() always lists the four seats, with a hint for what is missing', () => {
    const l = lab();
    expect(l.q.endings()).toEqual([
      { id: 'morgen', available: true, hint: null }, { id: 'abend', available: true, hint: null },
      { id: 'zwielicht', available: false, hint: 'Für diesen Platz fehlt noch etwas.' }, { id: 'waechter', available: false, hint: 'Für diesen Platz fehlt noch etwas.' },
    ]);
  });

  const afterwards = (l: Lab, ending: EndingId): void => {
    expect(l.sim.state.story).toMatchObject({ ending, assembly: 'closed', chapter: 7 });
    expect(l.sim.state.legacy.endingsSeen).toEqual([ending]);
    expect(l.sim.state.unlocks.features).toEqual(expect.arrayContaining(['wunder', 'rings', 'legacy']));
    expect(l.eventsOf('story/ending')).toEqual([{ type: 'story/ending', ending }]);
    expect(l.reason({ type: 'story/assembly' })).toBe('nothing');
    expect(l.reason({ type: 'story/ending', ending: 'morgen' })).toBe('locked');
    expect(l.ctx.req({ k: 'ending' })).toBe(true);
    // the loop continues: time runs, rings open, expeditions go out and come home, dialogues and Echos keep working
    l.seconds(2);
    expect(l.sim.state.expeditions.ring).toBe(1);
    grant(l.sim, { nahrung: 5000, wasser: 5000, schrott: 5000 });
    const ringNode = l.q.nodes().find((n) => n.def.proc && n.state === 'available')!;
    playOut(l, launch(l, ringNode.def.id));
    expect(l.sim.state.expeditions.nodes[ringNode.def.id]!.cleared).toBe(true);
    playOut(l, launch(l, 'n1_apotheke'));
    expect(l.sim.state.specialists.ilka).toBeDefined();
    l.fx({ k: 'echo', id: 'B1' });
    expect(l.sim.state.story.echos.some((e) => e.k === 'echo' && e.id === 'B1')).toBe(true);
    const hash = l.sim.hash();
    expect(l.reload().sim.hash()).toBe(hash);
  };

  it('morgen: the epilogue transforms the rules through modifiers; the KI falls silent', () => {
    const l = eve();
    l.ok({ type: 'story/assembly' });
    l.events();
    expect(l.ctx.stat('solarOutput', 100)).toBe(100);
    l.ok({ type: 'story/ending', ending: 'morgen' });
    expect(l.ctx.stat('solarOutput', 100)).toBe(125);
    expect(l.q.chronik().pop()!.text).toContain('Ende morgen');
    afterwards(l, 'morgen');
    l.fx({ k: 'unlockFeature', id: 'nightTalks' });
    expect(l.q.nightTalk()).toMatchObject({ available: false, allowed: { ok: false, reason: 'locked' } });
  });

  it('abend: no new Alltags-Echos form, and the KI keeps the name Docht', () => {
    const l = eve();
    for (let i = 0; i < 5; i++) l.fx({ k: 'splitter', bindung: 0 });
    expect(l.q.kiName()).toBe('Kandela');
    l.ok({ type: 'story/assembly' });
    l.events();
    l.ok({ type: 'story/ending', ending: 'abend' });
    expect(l.q.kiName()).toBe('Docht');
    l.fx({ k: 'alltagsEcho' });
    expect(l.sim.state.story.echos).toEqual([]);
    afterwards(l, 'abend');
  });

  it('zwielicht needs the thesis, the Schwellenhaus and Odiles Faehrte; nothing of it can be missed', () => {
    const l = eve();
    l.ok({ type: 'story/assembly' });
    expect(l.reason({ type: 'story/ending', ending: 'zwielicht' })).toBe('requirements');
    l.flag('these_gefunden');
    l.place('schwellenhaus');
    l.fx({ k: 'specialist', id: 'odile' });
    l.flag('faehrte_test_odile', 2);
    l.seconds(3);                                                               // Faehrten keep advancing while the assembly is open
    expect(l.q.endings()[2]).toEqual({ id: 'zwielicht', available: true, hint: null });
    l.events();
    l.ok({ type: 'story/ending', ending: 'zwielicht' });
    expect(l.ctx.stat('pressure', 1)).toBeCloseTo(0.8);
    afterwards(l, 'zwielicht');
  });

  it('waechter needs Kandela-Bindung 12 and the question »Und was willst du?«', () => {
    const l = eve();
    l.fx({ k: 'unlockFeature', id: 'nightTalks' }, { k: 'splitter', bindung: 2 }, { k: 'splitter', bindung: 1 });
    expect(l.sim.state.flags.kandela_bindung).toBe(3);
    for (let night = 0; night < 12 && !l.q.endings()[3]!.available; night++) {
      l.toNight();
      l.ok({ type: 'story/nightTalk' });
    }
    expect(l.sim.state.flags).toMatchObject({ kandela_bindung: 12, und_du: 1 });
    expect(l.q.endings()[3]).toEqual({ id: 'waechter', available: true, hint: null });
    l.ok({ type: 'story/assembly' });
    l.events();
    l.ok({ type: 'story/ending', ending: 'waechter' });
    afterwards(l, 'waechter');
  });
});

describe('Kandela: Splitter, Bindung, Nachtgespraeche', () => {
  it('a Splitter counts, adds its Bindung and gives her name back with the fourth', () => {
    const l = lab();
    l.events();
    expect(l.q.kiName()).toBe('Docht');
    expect(l.q.tokens()).toEqual({ KI: 'Docht', Titel: 'Lichtwart', Stadt: l.sim.state.settings.name });
    l.fx({ k: 'splitter', bindung: 2 }, { k: 'splitter', bindung: 0 }, { k: 'splitter', bindung: 1 });
    expect(l.sim.state.story.splitter).toBe(3);
    expect(l.sim.state.flags.kandela_bindung).toBe(3);
    expect(l.eventsOf('splitter/recovered').map((e) => e.n)).toEqual([1, 2, 3]);
    expect(l.ctx.req({ k: 'splitter', min: 3 })).toBe(true);
    l.fx({ k: 'splitter', bindung: 0 });
    expect(l.q.kiName()).toBe('Kandela');
    l.fx({ k: 'dialogue', id: 'nacht_1' });
    l.ok({ type: 'game/name', name: 'Neuhafen' });
    expect(l.q.tokens()).toEqual({ KI: 'Kandela', Titel: 'Lichtwart', Stadt: 'Neuhafen' });
  });

  it('story/nightTalk: once per game-night, authored talks in order, then again in a seeded order; Bindung +1 up to 12', () => {
    const l = lab();
    expect(l.reason({ type: 'story/nightTalk' })).toBe('locked');
    l.fx({ k: 'unlockFeature', id: 'nightTalks' }, { k: 'clock', hold: false });
    expect(l.q.nightTalk()).toEqual({ available: false, bindung: 0, allowed: { ok: false, reason: 'requirements' } });   // it is day
    l.toNight();
    expect(l.q.nightTalk()).toEqual({ available: true, bindung: 0, allowed: { ok: true } });
    l.ok({ type: 'story/nightTalk' });
    expect(inboxIds(l)).toContain('nacht_1');
    expect(l.sim.state.flags).toMatchObject({ kandela_bindung: 1, nachtgespraeche: 1 });
    expect(l.sim.state.stats.nightTalks).toBe(1);
    expect(l.sim.state.story.nightTalks).toEqual({ count: 1, lastNight: l.sim.clock.day });
    expect(l.reason({ type: 'story/nightTalk' })).toBe('cooldown');
    ack(l, 'nacht_1');
    l.toNight();
    l.ok({ type: 'story/nightTalk' });
    expect(inboxIds(l)).toContain('nacht_2');
    ack(l, 'nacht_2');
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {                                               // nothing can be missed: they start over
      l.toNight();
      l.ok({ type: 'story/nightTalk' });
      const id = inboxIds(l).find((d) => d.startsWith('nacht_'))!;
      seen.push(id);
      ack(l, id);
    }
    expect(seen.slice(0, 2).sort()).toEqual(['nacht_1', 'nacht_2']);
    expect(seen.slice(2).sort()).toEqual(['nacht_1', 'nacht_2']);
    expect(l.sim.state.flags.kandela_bindung).toBe(6);
    l.flag('kandela_bindung', 12);
    l.toNight();
    l.ok({ type: 'story/nightTalk' });
    expect(l.sim.state.flags).toMatchObject({ kandela_bindung: 12, nachtgespraeche: 7 });
    l.flag('kandela_bindung', 15);                                              // a careful player is above 12 already: talks never lower it
    l.toNight();
    l.ok({ type: 'story/nightTalk' });
    expect(l.sim.state.flags.kandela_bindung).toBe(15);
  });

  it('with enough Bindung and Splitter the talk becomes the question, exactly once', () => {
    const l = lab();
    l.fx({ k: 'unlockFeature', id: 'nightTalks' }, { k: 'splitter', bindung: 3 });
    l.toNight();
    l.ok({ type: 'story/nightTalk' });
    expect(inboxIds(l)).toContain('und_du');
    expect(l.sim.state.flags.und_du).toBe(1);
    expect(l.sim.state.story.nightTalks.count).toBe(0);
    ack(l, 'und_du');
    l.toNight();
    l.ok({ type: 'story/nightTalk' });
    expect(inboxIds(l)).toEqual(expect.arrayContaining(['nacht_1']));
    expect(inboxIds(l)).not.toContain('und_du');
  });
});

describe('Echos, Nachleuchten, Wachbuch', () => {
  it('echo effects append without duplicates; reading grants stat(echoWissen, def.wissen) once', () => {
    const l = lab({ mods: [{ stat: 'echoWissen', op: 'mul', value: 0.2 }] });
    l.events();
    l.fx({ k: 'echo', id: 'C1' }, { k: 'echo', id: 'C1' }, { k: 'echo', id: 'gibt_es_nicht' }, { k: 'echo', id: 'A1' });
    expect(l.sim.state.story.echos).toEqual([{ k: 'echo', id: 'C1', read: false }, { k: 'echo', id: 'A1', read: false }]);
    expect(l.sim.state.story.unread).toBe(2);
    expect(l.eventsOf('echo/found').map((e) => e.index)).toEqual([0, 1]);
    expect(l.sim.state.stats.echosFound).toBe(2);
    expect(l.q.echo(0)).toEqual({ ref: { k: 'echo', id: 'C1', read: false }, title: 'Echo C1', place: 'Irgendwo in ' + l.sim.state.settings.name, body: 'Eine Stimme aus der Nacht des Verlöschens.', thread: 'Faden C', carrier: 'schrift' });
    expect(l.q.echo(9)).toMatchObject({ title: '', body: '' });
    expect(l.reason({ type: 'story/readEcho', index: 9 })).toBe('not_found');
    l.ok({ type: 'story/readEcho', index: 0 });
    expect(l.sim.state.res.wissen).toBeCloseTo(48);
    expect(l.sim.state.story.unread).toBe(1);
    expect(l.eventsOf('echo/read')).toEqual([{ type: 'echo/read', index: 0 }]);
    expect(l.reason({ type: 'story/readEcho', index: 0 })).toBe('nothing');
    expect(l.ctx.req({ k: 'echos', min: 2 })).toBe(true);
    expect(l.reload().sim.state.story.unread).toBe(1);
  });

  it('Alltags-Echos come from the grammar, are worth a fifth, and fade from chapter 5 on while old ones stay as they are', () => {
    const l = lab();
    l.toChapter(2);
    l.fx({ k: 'alltagsEcho' }, { k: 'alltagsEcho' });
    const [a, b] = l.sim.state.story.echos;
    expect(a).toMatchObject({ k: 'alltag', read: false, faded: false });
    expect(a).not.toEqual(b);
    expect(l.sim.state.stats.alltagFound).toBe(2);
    const shown = l.q.echo(0);
    expect(shown.body).toMatch(/^Rolle \d Moment \d Detail \d Geste \d$/);
    expect(shown.title).toMatch(/^Rolle \d$/);
    expect(l.q.echo(0)).toEqual(shown);
    l.ok({ type: 'story/readEcho', index: 0 });
    expect(l.sim.state.res.wissen).toBeCloseTo(40 * 0.2);
    l.toChapter(5);
    l.fx({ k: 'alltagsEcho' });
    expect(l.sim.state.story.echos[2]).toMatchObject({ k: 'alltag', faded: true });
    expect(l.q.echo(2).body).toContain('\u2026');
    expect(l.q.echo(0)).toEqual({ ...shown, ref: { ...shown.ref, read: true } });
  });

  it('the Nachleuchten gauge is an authored step per chapter minus the Zehrlicht loss, never a timer', () => {
    const l = lab();
    l.toChapter(4);
    expect(l.q.nachleuchten()).toBeNull();
    l.toChapter(5);
    expect(l.q.nachleuchten()).toEqual({ pct: 58, zehrLoss: 0 });
    l.minutes(5);
    expect(l.q.nachleuchten()).toEqual({ pct: 58, zehrLoss: 0 });
    l.state.light.zehrTicks = 14_400 * 2.5;
    expect(l.q.nachleuchten()).toEqual({ pct: 55.5, zehrLoss: 2.5 });
    l.state.light.zehrTicks = 14_400 * 500;
    expect(l.q.nachleuchten()).toEqual({ pct: 48, zehrLoss: 10 });
    l.toChapter(7);
    expect(l.q.nachleuchten()).toEqual({ pct: 32, zehrLoss: 10 });
  });

  it('constellations can be named once they are in the Wachbuch; the chronicle is capped', () => {
    const l = lab();
    const cmd = { type: 'story/constellation', id: 'wanderer', name: ' Der Lange Weg ' } as const;
    expect(l.reason({ ...cmd, id: 'unbekannt' })).toBe('not_found');
    expect(l.reason(cmd)).toBe('locked');
    l.fx({ k: 'codex', category: 'sternbilder', id: 'wanderer' });
    expect(l.reason({ ...cmd, name: '   ' })).toBe('invalid');
    expect(l.reason({ ...cmd, name: 'x'.repeat(25) })).toBe('invalid');
    l.ok(cmd);
    expect(l.sim.state.story.constellations).toEqual({ wanderer: 'Der Lange Weg' });
    for (let i = 0; i < 405; i++) l.fx({ k: 'chronik', key: 'ohne_text' });
    expect(l.sim.state.story.chronik.length).toBe(400);
    expect(l.q.chronik()[0]).toEqual({ day: 0, text: 'ohne_text' });
  });

  it('the mood at the Versammlung follows the population mix, normalised', () => {
    const l = lab();
    expect(l.q.assembly().mood).toEqual({ morgen: 1 / 1.5, abend: 0, zwielicht: 0.5 / 1.5, waechter: 0 });   // six Lichtsucher
    l.state.pop.byKind.lichtsucher = 0;
    expect(l.q.assembly().mood).toEqual({ morgen: 0, abend: 0, zwielicht: 0, waechter: 0 });
    l.state.pop.byKind.stille = 10;
    l.state.pop.byKind.glutleute = 20;
    const mood = l.q.assembly().mood;
    expect(mood).toEqual({ morgen: 0, abend: 20 / 40, zwielicht: 10 / 40, waechter: 10 / 40 });
    expect(l.q.assembly().speakers).toEqual([]);
  });
});

describe('legacy', () => {
  it('points = floor(LK / 1000) + 2 per ending seen + floor(achievements / 5), on top of what was carried', () => {
    const l = eve();
    expect(l.q.legacy()).toMatchObject({ points: 0, perks: [{ def: { id: 'altes_werkzeug' }, owned: false }, { def: { id: 'notgroschen' }, owned: false }], eide: [{ id: 'karges_licht' }] });
    l.sim.derived.econ.leuchtkraft = 3400;
    for (let i = 0; i < 11; i++) l.state.achievements['a' + i] = 1;
    expect(l.q.legacy().points).toBe(3 + 2);
    l.ok({ type: 'story/assembly' });
    l.ok({ type: 'story/ending', ending: 'morgen' });
    expect(l.q.legacy().points).toBe(3 + 2 + 2);
  });

  it('a new Wache carries perks, Eide, the Wachbuch and the endings seen; perks hand over their gifts once', () => {
    const content = makeTestContent();
    const legacy: LegacyCarry = {
      run: 1, perks: ['notgroschen', 'altes_werkzeug'], eide: ['karges_licht'], points: 4, endingsSeen: ['abend'],
      codex: { fundstuecke: ['spieluhr'], sternbilder: [], nachtleben: [], orte: [], lichtfarben: [], braeuche: [], andenken: [] },
      echos: [{ k: 'echo', id: 'A1', read: true }, { k: 'echo', id: 'B1', read: false }], constellations: { wanderer: 'Alt' },
    };
    const sim = createSim(content, { new: { seed: 3, nowMs: 0, title: 'lichtwartin', difficulty: 'standard', legacy } }, { systems: { ...FAKES, narrative: narrativeSystem }, debug: true });
    expect(sim.state.res.schrott).toBe(250);                                    // chapter start + Notgroschen
    expect(sim.state.story.unread).toBe(1);
    expect(sim.state.story.echos.length).toBe(2);
    expect(sim.q.narrative.tokens().Titel).toBe('Lichtwartin');
    const legacyQ = sim.q.narrative.legacy();
    expect(legacyQ.perks.map((p) => p.owned)).toEqual([true, true]);
    expect(legacyQ.points).toBe(4 + Math.floor(2 * 1.5));                       // one ending seen, raised by the Eid
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'echo', id: 'A1' }] });
    expect(sim.state.story.echos.length).toBe(2);
    sim.tick();
    // perk and Eid modifiers are part of the index
    const probe = lab({ content });
    expect(probe.ctx.stat('buildTime', 100)).toBe(100);
    expect(probe.ctx.stat('lightDraw', 100)).toBe(100);
    probe.state.legacy.perks.push('altes_werkzeug');
    probe.state.legacy.eide.push('karges_licht');
    probe.setMods([]);
    expect(probe.ctx.stat('buildTime', 100)).toBeCloseTo(90);
    expect(probe.ctx.stat('lightDraw', 100)).toBeCloseTo(120);
  });
});
