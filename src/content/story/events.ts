// content-story: expedition events (GAME_DESIGN 12.6, Anhang B) and the grammar tables of the endless rings (12.7).
// Text keys: 'ev.<id>.title' | '.intro' | '.<opt>.label' | '.<opt>.ok' | '.<opt>.fail' | '.<opt>.<rolledKey>'; templates also '.intro@morgen' | '.intro@abend'.
// Rules: every event has one option without cost, check and requirement; uniques (Echos of the story, blueprints, specialists,
// Splitter, gates) are never in an option; `manual` events are personal and always wait for the player; a follow-up (`then`)
// is inserted whatever the outcome, so its text never depends on the parent check.
import type { Difficulty, Effect, EventId, EventOptionDef, ExpeditionEventDef, IllustrationId, MegaprojectId, ProcTables, SkillId, SpecialistId } from '../../core';

type Bundle = Extract<Effect, { k: 'res' }>['bundle'];
const res = (bundle: Bundle): Effect => ({ k: 'res', bundle });
const wissen = (n: number): Effect => res({ wissen: n });
const flag = (id: 'schemen_gesehen' | 'schemen_gegruesst' | 'zettel_gehaengt' | 'zettel_verheizt' | 'hat_post' | 'glut_respekt' | 'zehr_gekauft' | 'fuchs', v = 1): Effect => ({ k: 'flag', id, op: 'set', v });
const klang = (v: 1 | 2 | 3): Effect => ({ k: 'flag', id: 'nocturne_klang', op: 'set', v });
/** Kandela-Bindung: how gently a Splitter was fetched (0–2). Together with the seven Splittergespräche at most 19. */
const bindung = (n: 1 | 2): Effect => ({ k: 'flag', id: 'kandela_bindung', op: 'add', v: n, max: 19 });
const z = (delta: number, days: number, key: string): Effect => ({ k: 'zuversicht', delta, days, key });
const rast = (pct: number): Effect => ({ k: 'rast', pct });
const licht = (n: number): Effect => ({ k: 'licht', n });
const proviant = (n: number): Effect => ({ k: 'proviant', n });
const lootMul = (pct: number): Effect => ({ k: 'lootMul', pct });
const skill = (id: SkillId, n = 1): Effect => ({ k: 'skill', id, n });
const leute = (n: number): Effect => ({ k: 'residents', n });
const alltag: Effect = { k: 'alltagsEcho' };
const andenken = (id: string): Effect => ({ k: 'codex', category: 'andenken', id });
const fundstueck = (id: string): Effect => ({ k: 'codex', category: 'fundstuecke', id });
const sternbild = (id: string): Effect => ({ k: 'codex', category: 'sternbilder', id });
const muede = (minutes = 10): Effect => ({ k: 'status', who: 'leader', status: 'erschoepft', minutes });
const verletzt = (who: 'leader' | 'random', minutes = 10): Effect => ({ k: 'status', who, status: 'verletzt', minutes });
const verdaemmert = (who: 'leader' | 'random', minutes = 10): Effect => ({ k: 'status', who, status: 'verdaemmert', minutes });

type Extra = Partial<Omit<EventOptionDef, 'id' | 'ok'>>;
const o = (id: string, ok: Effect[], extra: Extra = {}): EventOptionDef => ({ id, ok, ...extra });
const check = (s: SkillId, difficulty: Difficulty, fail?: Effect[]): Extra => (fail ? { check: { skill: s, difficulty }, fail } : { check: { skill: s, difficulty } });
const mit = (id: SpecialistId): Extra => ({ requires: { k: 'specialist', id, inTeam: true }, hideIfLocked: true });
const roll = (weight: number, key: string, effects: Effect[]): { weight: number; key: string; effects: Effect[] } => ({ weight, key, effects });

/** `auto`: the option ids the three Vorgaben pick (vorsichtig, ausgewogen, riskant), e.g. 'cab'; null = personal event (`manual`). */
function ev(id: EventId, illustration: IllustrationId, auto: string | null, options: EventOptionDef[], extra: Partial<ExpeditionEventDef> = {}): ExpeditionEventDef {
  const def: ExpeditionEventDef = { id, kind: 'authored', illustration, options, ...extra };
  if (auto === null) def.manual = true;
  else def.auto = { vorsichtig: auto.charAt(0), ausgewogen: auto.charAt(1), riskant: auto.charAt(2) };
  return def;
}
const pt = (id: EventId, illustration: IllustrationId, auto: string, tags: string[], options: EventOptionDef[], extra: Partial<ExpeditionEventDef> = {}): ExpeditionEventDef =>
  ev(id, illustration, auto, options, { kind: 'template', tags, ...extra });

// ------------------------------------------------------------------------------------------------ ev01–ev30 (GAME_DESIGN 12.6)
const authored: ExpeditionEventDef[] = [
  ev('ev01', 'innenraum', 'acb', [
    o('a', [res({ schrott: 40, nahrung: 12 })]),
    o('b', [res({ bauteile: 8, lichtglas: 2 })], check('technik', 'leicht', [res({ schrott: 10 }), licht(-1)])),
    o('c', [wissen(15), andenken('tasse')]),
  ]),
  ev('ev02', 'innenraum', 'bca', [
    o('a', [lootMul(25), alltag], check('technik', 'mittel', [licht(-1), rast(20)])),
    o('b', [res({ bauteile: 12 })]),
    o('c', [wissen(20), z(1, 3, 'aussicht')], check('ausdauer', 'leicht', [muede(10)])),
  ]),
  ev('ev03', 'schemen', null, [
    o('a', [alltag, flag('schemen_gesehen')], { cost: { licht: 1 }, ...check('spuersinn', 'mittel', []) }),
    o('b', [flag('schemen_gegruesst'), flag('schemen_gesehen')], check('zuspruch', 'mittel', [verdaemmert('random', 5)])),
    o('c', []),
    o('d', [flag('schemen_gesehen'), skill('spuersinn')], mit('yaro')),
  ], { needsDaemmer: true }),
  ev('ev04', 'halle', null, [
    o('a', [wissen(25)], { cost: { licht: 2 }, ...check('wissen', 'leicht', [wissen(10)]) }),
    o('b', [z(2, 10, 'post'), flag('hat_post')], check('spuersinn', 'mittel', [])),
    o('c', [flag('zettel_gehaengt'), z(3, 3, 'zettel'), andenken('zettelwand')]),
    o('d', [res({ schrott: 60 }), flag('zettel_verheizt'), z(-3, 3, 'zettel')]),
  ]),
  ev('ev05', 'strasse', 'cab', [
    o('a', [res({ schrott: 30, nahrung: 10 })]),
    o('b', [lootMul(30)], check('spuersinn', 'mittel', [muede(8)])),
    o('c', [wissen(20), fundstueck('fahrtenbuch')]),
  ]),
  ev('ev06', 'hafen', null, [
    o('a', [bindung(1), res({ lichtglas: 30 })], check('zuspruch', 'leicht', [])),
    o('b', [rast(20), bindung(2), andenken('wellenzaehler')]),
    o('c', [], check('technik', 'mittel', [licht(-1)])),
  ]),
  ev('ev07', 'hafen', 'abc', [
    o('a', [res({ lichtglas: 12 })]),
    o('b', [res({ bauteile: 30, legierung: 4 })], check('technik', 'mittel', [res({ bauteile: 8 }), rast(20)])),
    o('c', [], { rolled: [roll(50, 'konserven', [res({ nahrung: 60 })]), roll(30, 'leer', [res({ schrott: 15 })]), roll(20, 'kiste', [res({ lichtglas: 20 }), alltag])] }),
  ]),
  ev('ev08', 'hafen', 'dbc', [
    o('a', [res({ legierung: 6 }), z(2, 3, 'molenfeuer')], check('ausdauer', 'mittel', [muede(15)])),
    o('b', [res({ lichtglas: 10 })], check('technik', 'leicht', [res({ lichtglas: 3 })])),
    o('c', [z(3, 5, 'molenfeuer'), leute(2), alltag], { cost: { licht: 2 } }),
    o('d', [wissen(20)]),
  ]),
  ev('ev09', 'garten', 'cab', [
    o('a', [res({ nahrung: 180 }), lootMul(15)], check('wissen', 'mittel', [verletzt('random', 15)])),
    o('b', [], { rolled: [roll(60, 'suess', [res({ nahrung: 120 })]), roll(40, 'stiche', [res({ nahrung: 60 }), verletzt('leader', 10)])] }),
    o('c', [z(1, 3, 'honig')]),
    o('d', [res({ nahrung: 220 }), lootMul(15)], mit('jorinde')),
  ]),
  ev('ev10', 'garten', null, [
    o('a', [rast(20), res({ nahrung: 150 }), leute(6)]),
    o('b', [res({ nahrung: 100 }), leute(8)], check('zuspruch', 'schwer', [])),
    o('c', [res({ nahrung: 120 }), andenken('mooskissen'), leute(4)], { cost: { proviant: 3 } }),
    o('d', [leute(10)], mit('odile')),
  ]),
  ev('ev11', 'innenraum', null, [
    o('a', [rast(20), bindung(2)]),
    o('b', [bindung(1), wissen(150)], check('zuspruch', 'mittel', [])),
    o('c', [res({ photonik: 10 })]),
  ]),
  ev('ev12', 'garten', 'abd', [
    o('a', [res({ nahrung: 200 })]),
    o('b', [res({ nahrung: 80 }), z(2, 5, 'saat')]),
    o('c', [res({ nahrung: 120 }), alltag]),
    o('d', [res({ nahrung: 320 }), lootMul(10)], check('ausdauer', 'schwer', [res({ nahrung: 60 }), muede(20)])),
  ]),
  ev('ev13', 'himmel', null, [
    o('a', [], { ...check('ausdauer', 'mittel', [res({ bauteile: 20 })]), then: 'ev13b' }),
    o('b', [res({ photonik: 12 }), andenken('teleskop')], check('technik', 'mittel', [res({ photonik: 4 })])),
    o('c', [wissen(30)]),
  ]),
  ev('ev13b', 'himmel', null, [
    o('a', [wissen(60)]),
    o('b', [sternbild('laterne'), sternbild('langer_zug'), sternbild('motte')]),
    o('c', [andenken('okular')]),
  ]),
  ev('ev14', 'innenraum', 'aab', [
    o('a', [wissen(90)]),
    o('b', [res({ schrott: 80 }), z(-2, 3, 'pruefung')]),
    o('c', [wissen(160), skill('wissen')], mit('sunniva')),
  ]),
  ev('ev15', 'innenraum', 'cba', [
    o('a', [res({ legierung: 20, photonik: 6 })], check('technik', 'mittel', [res({ legierung: 6 })])),
    o('b', [wissen(200)]),
    o('c', [wissen(120), z(2, 5, 'nachtbund')]),
  ]),
  ev('ev16', 'maschine', 'bac', [
    o('a', [res({ legierung: 16 })], check('technik', 'mittel', [muede(15)])),
    o('b', [res({ lichtglas: 30 })]),
    o('c', [alltag, wissen(120)], check('spuersinn', 'mittel', [verdaemmert('random', 15)])),
  ], { needsDaemmer: true }),
  ev('ev17', 'tiefe', null, [
    o('a', [leute(4)], { cost: { proviant: 3 } }),
    o('b', [leute(8), flag('glut_respekt')], check('zuspruch', 'schwer', [proviant(-2)])),
    o('c', [], { rolled: [roll(60, 'frei', []), roll(40, 'wand', [licht(-2), muede(10)])] }),
    o('d', [leute(8), flag('glut_respekt')], mit('ilka')),
  ]),
  ev('ev18', 'begegnung', null, [
    o('a', [flag('zehr_gekauft')], { cost: { proviant: 3 } }),
    o('b', [wissen(80)], check('wissen', 'mittel', [])),
    o('c', [fundstueck('angesengtes_echo')], check('spuersinn', 'mittel', [])),
    o('d', []),
  ]),
  ev('ev19', 'tiefe', null, [
    o('a', [bindung(1)], check('zuspruch', 'mittel', [])),
    o('b', [rast(30), bindung(2)]),
    o('c', [res({ legierung: 12 })]),
  ]),
  ev('ev20', 'schemen', 'acb', [
    o('a', [], { rolled: [roll(70, 'wach', []), roll(30, 'mit', [verdaemmert('leader', 15)])] }),
    o('b', [alltag, wissen(40)], { cost: { licht: 2 }, ...check('spuersinn', 'mittel', [licht(-1), rast(40)]) }),
    o('c', [z(2, 3, 'verdaemmert')], { cost: { proviant: 1 }, ...check('zuspruch', 'mittel', [verdaemmert('leader', 15)]) }),
    o('d', [], mit('yaro')),
  ], { needsDaemmer: true, tags: ['schemen'] }),
  ev('ev21', 'halle', 'abc', [
    o('a', [wissen(180)]),
    o('b', [z(3, 5, 'halle'), alltag], { cost: { licht: 1 } }),
    o('c', [res({ photonik: 14, kernzellen: 1 })], check('spuersinn', 'mittel')),
  ]),
  ev('ev22', 'halle', null, [
    o('a', [rast(20), bindung(2)]),
    o('b', [bindung(1), wissen(250)], check('wissen', 'mittel', [])),
    o('c', [res({ photonik: 16 })]),
  ]),
  ev('ev23', 'innenraum', 'caa', [
    o('a', [lootMul(25)], check('spuersinn', 'leicht')),
    o('b', [andenken('fuchs'), flag('fuchs')], { cost: { proviant: 2 } }),
    o('c', [res({ nahrung: 40 })]),
  ]),
  ev('ev24', 'himmel', null, [
    o('a', [wissen(300)], { cost: { licht: 1 }, ...check('wissen', 'mittel', []) }),
    o('b', [z(3, 5, 'signal')]),
    o('c', []),
    o('d', [wissen(300), skill('technik')], mit('nuri')),
  ]),
  ev('ev25', 'maschine', 'baa', [
    o('a', [], { ...check('technik', 'mittel', [rast(15)]), then: 'ev25b' }),
    o('b', [res({ legierung: 30, photonik: 10 })]),
  ]),
  ev('ev25b', 'maschine', 'baa', [
    o('a', [], { ...check('ausdauer', 'mittel', [muede(15)]), then: 'ev25c' }),
    o('b', [res({ photonik: 14 })]),
  ]),
  ev('ev25c', 'himmel', 'baa', [
    o('a', [res({ kernzellen: 3 }), wissen(300)], check('spuersinn', 'schwer', [rast(20)])),
    o('b', [wissen(150)]),
  ]),
  ev('ev26', 'innenraum', 'cab', [
    o('a', [sternbild('kiepe'), wissen(90)], check('wissen', 'mittel', [wissen(30)])),
    o('b', [res({ photonik: 4 })]),
    o('c', [z(2, 3, 'sterne')]),
  ]),
  ev('ev27', 'innenraum', 'bac', [
    o('a', [leute(6), z(3, 5, 'post')], { cost: { proviant: 2 } }),
    o('b', [wissen(250), alltag]),
    o('c', [res({ schrott: 300 }), z(-2, 3, 'post')]),
  ]),
  ev('ev28', 'strasse', 'cba', [
    o('a', [], { rolled: [roll(55, 'kiepen', [lootMul(25)]), roll(25, 'ueberlebender', [leute(1)]), roll(20, 'schaufenster', [andenken('spiegel'), z(2, 3, 'spiegel')])] }),
    o('b', [lootMul(15)], { cost: { licht: 1 }, ...check('spuersinn', 'leicht', []) }),
    o('c', [rast(10)]),
    o('d', [lootMul(25), leute(2)], mit('nuri')),
  ], { needsDaemmer: true, tags: ['gegenlicht'] }),
  ev('ev29', 'begegnung', 'cab', [
    o('a', [res({ legierung: 14 })], { cost: { licht: 1 } }),
    o('b', [res({ photonik: 8 })], { cost: { proviant: 2 } }),
    o('c', [wissen(60)]),
  ]),
  ev('ev30', 'innenraum', null, [o('a', [klang(1)]), o('b', [klang(2)]), o('c', [klang(3)])]),
];

// ------------------------------------------------------------------------------------------------ ev31–ev52
// CONTRACT-GAP: GAME_DESIGN 12.6 names 30 events for 48 places and leaves 22 places (two of them Splitter) without an event of
// their own. Each of them gets one here, in the build of Anhang B.
const places: ExpeditionEventDef[] = [
  ev('ev31', 'innenraum', 'abb', [
    o('a', [res({ lichtglas: 6 })]),
    o('b', [res({ lichtglas: 10, bauteile: 6 })], check('technik', 'leicht', [res({ bauteile: 3 }), rast(20)])),
    o('c', [wissen(15)]),
  ]),
  ev('ev32', 'maschine', 'cab', [
    o('a', [lootMul(20)], check('technik', 'mittel', [licht(-1)])),
    o('b', [wissen(25)], { cost: { licht: 1 }, ...check('wissen', 'leicht', []) }),
    o('c', [rast(15)]),
  ], { tags: ['lichtschloss'] }),
  ev('ev33', 'innenraum', 'abc', [
    o('a', [wissen(40)]),
    o('b', [res({ bauteile: 24, legierung: 3 })], check('technik', 'mittel', [res({ bauteile: 8 })])),
    o('c', [lootMul(20)], check('spuersinn', 'leicht', [])),
  ]),
  ev('ev34', 'hafen', 'acb', [
    o('a', [res({ legierung: 8 })]),
    o('b', [res({ legierung: 16 })], check('technik', 'mittel', [muede(10)])),
    o('c', [wissen(40), lootMul(15)], check('ausdauer', 'leicht')),
  ]),
  ev('ev35', 'strasse', 'abc', [
    o('a', [rast(15)]),
    o('b', [lootMul(20)], { cost: { licht: 1 }, ...check('technik', 'leicht', []) }),
    o('c', [wissen(30), lootMul(10)], check('ausdauer', 'mittel', [verletzt('random', 10)])),
  ]),
  ev('ev36', 'halle', 'acb', [
    o('a', [wissen(60)]),
    o('b', [wissen(140)], check('wissen', 'mittel', [wissen(30)])),
    o('c', [wissen(110)], { cost: { licht: 1 } }),
  ]),
  ev('ev37', 'halle', null, [
    o('a', [rast(20), bindung(2)]),
    o('b', [bindung(1), wissen(90)], check('zuspruch', 'mittel', [])),
    o('c', [res({ photonik: 6 })]),
  ]),
  ev('ev38', 'maschine', 'abc', [
    o('a', [res({ lichtglas: 20 })]),
    o('b', [res({ photonik: 10 })], check('technik', 'mittel', [res({ photonik: 3 })])),
    o('c', [res({ photonik: 8 }), wissen(60)], { cost: { licht: 1 }, ...check('spuersinn', 'mittel', [licht(-1)]) }),
  ]),
  ev('ev39', 'begegnung', 'abc', [
    o('a', [rast(15), z(2, 3, 'glut')]),
    o('b', [wissen(120)]),
    o('c', [res({ nahrung: 120 }), lootMul(15)], check('ausdauer', 'mittel', [muede(15)])),
  ]),
  ev('ev40', 'tiefe', 'abc', [
    o('a', [wissen(100)]),
    o('b', [res({ legierung: 24 })], check('technik', 'mittel', [muede(15)])),
    o('c', [res({ photonik: 12 }), lootMul(15)], { cost: { licht: 2 }, ...check('ausdauer', 'mittel', [licht(-1), rast(20)]) }),
  ]),
  ev('ev41', 'tiefe', 'aab', [
    o('a', [wissen(160)]),
    o('b', [res({ photonik: 20 }), wissen(100)], check('technik', 'schwer', [rast(30)])),
    o('c', [wissen(220), z(2, 5, 'okonjo')], mit('ilka')),
  ]),
  ev('ev42', 'garten', 'abc', [
    o('a', [rast(15)]),
    o('b', [lootMul(20)], check('ausdauer', 'mittel', [muede(15)])),
    o('c', [res({ legierung: 20, photonik: 6 })], check('technik', 'mittel', [licht(-1)])),
  ]),
  ev('ev43', 'maschine', 'abc', [
    o('a', [wissen(200)]),
    o('b', [res({ kernzellen: 2 })], check('technik', 'mittel', [res({ photonik: 6 })])),
    o('c', [res({ kernzellen: 1 }), wissen(200)], { cost: { licht: 2 }, ...check('wissen', 'mittel', [licht(-1)]) }),
  ]),
  ev('ev44', 'strasse', 'acb', [
    o('a', [rast(20)]),
    o('b', [lootMul(20)], check('technik', 'mittel', [rast(30)])),
    o('c', [res({ photonik: 10 })], check('spuersinn', 'mittel', [licht(-1)])),
  ]),
  ev('ev45', 'halle', 'abc', [
    o('a', [wissen(180)]),
    o('b', [wissen(260)], { cost: { licht: 1 } }),
    o('c', [res({ photonik: 16, kernzellen: 1 })], check('technik', 'mittel')),
  ]),
  ev('ev46', 'innenraum', 'abc', [
    o('a', [wissen(220)]),
    o('b', [wissen(150), alltag]),
    o('c', [z(3, 5, 'antrag'), wissen(200)], check('spuersinn', 'mittel', [])),
  ]),
  ev('ev47', 'innenraum', 'bba', [
    o('a', [wissen(300)], check('technik', 'mittel', [wissen(120)])),
    o('b', [wissen(200)]),
    o('c', [wissen(350), skill('wissen')], mit('sunniva')),
  ]),
  ev('ev48', 'strasse', 'acb', [
    o('a', [rast(15)]),
    o('b', [lootMul(20)], check('ausdauer', 'mittel', [muede(20)])),
    o('c', [wissen(200)], check('wissen', 'leicht', [])),
  ]),
  ev('ev49', 'himmel', null, [
    o('a', [rast(20), bindung(2)]),
    o('b', [bindung(1), wissen(300)], check('zuspruch', 'mittel', [])),
    o('c', [res({ photonik: 20 })]),
  ]),
  ev('ev50', 'himmel', 'abc', [
    o('a', [wissen(250)]),
    o('b', [res({ kernzellen: 3 })], check('technik', 'mittel', [res({ photonik: 8 })])),
    o('c', [z(3, 5, 'ausblick'), alltag], { cost: { licht: 1 }, ...check('spuersinn', 'mittel', []) }),
  ]),
  ev('ev51', 'halle', 'acb', [
    o('a', [res({ legierung: 60 })]),
    o('b', [res({ kernzellen: 4 }), lootMul(20)], check('technik', 'schwer', [muede(30)])),
    o('c', [wissen(400)], check('wissen', 'mittel', [wissen(150)])),
  ]),
  ev('ev52', 'himmel', 'acb', [
    o('a', [wissen(300)]),
    o('b', [res({ photonik: 24, kernzellen: 2 })], check('technik', 'mittel', [rast(30)])),
    o('c', [wissen(200), lootMul(15)], { cost: { licht: 1 } }),
  ]),
];

// ------------------------------------------------------------------------------------------------ templates (rings, Aufholhilfe)
// Rewards of templates are relative (loot share, pools, rest), so they fit every tier. Texts of `pt_fund`, `pt_lichtschloss`,
// `pt_wasser`, `pt_tiefdaemmer`, `pt_lampenkaefer` and `pt_stille` only use {Ort} and may therefore stand at authored places too.
const templates: ExpeditionEventDef[] = [
  pt('pt_hindernis', 'strasse', 'bac', ['hindernis', 'irrweg'], [
    o('a', [lootMul(15)], check('ausdauer', 'mittel', [muede(10)])),
    o('b', [rast(15)]),
    o('c', [lootMul(20)], check('technik', 'mittel', [licht(-1)])),
    o('d', [lootMul(20)], mit('yaro')),
  ]),
  pt('pt_dilemma', 'innenraum', 'abc', ['dilemma'], [
    o('a', [wissen(300)]),
    o('b', [lootMul(25)]),
    o('c', [wissen(300), lootMul(25), rast(20)], { cost: { proviant: 3 } }),
  ]),
  pt('pt_stille', 'garten', 'bba', ['stille'], [
    o('a', [res({ nahrung: 60 }), andenken('apfelbaum')]),
    o('b', [z(2, 3, 'stille'), alltag]),
  ]),
  pt('pt_schemen', 'schemen', 'cab', ['schemen'], [
    o('a', [alltag, flag('schemen_gesehen')], { cost: { licht: 1 }, ...check('spuersinn', 'mittel', []) }),
    o('b', [flag('schemen_gegruesst'), z(2, 3, 'schemen')], check('zuspruch', 'mittel', [verdaemmert('random', 10)])),
    o('c', []),
  ], { needsDaemmer: true }),
  pt('pt_fund', 'strasse', 'aab', ['fund'], [
    o('a', [lootMul(10)]),
    o('b', [lootMul(30)], check('spuersinn', 'mittel', [])),
    o('c', [alltag]),
  ]),
  pt('pt_begegnung', 'begegnung', 'cba', ['begegnung'], [
    o('a', [lootMul(25)], { cost: { proviant: 2 } }),
    o('b', [skill('spuersinn'), alltag]),
    o('c', []),
  ]),
  pt('pt_lichtschloss', 'maschine', 'cab', ['lichtschloss'], [
    o('a', [lootMul(25)], check('technik', 'mittel', [licht(-1)])),
    o('b', [lootMul(25)], { cost: { licht: 2 } }),
    o('c', []),
  ]),
  pt('pt_wasser', 'hafen', 'cba', ['wasser'], [
    o('a', [lootMul(25)], check('ausdauer', 'mittel', [muede(10)])),
    o('b', [lootMul(15), rast(25)]),
    o('c', []),
  ]),
  pt('pt_tiefdaemmer', 'tiefe', 'bac', ['tiefdaemmer'], [
    o('a', [lootMul(20)], { cost: { licht: 2 } }),
    o('b', [rast(25)]),
    o('c', [lootMul(20)], check('spuersinn', 'mittel', [verdaemmert('random', 10)])),
  ], { needsDaemmer: true }),
  pt('pt_lampenkaefer', 'maschine', 'baa', ['lampenkaefer'], [
    o('a', [skill('technik'), lootMul(15)], check('technik', 'mittel', [licht(-1)])),
    o('b', [skill('spuersinn')]),
  ]),
  // ---- only after the ending »Abend«: ordinary darkness without fog, drifting Lichtflocken
  pt('pt_altdunkel', 'strasse', 'bac', ['altdunkel', 'irrweg'], [
    o('a', [lootMul(20)], { cost: { licht: 2 } }),
    o('b', [rast(20)]),
    o('c', [lootMul(20), skill('spuersinn')], check('spuersinn', 'mittel', [rast(10)])),
  ]),
  pt('pt_nachleuchten', 'himmel', 'bac', ['nachleuchten'], [
    o('a', [wissen(150)]),
    o('b', [z(2, 3, 'flocken'), flag('schemen_gegruesst')]),
    o('c', [lootMul(30)], check('spuersinn', 'mittel', [rast(15)])),
  ]),
  // ---- only after the ending »Morgen«: the Bleibenden are back in their windows
  pt('pt_fensterbitte', 'begegnung', 'bac', ['fensterbitte'], [
    o('a', [z(3, 5, 'bitte'), wissen(150)], { cost: { proviant: 2 } }),
    o('b', [z(1, 3, 'bitte')]),
    o('c', [skill('spuersinn'), lootMul(15)], check('zuspruch', 'leicht', [])),
  ]),
  pt('pt_bleibende', 'begegnung', 'bac', ['bleibende'], [
    o('a', [lootMul(25)]),
    o('b', []),
    o('c', [wissen(200), flag('schemen_gegruesst')]),
  ]),
];

// ------------------------------------------------------------------------------------------------ Wunder-Orte (rare one-offs of the rings, Anhang C.2)
// Authored, used once per city, written without fog so that they fit every ending.
const wunderOrte: ExpeditionEventDef[] = [
  ev('wo_kino', 'innenraum', 'cab', [
    o('a', [rast(20), alltag, z(3, 5, 'wunderort')]),
    o('b', [lootMul(30)], check('technik', 'mittel', [])),
    o('c', []),
  ]),
  ev('wo_schwimmbad', 'garten', 'aab', [o('a', [z(3, 5, 'wunderort')]), o('b', [res({ nahrung: 80 }), lootMul(15)])]),
  ev('wo_bibliothek_der_dinge', 'innenraum', 'aab', [o('a', [lootMul(30)]), o('b', [z(3, 5, 'wunderort'), alltag], { cost: { proviant: 1 } })]),
  ev('wo_karussell', 'strasse', 'cab', [
    o('a', [z(3, 5, 'wunderort'), rast(10)]),
    o('b', [lootMul(20), alltag], check('technik', 'leicht', [])),
    o('c', []),
  ]),
  ev('wo_baeckerei', 'begegnung', 'cab', [
    o('a', [res({ nahrung: 120 }), leute(1)]),
    o('b', [z(3, 5, 'wunderort'), alltag], { cost: { proviant: 2 } }),
    o('c', []),
  ]),
  ev('wo_stadtmodell', 'halle', 'cab', [
    o('a', [fundstueck('stadtmodell'), rast(25)]),
    o('b', [wissen(300)], check('technik', 'leicht', [])),
    o('c', [wissen(150)]),
  ]),
  ev('wo_chor', 'halle', 'baa', [o('a', [z(4, 5, 'wunderort'), alltag]), o('b', [wissen(200)])]),
  ev('wo_telefonzelle', 'strasse', 'cab', [
    o('a', [alltag, skill('spuersinn')]),
    o('b', [wissen(250)], check('wissen', 'mittel', [])),
    o('c', []),
  ]),
];

// ------------------------------------------------------------------------------------------------ Wunder families (stage 4 of a Wunder, GAME_DESIGN 16.3)
// Three ring events around each Wunder, all in one build: a safe gesture and a check with a bigger share.
const WUNDER: readonly [MegaprojectId, string, IllustrationId][] = [
  ['w_lichtdom', 'lichtdom', 'strasse'], ['w_weltenuhr', 'weltenuhr', 'hafen'], ['w_bibliothek', 'bibliothek', 'innenraum'],
  ['w_tiefenspeicher', 'tiefenspeicher', 'tiefe'], ['w_himmelsgarten', 'himmelsgarten', 'garten'], ['w_fernfeuer', 'fernfeuer', 'himmel'],
];
const FAMILY_SIZE = 3;
const FAMILY_SKILLS: readonly SkillId[] = ['technik', 'spuersinn', 'zuspruch'];
/** Ids of the ring events of a Wunder family: 'rw_<wunder>_<1..3>'. */
export const familyEvents = (key: string): EventId[] => Array.from({ length: FAMILY_SIZE }, (_, i) => 'rw_' + key + '_' + (i + 1));

const families: ExpeditionEventDef[] = WUNDER.flatMap(([, key, illustration]) => familyEvents(key).map((id, i): ExpeditionEventDef => ev(id, illustration, 'aab', [
  o('a', i === 0 ? [lootMul(10)] : i === 1 ? [z(2, 3, 'wunder'), alltag] : [wissen(300)]),
  o('b', [lootMul(30)], check(FAMILY_SKILLS[i]!, 'mittel', i === 0 ? [licht(-1)] : i === 1 ? [rast(15)] : [])),
], { tags: [key] })));

export const events: ExpeditionEventDef[] = [...authored, ...places, ...templates, ...wunderOrte, ...families];

// ------------------------------------------------------------------------------------------------ grammar tables
type Sector = ProcTables['ortstypen'][number]['sectors'][number];
const ort = (key: string, artikel: 'der' | 'die' | 'das', ...sectors: Sector[]): ProcTables['ortstypen'][number] => ({ key, artikel, sectors });
const keys = (prefix: string, n: number): string[] => Array.from({ length: n }, (_, i) => prefix + i);

/** How many Fensterbitten the Morgen ending knows ('proc.bitte.<i>'). */
const FENSTERBITTEN: ProcTables['fensterbitten'][number]['want'][] = [
  { building: 'brunnen' }, { building: 'gruenflaeche' }, { building: 'baumreihe' }, { building: 'lichtskulptur' }, { building: 'leuchtbanner' },
  { building: 'musterlampe' }, { building: 'laternenplatz' }, { building: 'gartendeck' }, { building: 'garten_der_namen' }, { building: 'fundsockel' },
  { aura: 'gruen' }, { aura: 'kultur' }, { accent: 0 }, { accent: 2 }, { accent: 3 }, { accent: 5 }, { accent: 7 }, { accent: 9 },
];

export const proc: ProcTables = {
  // 46 place types; name = »Der|Die|Das {Adjektiv} {Ort}« or »{Ort} {Nr.}« (ARCHITECTURE 12.4)
  ortstypen: [
    ort('waschsalon', 'der', 'umland', 'laternenviertel'), ort('kiosk', 'der', 'umland', 'laternenviertel'), ort('lampenladen', 'der', 'laternenviertel'),
    ort('strassenbahndepot', 'das', 'laternenviertel', 'umland'), ort('hinterhof', 'der', 'laternenviertel'), ort('schneiderei', 'die', 'laternenviertel', 'umland'),
    ort('kuehlhaus', 'das', 'glashafen'), ort('stellwerk', 'das', 'glashafen', 'umland'), ort('werft', 'die', 'glashafen'), ort('zollschuppen', 'der', 'glashafen'),
    ort('leuchtturm', 'der', 'glashafen', 'umland'), ort('fischhalle', 'die', 'glashafen'), ort('schleuse', 'die', 'glashafen', 'umland'),
    ort('hoersaal', 'der', 'athenaeum'), ort('lesesaal', 'der', 'athenaeum'), ort('sternkammer', 'die', 'athenaeum'), ort('druckerei', 'die', 'athenaeum', 'laternenviertel'),
    ort('mensa', 'die', 'athenaeum'), ort('labortrakt', 'der', 'athenaeum'), ort('kartenarchiv', 'das', 'athenaeum', 'lichthof'),
    ort('pumpwerk', 'das', 'sohle'), ort('glutkueche', 'die', 'sohle'), ort('stollen', 'der', 'sohle', 'umland'), ort('ventilkammer', 'die', 'sohle'),
    ort('pilzgewoelbe', 'das', 'sohle'), ort('schmiede', 'die', 'sohle', 'glashafen'), ort('zisterne', 'die', 'sohle'),
    ort('terrasse', 'die', 'wabe'), ort('palmenhaus', 'das', 'wabe'), ort('saatbank', 'die', 'wabe'), ort('klinikfluegel', 'der', 'wabe'),
    ort('dachgarten', 'der', 'wabe', 'umland'), ort('imkerei', 'die', 'wabe'), ort('wabenhof', 'der', 'wabe'),
    ort('amtsstube', 'die', 'lichthof'), ort('ratskeller', 'der', 'lichthof'), ort('standesamt', 'das', 'lichthof'), ort('kolonnade', 'die', 'lichthof'),
    ort('festsaal', 'der', 'lichthof', 'athenaeum'), ort('wahllokal', 'das', 'lichthof', 'umland'),
    ort('hangar', 'der', 'anker'), ort('wetterwarte', 'die', 'anker'), ort('seilkammer', 'die', 'anker'), ort('funkbaracke', 'die', 'anker', 'umland'),
    ort('startrampe', 'die', 'anker'), ort('windkanal', 'der', 'anker'),
  ],
  adjektive: keys('proc.adj.', 20),
  zustaende: keys('proc.zustand.', 11),
  begegnungen: keys('proc.begegnung.', 12),
  komplikationen: keys('proc.komplikation.', 12),
  templates: ['pt_hindernis', 'pt_dilemma', 'pt_stille', 'pt_schemen', 'pt_fund', 'pt_begegnung', 'pt_lichtschloss', 'pt_wasser', 'pt_tiefdaemmer', 'pt_lampenkaefer'],
  templatesByEnding: { abend: ['pt_altdunkel', 'pt_nachleuchten'], morgen: ['pt_fensterbitte', 'pt_bleibende'] },
  ringEvents: Object.fromEntries(WUNDER.map(([id, key]) => [id, familyEvents(key)])) as Partial<Record<MegaprojectId, EventId[]>>,
  fensterbitten: FENSTERBITTEN.map((want, i) => ({ key: 'proc.bitte.' + i, want })),
  alltag: { rollen: 40, momente: 50, details: 40, gesten: 25 },
  wunderOrte: wunderOrte.map((e) => e.id),
};
