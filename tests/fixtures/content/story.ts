// Fixture story content: a compact arc with every mechanic flag (manual event, template, follow-up, rolled outcome, blueprint on a critical node, …).
import { POOL_IDS, SPECIALIST_IDS } from '../../../src/core';
import type {
  ChapterDef, DistrictId, EndingDef, EndingId, ExpeditionEventDef, ExpeditionNodeDef, PoolDef, PoolId, PoolKind, SpecialistDef, SpecialistId, StoryContent,
} from '../../../src/core';

const CHAPTER_DISTRICTS: (DistrictId | null)[] = [null, 'laternenviertel', 'glashafen', 'athenaeum', 'sohle', 'wabe', 'lichthof', 'anker'];

/** Chapter n (n >= 2) completes when the private flag `gate_<n>` is set, so tests can walk the arc with `debug/flag`. */
function makeChapters(): ChapterDef[] {
  return CHAPTER_DISTRICTS.map((district, chapter): ChapterDef => {
    if (chapter === 0) {
      return {
        chapter, district,
        gates: [{ id: 'mast', req: { k: 'building', id: 'lichtmast' }, focus: { k: 'building', id: 'lichtmast' } }],
        onStart: [{ k: 'res', bundle: { schrott: 150, wasser: 40, nahrung: 40 } }, { k: 'residents', n: 6 }, { k: 'pool', id: 'pool_k0_lichtsucher' }],
        onComplete: [{ k: 'chronik', key: 'kapitel_0' }],
      };
    }
    if (chapter === 1) {
      return {
        chapter, district,
        gates: [
          { id: 'projekt', req: { k: 'megaproject', id: 'mp_altfeuer' }, focus: { k: 'megaproject', id: 'mp_altfeuer' } },
          { id: 'bewohner', req: { k: 'residents', min: 20 } },
        ],
        onStart: [
          { k: 'unlockFeature', id: 'research' }, { k: 'unlockFeature', id: 'specialists' }, { k: 'unlockFeature', id: 'funken' },
          { k: 'unlockFeature', id: 'preserve' }, { k: 'unlockFeature', id: 'bulkTools' }, { k: 'unlockFeature', id: 'accentColors' },
          { k: 'unlockBuilding', id: 'kundschafterposten' }, { k: 'unlockBuilding', id: 'laternenplatz' }, { k: 'pool', id: 'pool_k1_lichtsucher' },
        ],
        onComplete: [{ k: 'unlockBuilding', id: 'garten_der_namen' }],
      };
    }
    const onStart: ChapterDef['onStart'] = district ? [{ k: 'sightDistrict', id: district }] : [];
    if (chapter === 2) onStart.push({ k: 'unlockFeature', id: 'trade' }, { k: 'unlockFeature', id: 'edicts' }, { k: 'unlockFeature', id: 'flood' });
    if (chapter === 5) onStart.push({ k: 'unlockFeature', id: 'stimmung' }, { k: 'unlockFeature', id: 'bedding' }, { k: 'unlockFeature', id: 'nightTalks' });
    if (chapter === 7) onStart.push({ k: 'unlockFeature', id: 'weather' }, { k: 'unlockBuilding', id: 'schwellenhaus' });
    return { chapter, district, gates: [{ id: 'weiter', req: { k: 'flag', id: 'gate_' + chapter } }], onStart, onComplete: [] };
  });
}

const TALENTS: SpecialistDef['expeditionTalent'][] = ['schluesselbund', 'pfiff', 'kurs_halten', 'belesen', 'zaeh', 'heilkunde', 'erinnerung', 'praezision'];
const STANCES: EndingId[] = ['morgen', 'abend', 'zwielicht', 'waechter'];

function makeSpecialists(): Record<SpecialistId, SpecialistDef> {
  const out = {} as Record<SpecialistId, SpecialistDef>;
  SPECIALIST_IDS.forEach((id, i) => {
    out[id] = {
      id, chapter: i,
      skills: { technik: 1 + (i % 4), spuersinn: (i + 1) % 5, wissen: (i + 2) % 5, zuspruch: (i + 3) % 5, ausdauer: 2 },
      lead: { categories: ['produktion'], mods: [{ stat: 'output', op: 'mul', value: 0.1 }] },
      expeditionTalent: TALENTS[i]!,
      faehrte: {
        steps: [{ k: 'specialist', id }, { k: 'flag', id: 'faehrte_test_' + id, min: 1 }, { k: 'flag', id: 'faehrte_test_' + id, min: 2 }],
        rewards: [[{ k: 'res', bundle: { wissen: 10 } }], [{ k: 'echo', id: 'P-I1' }], [{ k: 'codex', category: 'andenken', id: 'tasse' }]],
      },
      stance: { default: STANCES[i % 4]!, afterFaehrte: STANCES[(i + 1) % 4]! },
    };
  });
  out.ilka = {
    ...out.ilka,
    skills: { technik: 4, spuersinn: 2, wissen: 1, zuspruch: 2, ausdauer: 3 },
    lead: { categories: ['licht', 'energie'], mods: [{ stat: 'lightDraw', op: 'mul', value: -0.05 }] },
    onLeuchtfeuer: [{ stat: 'lightRadius', op: 'add', value: 1, building: 'leuchtfeuer' }],
    passive: [{ stat: 'buildTime', op: 'mul', value: -0.05 }],
  };
  return out;
}

function makeNodes(): ExpeditionNodeDef[] {
  return [
    {
      id: 'n1_apotheke', chapter: 0, tier: 1, sector: 'laternenviertel', kind: 'ruinenfeld', pos: [480, 520], links: [], critical: true, durationMin: 2, crew: [0, 2],
      free: true, events: ['ev01'], loot: { schrott: 40, bauteile: 6 }, rewards: [{ k: 'echo', id: 'A1' }, { k: 'specialist', id: 'ilka' }], streifzug: { durationMin: 5 },
    },
    {
      id: 'n1_zettelwand', chapter: 1, tier: 1, sector: 'laternenviertel', kind: 'signal', pos: [560, 470], links: ['n1_apotheke'], critical: true, durationMin: 6, crew: [0, 4],
      events: ['ev02', 'ev_person'], loot: { schrott: 60, lichtglas: 4 }, rewards: [{ k: 'blueprint', id: 'bp_relais' }, { k: 'res', bundle: { datenkerne: 3 } }, { k: 'splitter', bindung: 1 }],
    },
    {
      id: 'n1_depot', chapter: 1, tier: 1, sector: 'umland', kind: 'depot', pos: [400, 430], links: ['n1_apotheke'], critical: false, durationMin: 20, crew: [1, 4],
      events: ['ev_wurf'], loot: { schrott: 120, bauteile: 12 }, rewards: [{ k: 'res', bundle: { datenkerne: 1 } }], streifzug: { durationMin: 8 },
    },
    {
      id: 'n2_tor', chapter: 2, tier: 2, sector: 'glashafen', kind: 'tor', pos: [520, 700], links: ['n1_zettelwand'], requires: { k: 'chapter', min: 2 }, critical: true, durationMin: 12, crew: [0, 4],
      events: ['ev01'], loot: { bauteile: 30, lichtglas: 10 }, rewards: [{ k: 'openDistrict', id: 'glashafen' }, { k: 'res', bundle: { datenkerne: 4 } }],
    },
  ];
}

function makeEvents(): ExpeditionEventDef[] {
  const auto = { vorsichtig: 'a', ausgewogen: 'a', riskant: 'b' };
  return [
    {
      id: 'ev01', kind: 'authored', illustration: 'innenraum', auto,
      options: [
        { id: 'a', ok: [{ k: 'res', bundle: { schrott: 10 } }] },
        { id: 'b', check: { skill: 'technik', difficulty: 'leicht' }, ok: [{ k: 'res', bundle: { bauteile: 8 } }, { k: 'lootMul', pct: 20 }], fail: [{ k: 'rast', pct: 20 }] },
      ],
    },
    {
      id: 'ev02', kind: 'authored', illustration: 'strasse', auto,
      options: [
        { id: 'a', ok: [], then: 'ev02b' },
        { id: 'b', cost: { licht: 1 }, check: { skill: 'spuersinn', difficulty: 'schwer' }, ok: [{ k: 'lootMul', pct: 50 }], fail: [{ k: 'status', who: 'leader', status: 'erschoepft', minutes: 5 }] },
        { id: 'c', requires: { k: 'specialist', id: 'ilka', inTeam: true }, hideIfLocked: true, ok: [{ k: 'res', bundle: { wissen: 20 } }, { k: 'skill', id: 'technik', n: 1 }] },
      ],
    },
    { id: 'ev02b', kind: 'authored', illustration: 'strasse', auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'a' }, options: [{ id: 'a', ok: [{ k: 'proviant', n: -1 }] }, { id: 'b', cost: { proviant: 2 }, ok: [{ k: 'licht', n: 1 }] }] },
    {
      id: 'ev_person', kind: 'authored', illustration: 'begegnung', manual: true,
      options: [{ id: 'a', ok: [{ k: 'flag', id: 'zettel_gehaengt', op: 'set', v: 1 }] }, { id: 'b', ok: [{ k: 'flag', id: 'zettel_verheizt', op: 'set', v: 1 }, { k: 'res', bundle: { schrott: 30 } }] }],
    },
    {
      id: 'ev_wurf', kind: 'authored', illustration: 'halle', auto: { vorsichtig: 'b', ausgewogen: 'a', riskant: 'a' },
      options: [
        { id: 'a', ok: [], rolled: [{ weight: 3, effects: [{ k: 'res', bundle: { schrott: 50 } }], key: 'gut' }, { weight: 1, effects: [{ k: 'status', who: 'random', status: 'verletzt', minutes: 4 }], key: 'schlecht' }] },
        { id: 'b', ok: [] },
      ],
    },
    {
      id: 'pt_fund', kind: 'template', illustration: 'strasse', tags: ['fund'], auto,
      options: [{ id: 'a', ok: [{ k: 'res', bundle: { schrott: 20 } }] }, { id: 'b', check: { skill: 'spuersinn', difficulty: 'mittel' }, ok: [{ k: 'lootMul', pct: 25 }] }],
    },
    {
      id: 'pt_schemen', kind: 'template', illustration: 'schemen', tags: ['schemen'], needsDaemmer: true, auto,
      options: [{ id: 'a', ok: [] }, { id: 'b', check: { skill: 'zuspruch', difficulty: 'mittel' }, ok: [{ k: 'flag', id: 'schemen_gegruesst', op: 'set', v: 1 }], fail: [{ k: 'status', who: 'random', status: 'verdaemmert', minutes: 6 }] }],
    },
  ];
}

const POOL_KIND_BY_NAME: [string, PoolKind][] = [['lichtsucher', 'lichtsucher'], ['gefundene', 'gefundene'], ['heimkehrer', 'heimkehrer'], ['stille', 'stille'], ['glutleute', 'glutleute']];

function makePools(): Record<PoolId, PoolDef> {
  const out = {} as Record<PoolId, PoolDef>;
  for (const id of POOL_IDS) {
    const kind = POOL_KIND_BY_NAME.find(([name]) => id.endsWith(name))?.[1] ?? 'heimkehrer';
    out[id] = { id, size: id === 'pool_ring' || id === 'pool_wunder' ? 0 : id === 'pool_k0_lichtsucher' ? 6 : 30, kind };
  }
  out.pool_k5_stille = { id: 'pool_k5_stille', size: 150, kind: 'stille', needs: { building: 'wabensegment', maxLight: 2 } };
  return out;
}

function makeEndings(): Record<EndingId, EndingDef> {
  return {
    morgen: {
      id: 'morgen', effects: [{ k: 'chronik', key: 'ende_morgen' }],
      epilogue: { mods: [{ stat: 'solarOutput', op: 'mul', value: 0.25 }], sky: 'gold', kiVoice: false, daemmer: false, night: 'window', windowSeconds: 90, saum: 'bitte', flood: 'none' },
    },
    abend: {
      id: 'abend', effects: [{ k: 'chronik', key: 'ende_abend' }],
      epilogue: { mods: [{ stat: 'saumRate', op: 'mul', value: 0.5, phase: 'flood' }], sky: 'stars', kiVoice: true, daemmer: false, darkPressure: 0.75, night: 'cycle', saum: 'flocke', flood: 'sternennacht' },
    },
    zwielicht: {
      id: 'zwielicht', requires: { k: 'all', of: [{ k: 'flag', id: 'these_gefunden' }, { k: 'building', id: 'schwellenhaus' }, { k: 'flag', id: 'faehrte_odile', min: 3 }] },
      effects: [], epilogue: { mods: [{ stat: 'pressure', op: 'mul', value: -0.2 }], sky: 'normal', kiVoice: true, daemmer: true, night: 'cycle', saum: 'saumlicht', flood: 'flut' },
    },
    waechter: {
      id: 'waechter', requires: { k: 'all', of: [{ k: 'flag', id: 'kandela_bindung', min: 12 }, { k: 'flag', id: 'und_du' }] },
      effects: [], epilogue: { mods: [], sky: 'normal', kiVoice: false, daemmer: true, night: 'cycle', saum: 'saumlicht', flood: 'flut' },
    },
  };
}

export function makeTestStoryContent(): StoryContent {
  return {
    chapters: makeChapters(),
    dialogues: [
      { id: 'willkommen', speaker: 'ki', lines: 2, trigger: { k: 'chapter', min: 0 }, priority: 5 },
      { id: 'erster_mast', speaker: 'ki', lines: 1, trigger: { k: 'building', id: 'lichtmast' }, modal: true, choices: [{ id: 'gut', effects: [{ k: 'flag', id: 'kandela_bindung', op: 'add', v: 1, max: 12 }] }, { id: 'still', effects: [] }] },
      { id: 'aufholhilfe', speaker: 'ki', lines: 2, modal: true, choices: [{ id: 'ja', effects: [] }, { id: 'nein', effects: [] }] },
      { id: 'nacht_1', speaker: 'ki', lines: 2, modal: true },
      { id: 'nacht_2', speaker: 'ki', lines: 2, modal: true },
      { id: 'und_du', speaker: 'ki', lines: 3, modal: true, onShown: [{ k: 'flag', id: 'und_du', op: 'set', v: 1 }] },
      { id: 'spaet', speaker: 'erzaehler', lines: 1, chapter: 2, trigger: { k: 'residents', min: 1 } },
    ],
    echos: [
      { id: 'A1', thread: 'A', chapter: 0, carrier: 'lichtecho', wissen: 15 },
      { id: 'B3', thread: 'B', chapter: 0, carrier: 'schrift', wissen: 15, citySite: 'start' },
      { id: 'B1', thread: 'B', chapter: 1, carrier: 'aufzeichnung', wissen: 15, citySite: 'laternenviertel' },
      { id: 'C1', thread: 'C', chapter: 2, carrier: 'schrift', wissen: 40, citySite: 'glashafen' },
      { id: 'F1', thread: 'F', chapter: 1, carrier: 'splitter', wissen: 15 },
      { id: 'P-I1', thread: 'P', chapter: 1, carrier: 'aufzeichnung', wissen: 15, specialist: 'ilka' },
    ],
    specialists: makeSpecialists(),
    nodes: makeNodes(),
    events: makeEvents(),
    proc: {
      ortstypen: [{ key: 'speicher', sectors: ['umland', 'glashafen'], artikel: 'der' }, { key: 'passage', sectors: ['umland', 'laternenviertel'], artikel: 'die' }, { key: 'werk', sectors: ['umland'], artikel: 'das' }],
      adjektive: ['proc.adj.0', 'proc.adj.1', 'proc.adj.2'], zustaende: ['proc.zustand.0', 'proc.zustand.1'],
      begegnungen: ['proc.begegnung.0', 'proc.begegnung.1'], komplikationen: ['proc.komplikation.0', 'proc.komplikation.1'],
      templates: ['pt_fund', 'pt_schemen'], templatesByEnding: { morgen: ['pt_fund'], abend: ['pt_fund'] }, ringEvents: {},
      fensterbitten: [{ key: 'bitte.0', want: { building: 'gruenflaeche' } }, { key: 'bitte.1', want: { aura: 'kultur' } }, { key: 'bitte.2', want: { accent: 1 } }],
      alltag: { rollen: 3, momente: 3, details: 3, gesten: 3 },
      wunderOrte: [],
    },
    pools: makePools(),
    endings: makeEndings(),
    legacyPerks: [
      { id: 'altes_werkzeug', cost: 2, mods: [{ stat: 'buildTime', op: 'mul', value: -0.1 }], effects: [] },
      { id: 'notgroschen', cost: 1, mods: [], effects: [{ k: 'res', bundle: { schrott: 100 } }] },
    ],
    eide: [{ id: 'karges_licht', pointsMul: 1.5, mods: [{ stat: 'lightDraw', op: 'mul', value: 0.2 }] }],
    tutorial: [
      { id: 'kamera', completeWhen: { k: 'flag', id: 'ui_camera_moved' } },
      { id: 'farbe', prompt: 'accent', completeWhen: { k: 'flag', id: 'ui_accent_chosen' } },
      { id: 'mast', anchor: 'build.card.lichtmast', cell: 'leuchtfeuer', completeWhen: { k: 'building', id: 'lichtmast' }, effects: [{ k: 'unlockFeature', id: 'expeditions' }] },
      { id: 'segel', anchor: 'build.card.solarsegel', completeWhen: { k: 'building', id: 'solarsegel' }, effects: [{ k: 'clock', hold: false }, { k: 'unlockFeature', id: 'forecast' }] },
      { id: 'name', prompt: 'name', completeWhen: { k: 'flag', id: 'ui_city_named' } },
    ],
    nightTalks: { authored: ['nacht_1', 'nacht_2'], askAt: { bindung: 3, splitter: 1, dialogue: 'und_du' } },
    nachleuchten: { pctByChapter: [100, 100, 100, 100, 100, 58, 50, 42], zehrLossPerLampHour: 1, maxZehrLoss: 10 },
    assemblyMood: {
      lichtsucher: { morgen: 1, zwielicht: 0.5 }, gefundene: { morgen: 0.5, abend: 0.5 }, heimkehrer: { morgen: 1 }, stille: { abend: 1, zwielicht: 1 }, glutleute: { abend: 0.5, waechter: 0.5 },
    },
    fundstuecke: [{ id: 'spieluhr', decor: true }, { id: 'fahrschein', decor: false }],
    codex: {
      fundstuecke: ['spieluhr', 'fahrschein'], sternbilder: ['wanderer', 'kranz'], nachtleben: ['fuchs'], orte: ['n1_apotheke'], lichtfarben: ['altgold'], braeuche: ['laternenlauf'],
      andenken: ['fuchs', 'apfelbaum', 'mooskissen', 'feuerkorb', 'wellenzaehler', 'teleskop', 'zettelwand', 'tasse', 'leselampe', 'okular', 'glockenspiel', 'spiegel'],
    },
    ambient: { geruechte: [{ chapter: 0, keys: ['geruecht.0.0', 'geruecht.0.1'] }, { chapter: 1, keys: ['geruecht.1.0'] }], ruinNotes: 4, names: ['Mara', 'Jonte', 'Edda', 'Levin', 'Tilda', 'Oskar'] },
  };
}
