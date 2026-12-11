// content-city: Erlasse, Bräuche (GAME_DESIGN 10.5) and Bezirksprägungen (10.6). Every edict has a look that the city shows while it is active.
import type { DistrictId, EdictDef, Modifier, PraegungDef } from '../../core';

const m = (stat: Modifier['stat'], op: Modifier['op'], value: number, scope: Partial<Modifier> = {}): Modifier => ({ stat, op, value, ...scope });
const z = (value: number, scope: Partial<Modifier> = {}): Modifier => m('zuversicht', 'add', value, scope);

export const edicts: EdictDef[] = [
  // ---- Erlasse: trade-offs
  { id: 'lange_schichten', kind: 'erlass', look: 'werkslicht', mods: [m('output', 'mul', 0.12, { category: 'produktion' }), z(-6)] },
  // Energiebedarf nachts +10 %: light and works alike
  { id: 'lichterfest', kind: 'erlass', look: 'girlanden', mods: [z(6), m('lightDraw', 'mul', 0.1, { phase: 'nacht' }), m('buildingEnergy', 'mul', 0.1, { phase: 'nacht' })] },
  // kein Strahlend-Bonus: the efficiency at level 3 falls back from 1.15 to 1.0. `min` caps the bonus, so `li4` (+0.05) cannot bring part of it back
  { id: 'sparflamme', kind: 'erlass', look: 'halbflamme', mods: [m('lightDraw', 'mul', -0.2), m('radiantBonus', 'min', -0.15)] },
  { id: 'offene_tore', kind: 'erlass', look: 'torfeuer', mods: [m('zuzugRate', 'mul', 0.5), m('consumption', 'mul', 0.1, { resource: 'nahrung' })] },
  { id: 'rationierung', kind: 'erlass', look: 'ausgabe', mods: [m('consumption', 'mul', -0.2, { resource: 'nahrung' }), m('consumption', 'mul', -0.2, { resource: 'wasser' }), z(-8)] },
  { id: 'bergungspraemie', kind: 'erlass', look: 'wimpel', mods: [m('salvageYield', 'mul', 0.3), m('output', 'mul', 0.1, { building: 'bergungshof' }), m('output', 'mul', -0.1, { building: 'werkstatt' })] },
  { id: 'forscherdrang', kind: 'erlass', look: 'zyanlicht', mods: [m('wissenOutput', 'mul', 0.2), m('output', 'mul', -0.05, { category: 'produktion' })] },
  { id: 'erkundungsfieber', kind: 'erlass', look: 'fackelspalier', mods: [m('expTravelTime', 'mul', -0.15), m('expSupplyCost', 'mul', 0.25)] },
  { id: 'gruene_stadt', kind: 'erlass', look: 'pflanzkuebel', mods: [m('auraStrength', 'mul', 1, { aura: 'gruen' }), m('consumption', 'mul', 0.1, { resource: 'wasser' })] },
  { id: 'stille_nacht', kind: 'erlass', look: 'gedaempft', mods: [m('output', 'mul', -0.15, { category: 'produktion', phase: 'nacht' }), z(5), m('lightDraw', 'mul', -0.15, { phase: 'nacht' })] },

  // ---- Bräuche: unlocked by the story, no price but the slot
  { id: 'fensterfest', kind: 'brauch', look: 'fensterfest', requires: { k: 'chapter', min: 2 }, mods: [z(3)] },
  // Saumlichter +1 je Phase; what is left lying is collected at half value (special rule, ARCHITECTURE 12.1)
  { id: 'laternenlauf', kind: 'brauch', look: 'laternenlauf', special: 'laternenlauf', requires: { k: 'flag', id: 'schemen_gegruesst' }, mods: [m('saumRate', 'add', 1)] },
  // once per game-day the city dims itself for 30 s (special rule, ARCHITECTURE 12.2)
  { id: 'neue_dunkelstunde', kind: 'brauch', look: 'dunkelstunde', special: 'dunkelstunde', requires: { k: 'megaproject', id: 'mp_sternwarte' }, mods: [m('wissenOutput', 'mul', 0.1), z(2)] },
  { id: 'nachklang_konzert', kind: 'brauch', look: 'konzert', requires: { k: 'flag', id: 'faehrte_odile', min: 3 }, mods: [m('auraStrength', 'mul', 0.25, { aura: 'kultur' })] },
];

// ---- Prägungen: three per district; `style` is the Baustil index of render-buildings (1..3). Ids are '<district>_<name>'.
function p(district: DistrictId, name: string, style: 1 | 2 | 3, mods: Modifier[]): PraegungDef {
  return { id: district + '_' + name, district, style, mods };
}

export const praegungen: PraegungDef[] = [
  p('laternenviertel', 'herz', 1, [z(3)]),                                                             // Herz der Stadt
  p('laternenviertel', 'werkhof', 2, [m('output', 'mul', 0.15, { category: 'produktion', district: 'laternenviertel' })]),
  p('laternenviertel', 'lichtmeile', 3, [m('auraStrength', 'mul', 0.5, { aura: 'kultur' })]),

  p('glashafen', 'fischerei', 1, [m('output', 'mul', 0.25, { building: 'algenbecken' })]),
  p('glashafen', 'werft', 2, [m('output', 'mul', 0.15, { resource: 'legierung' })]),
  p('glashafen', 'freihafen', 3, [m('tradeRatio', 'min', 1.5), m('tradeOffers', 'add', 2)]),

  p('athenaeum', 'fakultaeten', 1, [m('wissenOutput', 'mul', 0.2)]),
  p('athenaeum', 'gartenstadt', 2, [m('auraStrength', 'mul', 1, { aura: 'gruen', district: 'athenaeum' }), m('comfort', 'add', 1, { district: 'athenaeum' })]),
  p('athenaeum', 'werkstaetten', 3, [m('output', 'mul', 0.15, { resource: 'photonik' })]),

  p('sohle', 'tiefenwerk', 1, [m('energyOutput', 'mul', 0.2, { building: 'geothermiesonde' })]),
  p('sohle', 'pilzgaerten', 2, [m('output', 'mul', 0.3, { building: 'pilzkeller' })]),
  p('sohle', 'bahnknoten', 3, [m('expTravelTime', 'mul', -0.15)]),

  p('wabe', 'wohnstadt', 1, [m('housingCapacity', 'mul', 0.15, { district: 'wabe' })]),
  p('wabe', 'manufaktur', 2, [m('output', 'mul', 0.2, { resource: 'kernzellen' })]),
  p('wabe', 'moosgaerten', 3, [z(5, { district: 'wabe' }), m('auraStrength', 'mul', 1, { aura: 'gruen', district: 'wabe' })]),

  p('lichthof', 'buergerstadt', 1, [m('edictSlots', 'add', 1)]),
  p('lichthof', 'gedenkort', 2, [z(4), m('echoWissen', 'mul', 0.25)]),
  p('lichthof', 'prachtmeile', 3, [m('leuchtkraft', 'add', 400), m('auraStrength', 'mul', 0.5, { aura: 'kultur' })]),

  p('anker', 'himmelsblick', 1, [m('wissenOutput', 'mul', 0.15)]),
  p('anker', 'hafen_der_luefte', 2, [m('teamSlots', 'add', 1)]),
  p('anker', 'kollektorfeld', 3, [m('energyOutput', 'mul', 0.1)]),
];
