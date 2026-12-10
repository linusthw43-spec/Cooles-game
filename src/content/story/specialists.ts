// content-story: the eight specialists (GAME_DESIGN 11) — skills, what they lead, expedition talent, Fährte and stance at the Versammlung.
// Text keys: 'spec.<id>.name' | '.role' | '.bio' | '.quote' | '.lead' | '.talent' | '.faehrte.<1..3>', 'assembly.<id>.<stance>.<1|2>'.
// Fährte steps are requirements on places, buildings and counters, never on a single event choice: no Fährte can be missed.
// CONTRACT-GAP: `lead.mods` are always applied with the scope of the led building, so city-wide effects of leading (travel time,
// trade ratio, Zuzug, Zuversicht) cannot be authored there; they are `passive` (active while the specialist is in the city and not
// on an expedition) and `lead` keeps the per-building part. The trade-off »lead an expedition or work in the city« stays intact.
import type { Effect, Requirement, SkillId, SpecialistDef, SpecialistId } from '../../core';
import { personalEcho } from './echos';

const skills = (technik: number, spuersinn: number, wissen: number, zuspruch: number, ausdauer: number): Record<SkillId, number> => ({ technik, spuersinn, wissen, zuspruch, ausdauer });
const joined = (id: SpecialistId): Requirement => ({ k: 'specialist', id });
const node = (id: string): Requirement => ({ k: 'node', id });
const all = (...of: Requirement[]): Requirement => ({ k: 'all', of });
const echo = (id: SpecialistId, step: 1 | 2 | 3): Effect => ({ k: 'echo', id: personalEcho(id, step) });
const fund = (id: string): Effect => ({ k: 'codex', category: 'fundstuecke', id });

export const specialists: Record<SpecialistId, SpecialistDef> = {
  ilka: {
    id: 'ilka', chapter: 0, skills: skills(5, 2, 2, 2, 3),
    lead: { categories: ['licht'], mods: [{ stat: 'lightRadius', op: 'add', value: 1 }, { stat: 'lightDraw', op: 'mul', value: -0.2 }] },
    onLeuchtfeuer: [{ stat: 'lightDraw', op: 'mul', value: -0.05 }],
    expeditionTalent: 'schluesselbund',
    // »Schlüssel Null«: hook 0 is empty; Okonjo's trail leads into the Sohle.
    faehrte: {
      steps: [all(joined('ilka'), node('n1_lampenwerk_keller')), node('n3_schacht9'), node('n4_ventilhalle')],
      rewards: [[echo('ilka', 1)], [echo('ilka', 2)], [echo('ilka', 3), fund('schluessel_null')]],
    },
    stance: { default: 'morgen', afterFaehrte: 'zwielicht' },
  },
  yaro: {
    id: 'yaro', chapter: 1, skills: skills(1, 5, 1, 2, 4),
    lead: { buildings: ['kundschafterposten'], mods: [{ stat: 'buildingEnergy', op: 'mul', value: -0.5 }] },
    passive: [{ stat: 'expTravelTime', op: 'mul', value: -0.15 }],
    expeditionTalent: 'pfiff',
    // »Ife«: the whole sky for the first time; then the street in which his mother verdämmerte.
    faehrte: {
      steps: [all(joined('yaro'), node('n3_kuppel')), { k: 'megaproject', id: 'mp_sternwarte' }, all({ k: 'chapter', min: 5 }, { k: 'stat', id: 'quellenBedded', min: 1 })],
      rewards: [[echo('yaro', 1)], [echo('yaro', 2), { k: 'codex', category: 'sternbilder', id: 'schwestern' }], [echo('yaro', 3), { k: 'zuversicht', delta: 2, days: 5, key: 'faehrte' }]],
    },
    stance: { default: 'abend', afterFaehrte: 'zwielicht' },
  },
  nuri: {
    id: 'nuri', chapter: 2, skills: skills(3, 3, 2, 4, 3),
    lead: { buildings: ['tauschposten', 'marktplatz'], mods: [{ stat: 'buildingEnergy', op: 'mul', value: -0.5 }] },
    passive: [{ stat: 'tradeRatio', op: 'min', value: 1.7 }, { stat: 'zuzugRate', op: 'mul', value: 0.2 }],
    expeditionTalent: 'kurs_halten',
    // »Die Liste«: coordinates at Boje 3; copies from the Zettelwand travel south; the first convoy comes home.
    faehrte: {
      steps: [all(joined('nuri'), node('n2_molenkopf')), node('n6_postamt'), { k: 'megaproject', id: 'mp_halle' }],
      rewards: [[echo('nuri', 1)], [echo('nuri', 2), fund('poststempel')], [echo('nuri', 3), { k: 'residents', n: 12 }]],
    },
    stance: { default: 'abend', afterFaehrte: 'morgen' },
  },
  sunniva: {
    id: 'sunniva', chapter: 3, skills: skills(2, 1, 5, 2, 1),
    lead: { buildings: ['labor', 'archiv'], mods: [{ stat: 'wissenOutput', op: 'mul', value: 0.25 }] },
    expeditionTalent: 'belesen',
    // »Marens Stimme«: three fragments of one Echo; the last one lies at the Saum of the own city.
    faehrte: {
      steps: [all(joined('sunniva'), { k: 'megaproject', id: 'mp_sternwarte', stage: 3 }), node('n5_wabe7'), all({ k: 'chapter', min: 5 }, { k: 'echos', min: 36 })],
      rewards: [[echo('sunniva', 1), fund('fenstertuch')], [echo('sunniva', 2)], [echo('sunniva', 3)]],
    },
    stance: { default: 'morgen', afterFaehrte: 'abend' },
  },
  tome: {
    id: 'tome', chapter: 4, skills: skills(3, 2, 1, 4, 5),
    lead: {
      buildings: ['kantine', 'hydrokultur', 'pilzkeller', 'algenbecken', 'gewaechshaus'],
      mods: [{ stat: 'output', op: 'mul', value: 0.2 }],
    },
    passive: [{ stat: 'zuversicht', op: 'add', value: 3, phase: 'nacht' }],
    expeditionTalent: 'zaeh',
    // »Das Schuldbuch«: the city owes Sohle-West 12 240 hours of light. Every lit level strikes hours.
    faehrte: {
      steps: [all(joined('tome'), { k: 'district', id: 'sohle', state: 'lit' }), { k: 'lit', district: 'sohle', min: 0.5 }, { k: 'lit', district: 'sohle', min: 0.85 }],
      rewards: [[echo('tome', 1)], [echo('tome', 2), fund('glutpfanne')], [echo('tome', 3), { k: 'codex', category: 'andenken', id: 'feuerkorb' }, { k: 'zuversicht', delta: 3, days: 10, key: 'faehrte' }]],
    },
    stance: { default: 'abend', afterFaehrte: 'morgen' },
  },
  jorinde: {
    id: 'jorinde', chapter: 5, skills: skills(1, 3, 3, 4, 2),
    lead: {
      buildings: ['gewaechshaus', 'gartendeck', 'klinik'],
      mods: [{ stat: 'output', op: 'mul', value: 0.2 }],
    },
    passive: [{ stat: 'greeneryGrowth', op: 'mul', value: 1 }],
    expeditionTalent: 'heilkunde',
    // »Das Schläferbuch«: the book of the Stillen with eleven thousand overheard dreams.
    faehrte: {
      steps: [joined('jorinde'), { k: 'stat', id: 'arrived.stille', min: 20 }, { k: 'stat', id: 'quellenBedded', min: 2 }],
      rewards: [[echo('jorinde', 1)], [echo('jorinde', 2)], [echo('jorinde', 3), { k: 'alltagsEcho' }]],
    },
    stance: { default: 'abend', afterFaehrte: 'zwielicht' },
  },
  odile: {
    id: 'odile', chapter: 5, skills: skills(0, 3, 4, 5, 0),
    lead: {
      categories: ['wohnen'], buildings: ['laternenplatz', 'marktplatz', 'gartendeck', 'lichtdeck', 'garten_der_namen', 'schule', 'archiv'],
      mods: [{ stat: 'comfort', op: 'add', value: 1 }],
    },
    passive: [{ stat: 'zuversicht', op: 'add', value: 3 }, { stat: 'echoWissen', op: 'mul', value: 0.25 }],
    expeditionTalent: 'erinnerung',
    // »Nocturne für eine Stadt ohne Nacht«: three night sounds (frogs, tides, the wind in the anchor cable); first performance in the Palmenhaus.
    faehrte: {
      steps: [
        all(joined('odile'), { k: 'building', id: 'gartendeck' }),
        { k: 'specialistAt', id: 'odile', building: 'hausboot' },
        all({ k: 'megaproject', id: 'mp_anker', stage: 3 }, { k: 'landmark', id: 'palmenhaus' }),
      ],
      rewards: [
        [echo('odile', 1), { k: 'codex', category: 'nachtleben', id: 'laubfrosch' }],
        [echo('odile', 2)],
        [echo('odile', 3), { k: 'flag', id: 'nocturne', op: 'set', v: 1 }, { k: 'codex', category: 'andenken', id: 'glockenspiel' }, { k: 'codex', category: 'lichtfarben', id: 'odiles_violett' }],
      ],
    },
    stance: { default: 'zwielicht', afterFaehrte: 'zwielicht' },
  },
  wenzel: {
    id: 'wenzel', chapter: 7, skills: skills(5, 3, 3, 0, 2),
    lead: { categories: ['energie'], mods: [{ stat: 'energyOutput', op: 'mul', value: 0.2 }] },
    expeditionTalent: 'praezision',
    // »Antwort von oben«: his signal book; the climbing cabin; what the sky did all those nights.
    faehrte: {
      steps: [joined('wenzel'), node('n7_steigkabine'), node('n7_hochwacht')],
      rewards: [[echo('wenzel', 1)], [echo('wenzel', 2), fund('morselampe')], [echo('wenzel', 3), { k: 'zuversicht', delta: 3, days: 10, key: 'faehrte' }]],
    },
    stance: { default: 'morgen', afterFaehrte: 'morgen' },
  },
};
