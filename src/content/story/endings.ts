// content-story: the four endings (GAME_DESIGN 15.5). No ending switches the game off: each epilogue turns the loop
// (which pickup the Saum gives, what replaces the Dämmerflut, whether the night is a cycle or a chosen window).
// Text keys: 'ending.<id>.name' | '.summary' | '.hint' | '.text.<1..ENDING_TEXT_LINES>' | '.last'.
import type { Effect, EndingDef, EndingId, PoolKind } from '../../core';

/** Number of 'ending.<id>.text.<i>' paragraphs every ending has. */
export const ENDING_TEXT_LINES = 5;

// The kernel-side command unlocks these too; they are repeated here so that the content alone says what an ending opens (table 5.2a).
const endless: Effect[] = [{ k: 'unlockFeature', id: 'wunder' }, { k: 'unlockFeature', id: 'rings' }, { k: 'unlockFeature', id: 'legacy' }];

export const endings: Record<EndingId, EndingDef> = {
  // Morgendämmerung: the sleepers come home. The golden Schirm never sets; the night becomes a tool (one chosen Dunkelstunde per day),
  // the Lichtlast returns, the Bleibenden work along, Fensterbitten replace the Saumlichter.
  morgen: {
    id: 'morgen',
    effects: [...endless, { k: 'chronik', key: 'ende_morgen' }, { k: 'zuversicht', delta: 6, days: 10, key: 'ende' }],
    epilogue: {
      mods: [
        { stat: 'lightDraw', op: 'mul', value: 0.25 },
        { stat: 'wissenOutput', op: 'mul', value: 0.5 },
        { stat: 'auraStrength', op: 'mul', value: 0.5, aura: 'kultur' },
      ],
      sky: 'gold', kiVoice: true, daemmer: false, night: 'window', windowSeconds: 90, saum: 'bitte', flood: 'none',
    },
  },
  // Abenddämmerung: the Dämmer glows once and is gone. Ordinary darkness stays (a fixed 0.75), Sternennächte replace the floods,
  // Lichtflocken drift at the Saum, the Heimkehrer come twice as fast. She keeps the name Docht.
  abend: {
    id: 'abend',
    effects: [...endless, { k: 'chronik', key: 'ende_abend' }, { k: 'zuversicht', delta: 6, days: 10, key: 'ende' }],
    epilogue: {
      mods: [
        { stat: 'zuzugRate', op: 'mul', value: 1 },
        { stat: 'funkenGain', op: 'mul', value: 1, phase: 'flood' },
        { stat: 'wissenOutput', op: 'mul', value: 0.25, phase: 'flood' },
        { stat: 'saumRate', op: 'mul', value: 1, phase: 'flood' },
      ],
      sky: 'stars', kiVoice: true, daemmer: false, darkPressure: 0.75, night: 'cycle', saum: 'flocke', flood: 'sternennacht',
    },
  },
  // Zwielicht: nobody decides for them; sleepers are woken one by one and asked. Everything stays, the city grows calmer.
  zwielicht: {
    id: 'zwielicht',
    requires: { k: 'all', of: [{ k: 'flag', id: 'these_gefunden' }, { k: 'building', id: 'schwellenhaus' }, { k: 'flag', id: 'faehrte_odile', min: 3 }] },
    effects: [...endless, { k: 'chronik', key: 'ende_zwielicht' }, { k: 'zuversicht', delta: 4, days: 10, key: 'ende' }],
    epilogue: {
      mods: [{ stat: 'zuversicht', op: 'add', value: 2 }, { stat: 'alltagChance', op: 'mul', value: 0.5 }, { stat: 'echoWissen', op: 'mul', value: 0.25 }],
      sky: 'normal', kiVoice: true, daemmer: true, night: 'cycle', saum: 'saumlicht', flood: 'flut',
    },
  },
  // Zwei Wächter: she goes back into the Dämmer to keep watch there. No KI voice; the fog answers: twice the Saumlichter, checks +10.
  waechter: {
    id: 'waechter',
    requires: { k: 'all', of: [{ k: 'flag', id: 'kandela_bindung', min: 12 }, { k: 'flag', id: 'und_du' }] },
    effects: [...endless, { k: 'chronik', key: 'ende_waechter' }, { k: 'zuversicht', delta: 4, days: 10, key: 'ende' }],
    epilogue: {
      mods: [{ stat: 'saumRate', op: 'mul', value: 1 }, { stat: 'expCheck', op: 'add', value: 10 }],
      sky: 'normal', kiVoice: false, daemmer: true, night: 'cycle', saum: 'saumlicht', flood: 'flut',
    },
  },
};

/** How strongly each group of residents leans towards each seat (the unbinding Stimmungsbild of the Versammlung). */
export const assemblyMood: Record<PoolKind, Partial<Record<EndingId, number>>> = {
  lichtsucher: { morgen: 1, abend: 0.4, zwielicht: 0.5, waechter: 0.2 },      // they came for the light
  gefundene: { morgen: 0.7, abend: 0.6, zwielicht: 0.6, waechter: 0.2 },      // the Gebliebenen waited thirty-one years
  heimkehrer: { morgen: 0.4, abend: 1, zwielicht: 0.5, waechter: 0.2 },       // in the south people simply die, and that works too
  stille: { morgen: 0.1, abend: 0.5, zwielicht: 1, waechter: 0.6 },           // nobody may be woken above Kerzenhöhe
  glutleute: { morgen: 0.2, abend: 1, zwielicht: 0.4, waechter: 0.3 },        // 12 240 hours in the dark
};
