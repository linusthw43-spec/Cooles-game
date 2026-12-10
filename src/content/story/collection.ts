// content-story: the Wachbuch collections (GAME_DESIGN 16.2) and the ambient text systems (Anhang C.2).
// Text keys: 'codex.<category>.<id>.name' | '.desc', 'geruecht.<chapter>.<i>', 'ruin.note.<i>'.
import type { FundstueckDef, StoryContent } from '../../core';

const fund = (id: string, decor = true): FundstueckDef => ({ id, decor });

/** 30 Fundstücke. `decor`: can stand on a Fundsockel; flat paper things cannot. Ids never collide with the Andenken ids. */
export const fundstuecke: FundstueckDef[] = [
  fund('uhr_0312'), fund('schluessel_null'), fund('dunkle_laterne'), fund('linie4_schild'), fund('fenstertuch'), fund('kranz_ii_blatt', false),
  fund('stadtmodell'), fund('angesengtes_echo'), fund('pruefstempel'), fund('apothekerwaage'), fund('kreidestueck', false), fund('bojenglocke'),
  fund('schablone', false), fund('fahrtenbuch', false), fund('kurbelgriff'), fund('hoersaalklingel'), fund('glutpfanne'), fund('zollmarke', false),
  fund('staubglas'), fund('ventilrad'), fund('saatkiste'), fund('honigglas'), fund('druckletter'), fund('ratsglocke'),
  fund('stimmkarte', false), fund('poststempel'), fund('morselampe'), fund('steigeisen'), fund('spiegelscherbe'), fund('logbuch', false),
];

/** The twelve Andenken (ARCHITECTURE 14.6): small things that only one particular choice brings into the city. */
export const ANDENKEN_IDS: readonly string[] = ['fuchs', 'apfelbaum', 'mooskissen', 'feuerkorb', 'wellenzaehler', 'teleskop', 'zettelwand', 'tasse', 'leselampe', 'okular', 'glockenspiel', 'spiegel'];

/** Sternbilder the player names: the Wachbuch shows the own name instead of the entry name. */
export const OWN_CONSTELLATIONS: readonly string[] = ['unbenannt_1', 'unbenannt_2', 'unbenannt_3'];

export const codex: StoryContent['codex'] = {
  fundstuecke: fundstuecke.map((f) => f.id),
  sternbilder: ['laterne', 'langer_zug', 'schwestern', 'motte', 'ilkas_schluessel', 'kiepe', 'kran', 'glutkorb', 'boje', ...OWN_CONSTELLATIONS],
  nachtleben: ['nachtkerze', 'grille', 'igel', 'fuchs', 'waldkauz', 'nachtigall', 'zwergfledermaus', 'leuchtmoos', 'nachtfalter', 'laubfrosch', 'gluehwuermchen', 'siebenschlaefer'],
  orte: ['laternenviertel', 'glashafen', 'athenaeum', 'sohle', 'wabe', 'lichthof', 'anker'],
  lichtfarben: ['hafengruen', 'deckenblau', 'odiles_violett', 'kranzweiss'],     // accents 8..11 of content-city, in that order
  braeuche: ['fensterfest', 'laternenlauf', 'neue_dunkelstunde', 'nachklang_konzert'],   // the four customs of content-city
  andenken: [...ANDENKEN_IDS],
};

/** Rumours per chapter: what the residents are sure of — until the chapter overturns it (15.1, 15.3). */
const GERUECHTE_PER_CHAPTER = 6;
export const RUIN_NOTES = 60;

export const ambient: StoryContent['ambient'] = {
  geruechte: [0, 1, 2, 3, 4, 5, 6, 7].map((chapter) => ({
    chapter,
    keys: Array.from({ length: GERUECHTE_PER_CHAPTER }, (_, i) => 'geruecht.' + chapter + '.' + i),
  })),
  ruinNotes: RUIN_NOTES,
  // First names for residents, teams and generated texts ({Name}, {Bewohner}). Never used with a pronoun.
  names: [
    'Mirjam', 'Jonte', 'Edda', 'Levin', 'Tilda', 'Oskar', 'Amara', 'Bruno', 'Cosima', 'Dariusz', 'Elif', 'Fiete', 'Greta', 'Hakon', 'Ines', 'Jaro',
    'Kaja', 'Lorenz', 'Malin', 'Nando', 'Oda', 'Pavel', 'Quirin', 'Runa', 'Samir', 'Thea', 'Ulrik', 'Vesna', 'Wim', 'Xenia', 'Yusuf', 'Zora',
    'Anouk', 'Benno', 'Chiara', 'Deniz', 'Emeka', 'Frida', 'Goran', 'Hanna', 'Idris', 'Jule', 'Kofi', 'Lene', 'Mats', 'Nilufar', 'Ole', 'Pia',
    'Rasmus', 'Selma', 'Tarek', 'Ulla', 'Viktor', 'Wanda', 'Yara', 'Zeno', 'Adjoa', 'Bela', 'Carla', 'Dragan', 'Enno', 'Fatou', 'Gesa', 'Henrik',
    'Ilse', 'Janko', 'Kerstin', 'Luan', 'Mareike', 'Noor', 'Otis', 'Ragna', 'Sven', 'Tamar', 'Veit', 'Wiebke', 'Aylin', 'Bosse', 'Dunja', 'Folke',
  ],
};
