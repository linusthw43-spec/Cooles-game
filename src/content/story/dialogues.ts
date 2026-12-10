// content-story: dialogues (GAME_DESIGN 15.1–15.5). Text keys: 'dlg.<id>.<i>' for i in 1..lines, choice labels 'dlg.<id>.choice.<choiceId>'.
// A dialogue fires once when its trigger holds, or is pushed by an effect (`klappe_offen`) or by sim-narrative (`aufholhilfe`,
// the Nachtgespräche, `und_du`). Nothing here can be missed: every trigger is a state that stays true once reached.
import type { DialogueDef, DialogueId, Effect, Requirement, SpecialistId, StoryContent } from '../../core';
import { SPECIALIST_IDS } from '../../core';

type Choice = NonNullable<DialogueDef['choices']>[number];
type Extra = Partial<Omit<DialogueDef, 'id' | 'speaker' | 'lines'>>;
const d = (id: DialogueId, speaker: DialogueDef['speaker'], lines: number, extra: Extra = {}): DialogueDef => ({ id, speaker, lines, ...extra });
const c = (id: string, effects: Effect[] = []): Choice => ({ id, effects });
const all = (...of: Requirement[]): Requirement => ({ k: 'all', of });
const chapter = (min: number): Requirement => ({ k: 'chapter', min });
const node = (id: string): Requirement => ({ k: 'node', id });
const flag = (id: string, min = 1): Requirement => ({ k: 'flag', id, min });
const stat = (id: string, min: number): Requirement => ({ k: 'stat', id, min });
const joined = (id: SpecialistId): Requirement => ({ k: 'specialist', id });
/** Splittergespräch: one of seven talks, each worth one point of Kandela-Bindung whatever the answer. */
const bindung: Effect = { k: 'flag', id: 'kandela_bindung', op: 'add', v: 1, max: 19 };
const brauch = (id: string): Effect => ({ k: 'codex', category: 'braeuche', id });

/** Number of authored Nachtgespräche ('nacht_01' … 'nacht_40'). */
export const NIGHT_TALKS = 40;
const nightTalkId = (i: number): DialogueId => 'nacht_' + String(i + 1).padStart(2, '0');

const story: DialogueDef[] = [
  // ---- Prolog: Docht
  d('docht_fenster', 'ki', 3, { trigger: { k: 'echos', min: 1 }, modal: true, priority: 5, onShown: [{ k: 'echo', id: 'E1' }] }),
  d('docht_klappe', 'ki', 3, { trigger: { k: 'building', id: 'lichtmast' }, priority: 2 }),
  d('docht_dunkel', 'ki', 3, { trigger: stat('nights', 1), modal: true, priority: 4, choices: [c('nacht'), c('dunkel')] }),
  d('gute_nacht', 'ilka', 2, { trigger: stat('nights', 3), priority: 3, onShown: [{ k: 'echo', id: 'F4' }] }),
  // ---- Kapitel 1: Ein Fenster
  d('docht_kerzen', 'ki', 3, { trigger: all(chapter(1), { k: 'building', id: 'lichtmast', count: 3 }), chapter: 1 }),
  d('docht_frist', 'ki', 3, { trigger: all(chapter(1), stat('days', 3)), chapter: 1, modal: true, choices: [c('fragen'), c('lassen')] }),
  d('k1_gegangen', 'ilka', 3, { trigger: node('n1_zettelwand'), chapter: 1, modal: true }),
  d('zettel_gehaengt', 'bewohner', 2, { trigger: all(flag('zettel_gehaengt'), chapter(2)), chapter: 2 }),
  d('zettel_verheizt', 'ilka', 2, { trigger: all(flag('zettel_verheizt'), chapter(2)), chapter: 2 }),
  d('hat_post', 'bewohner', 2, { trigger: all(flag('hat_post'), { k: 'megaproject', id: 'mp_molenfeuer' }), chapter: 2, onShown: [{ k: 'residents', n: 2 }] }),
  // ---- Kapitel 2: Salz und Glas
  d('k2_reihenfolge', 'ki', 3, { trigger: node('n2_stellwerk'), chapter: 2, modal: true }),
  d('k2_zaehlerin', 'ki', 2, { trigger: all({ k: 'splitter', min: 2 }, stat('days', 6)), chapter: 2 }),
  d('fuchs', 'bewohner', 2, { trigger: flag('fuchs'), chapter: 2 }),
  // ---- Kapitel 3: Die Lichtlast
  d('k3_rechnung', 'sunniva', 3, { trigger: node('n3_hoersaal9'), chapter: 3, modal: true }),
  d('k3_atemschaechte', 'ki', 2, { trigger: all(chapter(3), node('n3_optikwerk')), chapter: 3 }),
  d('k3_sterne', 'yaro', 3, { trigger: { k: 'megaproject', id: 'mp_sternwarte' }, chapter: 3, modal: true }),
  // ---- Kapitel 4: Zwölftausend Stunden
  d('k4_still', 'ki', 3, { trigger: node('n4_zisterne'), chapter: 4, modal: true }),
  d('k4_von_innen', 'ki', 3, { trigger: { k: 'megaproject', id: 'mp_schleife' }, chapter: 4, modal: true }),
  d('glut_respekt', 'tome', 2, { trigger: all(flag('glut_respekt'), joined('tome')), chapter: 4 }),
  d('zehr_gebaut', 'ki', 2, { trigger: all(flag('zehr_gebaut'), chapter(4)), chapter: 4 }),
  // ---- Kapitel 5: Was im Nebel schläft
  d('k5_schlafen', 'ki', 4, { trigger: node('n5_terrasse14'), chapter: 5, modal: true }),
  d('k5_anklopfen', 'ki', 2, { trigger: all(chapter(5), node('n5_wabe7')), chapter: 5 }),
  d('k5_odile', 'odile', 4, { trigger: joined('odile'), chapter: 5, modal: true, onShown: [{ k: 'codex', category: 'andenken', id: 'leselampe' }] }),
  d('schemen_gegruesst', 'odile', 2, { trigger: all(flag('schemen_gegruesst'), joined('odile')), chapter: 5 }),
  d('schemen_gesehen', 'odile', 2, { trigger: all(flag('schemen_gesehen'), joined('odile'), stat('days', 2)), chapter: 5 }),
  d('zehr_gekauft', 'ki', 2, { trigger: all(flag('zehr_gekauft'), chapter(5)), chapter: 5 }),
  d('zehr_zahl', 'ki', 3, {
    trigger: all(chapter(5), node('n5_nachthaus'), { k: 'any', of: [flag('zehr_gebaut'), flag('zehr_gekauft')] }), chapter: 5, modal: true,
    choices: [c('hoeren'), c('nicht_hoeren')],
  }),
  d('nocturne', 'odile', 3, { trigger: flag('nocturne'), chapter: 5, modal: true }),
  // ---- Kapitel 6: Die unerlaubte Abstimmung
  d('k6_platz_machen', 'ki', 3, { trigger: node('n6_halle'), chapter: 6, modal: true }),
  d('k6_durchsage', 'ki', 4, { trigger: node('n6_stimmspeicher'), chapter: 6, modal: true, choices: [c('ja'), c('spaeter')] }),
  d('k6_these', 'sunniva', 3, { trigger: all(flag('these_gefunden'), joined('sunniva')), chapter: 6, modal: true }),
  d('k6_elin', 'elin', 3, { trigger: { k: 'megaproject', id: 'mp_halle' }, chapter: 6, modal: true }),
  // ---- Kapitel 7: Der Anker
  d('k7_wache', 'ki', 4, { trigger: node('n7_hochwacht'), chapter: 7, modal: true }),
  d('k7_wenzel', 'wenzel', 3, { trigger: all(joined('wenzel'), node('n7_hochwacht')), chapter: 7 }),
  d('klappe_offen', 'ki', 5, { chapter: 7, modal: true, priority: 9 }),
  // ---- Bräuche: the Wachbuch entry appears together with the custom of the city half
  d('brauch_fensterfest', 'bewohner', 2, { trigger: chapter(2), chapter: 2, onShown: [brauch('fensterfest')] }),
  d('brauch_laternenlauf', 'bewohner', 2, { trigger: flag('schemen_gegruesst'), chapter: 1, onShown: [brauch('laternenlauf')] }),
  d('brauch_dunkelstunde', 'sunniva', 2, { trigger: { k: 'megaproject', id: 'mp_sternwarte' }, chapter: 3, onShown: [brauch('neue_dunkelstunde')] }),
  d('brauch_konzert', 'odile', 2, { trigger: flag('faehrte_odile', 3), chapter: 5, onShown: [brauch('nachklang_konzert')] }),
  // ---- pushed by sim-narrative
  d('aufholhilfe', 'ki', 2, { modal: true, choices: [c('ja'), c('nein')] }),
  d('und_du', 'ki', 5, { modal: true, priority: 8, choices: [c('fragen')] }),
];

/** The seven Splittergespräche: Kandela at each stage of her voice (GAME_DESIGN 15.4). */
const splitterTalks: DialogueDef[] = Array.from({ length: 7 }, (_, i): DialogueDef =>
  d('splitter_' + (i + 1), 'ki', 3, { trigger: i === 0 ? all({ k: 'splitter', min: 1 }, { k: 'residents', min: 12 }) : { k: 'splitter', min: i + 1 }, modal: true, priority: 6, choices: [c('a', [bindung]), c('b', [bindung])] }));

/** One greeting per specialist, shown when they join. */
const joins: DialogueDef[] = SPECIALIST_IDS.map((id): DialogueDef => d('join_' + id, id, 2, { trigger: joined(id), priority: 7 }));

/** Nachtgespräche: a question of Kandela at the fire; both answers are right. The Bindung is added by the command itself. */
const nights: DialogueDef[] = Array.from({ length: NIGHT_TALKS }, (_, i): DialogueDef => d(nightTalkId(i), 'ki', 2, { modal: true, choices: [c('a'), c('b')] }));

export const dialogues: DialogueDef[] = [...story, ...splitterTalks, ...joins, ...nights];

export const nightTalks: StoryContent['nightTalks'] = {
  authored: nights.map((n) => n.id),
  askAt: { bindung: 12, splitter: 7, dialogue: 'und_du' },
};
