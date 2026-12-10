// content-city: research »Wiederfinden« (GAME_DESIGN 14): 53 nodes in six branches and seven tiers, plus six repeatable Verfeinerungen.
// Tier sums 240 / 900 / 2 800 / 6 000 / 11 000 / 14 000 / 16 500 Wissen; 35 Datenkerne in total, 13 of them on `story` nodes.
import type { BlueprintId, BuildingId, Effect, Modifier, Requirement, ResearchBranch, ResearchDef, ResearchId } from '../../core';

interface Opt {
  requires?: ResearchId[]; dk?: number; bp?: BlueprintId; story?: boolean; gate?: Requirement;
  effects?: Effect[]; mods?: Modifier[];
}

const rows: Partial<Record<ResearchBranch, number[]>> = {};
/** Layout: column = tier, row = running index within the branch and tier. */
function pos(branch: ResearchBranch, tier: number): readonly [number, number] {
  const perTier = (rows[branch] ??= []);
  const row = perTier[tier] ?? 0;
  perTier[tier] = row + 1;
  return [tier, row];
}

function node(id: ResearchId, branch: ResearchBranch, tier: number, cost: number, o: Opt = {}): ResearchDef {
  // Tier = chapter: a node of a later tier waits for its chapter. Erinnerung nodes are gated by their Splitter instead.
  const gate = o.gate ?? (tier > 1 ? { k: 'chapter' as const, min: tier } : undefined);
  return {
    id, branch, tier, cost, effects: o.effects ?? [], mods: o.mods ?? [], pos: pos(branch, tier),
    ...(o.requires ? { requires: o.requires } : {}),
    ...(o.dk ? { datenkerne: o.dk } : {}),
    ...(o.bp ? { blueprint: o.bp } : {}),
    ...(o.story ? { story: true } : {}),
    ...(gate ? { gate } : {}),
  };
}

const building = (...ids: BuildingId[]): Effect[] => ids.map((id) => ({ k: 'unlockBuilding', id }));
const splitter = (n: number): Requirement => ({ k: 'splitter', min: n });

const NODES: ResearchDef[] = [
  // ------------------------------------------------------------------------------------------------ Licht
  node('li1', 'licht', 1, 30, { effects: [{ k: 'unlockFeature', id: 'nightModes' }] }),                                                    // Nachtschaltung
  node('li2', 'licht', 2, 60, { bp: 'bp_relais', story: true, effects: building('lichtrelais') }),                                         // Gebündeltes Licht
  node('li3', 'licht', 3, 220, { story: true, effects: [{ k: 'unlockFeature', id: 'pressureOverlay' }, { k: 'unlockFeature', id: 'sealing' }] }),   // Dämmerkunde (kostet nie einen Datenkern)
  node('li4', 'licht', 3, 160, { requires: ['li1'], effects: [{ k: 'unlockFeature', id: 'gradients' }], mods: [{ stat: 'radiantBonus', op: 'add', value: 0.05 }] }),   // Spektralfilter: 115 % → 120 %
  node('li5', 'licht', 4, 620, { requires: ['li2'], dk: 2, bp: 'bp_lichtbogen', effects: building('lichtbogenturm') }),                    // Lichtbogen
  node('li6', 'licht', 4, 580, { requires: ['li4'], mods: [{ stat: 'lightDraw', op: 'mul', value: -0.15 }] }),                             // Resonanzlicht
  node('li7', 'licht', 5, 1400, { requires: ['li5'], dk: 2, mods: [{ stat: 'lightRadius', op: 'add', value: 1, building: 'lichtrelais' }, { stat: 'lightRadius', op: 'add', value: 1, building: 'lichtbogenturm' }] }),   // Fernlicht
  node('li8', 'licht', 7, 5700, { requires: ['li7'], dk: 4, mods: [{ stat: 'nightPhi', op: 'add', value: -0.2 }] }),                       // Ewiges Licht: 1,5 → 1,3

  // ------------------------------------------------------------------------------------------------ Energie
  node('en1', 'energie', 1, 25, { effects: building('brennkammer') }),
  node('en2', 'energie', 2, 50, { bp: 'bp_windfang', effects: building('windfaenger') }),
  node('en3', 'energie', 2, 70, { mods: [{ stat: 'solarOutput', op: 'mul', value: 0.1 }] }),                                               // Effiziente Segel
  node('en4', 'energie', 3, 210, { bp: 'bp_gezeiten', effects: building('gezeitenturbine') }),
  node('en5', 'energie', 3, 230, { requires: ['en3'], dk: 1, mods: [{ stat: 'batteryCapacity', op: 'mul', value: 0.3 }, { stat: 'batteryEfficiency', op: 'add', value: 0.07 }] }),   // Supraleiter: 97 %
  node('en6', 'energie', 4, 700, { dk: 2, bp: 'bp_geothermie', story: true, effects: building('geothermiesonde') }),
  node('en7', 'energie', 4, 470, { requires: ['en5'], mods: [{ stat: 'buildingEnergy', op: 'mul', value: -0.12 }] }),                      // Lastmanagement
  node('en8', 'energie', 5, 1800, { requires: ['en6'], dk: 3, bp: 'bp_kernzuendung', effects: building('lichtkernreaktor') }),
  node('en9', 'energie', 6, 5200, { requires: ['en6'], dk: 3, story: true, mods: [{ stat: 'solarOutput', op: 'mul', value: 0.15 }] }),     // Kranzempfang: Stufe 4 des Ankers

  // ------------------------------------------------------------------------------------------------ Leben
  node('le1', 'leben', 1, 30, { effects: building('pilzkeller') }),
  node('le2', 'leben', 1, 35, { story: true, effects: building('wohnmodul') }),
  node('le3', 'leben', 2, 50, { effects: building('kantine') }),
  node('le4', 'leben', 2, 60, { bp: 'bp_arzttasche', effects: building('klinik') }),
  node('le5', 'leben', 2, 60, { bp: 'bp_algenkultur', effects: building('algenbecken') }),
  node('le6', 'leben', 3, 180, { mods: [{ stat: 'consumption', op: 'mul', value: -0.2, resource: 'wasser' }] }),                           // Wasserkreislauf
  node('le7', 'leben', 3, 230, { bp: 'bp_dachgaerten', effects: building('gewaechshaus'), mods: [{ stat: 'greeneryGrowth', op: 'mul', value: 1 }] }),
  node('le8', 'leben', 3, 280, { requires: ['le2'], dk: 1, effects: building('wohnturm') }),
  node('le9', 'leben', 3, 200, { requires: ['le3'], effects: building('schule') }),
  node('le10', 'leben', 4, 500, { requires: ['le6'], effects: building('wasserwerk') }),
  node('le11', 'leben', 5, 1300, { requires: ['le9'], mods: [{ stat: 'serviceCoverage', op: 'mul', value: 0.25 }, { stat: 'zuversicht', op: 'add', value: 3 }] }),   // Wohlfahrt
  node('le12', 'leben', 5, 1600, { requires: ['le2'], dk: 2, story: true, effects: building('wabensegment', 'gartendeck', 'lichtdeck') }),

  // ------------------------------------------------------------------------------------------------ Handwerk
  node('ha1', 'handwerk', 1, 25, { story: true, effects: building('werkstatt') }),
  node('ha2', 'handwerk', 2, 70, { requires: ['ha1'], story: true, effects: [{ k: 'maxLevel', level: 2 }] }),
  node('ha3', 'handwerk', 2, 50, { requires: ['ha1'], bp: 'bp_glasguss', story: true, effects: building('glashuette') }),
  node('ha4', 'handwerk', 2, 80, { requires: ['ha3'], dk: 1, bp: 'bp_legierung', story: true, effects: building('schmelzwerk') }),
  node('ha5', 'handwerk', 3, 180, { requires: ['ha2'], mods: [{ stat: 'salvageYield', op: 'mul', value: 0.25 }, { stat: 'demolishRefund', op: 'add', value: 0.15 }] }),   // Recycling: 90 % statt 75 %
  node('ha6', 'handwerk', 3, 300, { requires: ['ha4'], dk: 2, bp: 'bp_optik', story: true, effects: building('photoniklabor') }),
  node('ha7', 'handwerk', 4, 660, { requires: ['ha2'], dk: 1, effects: [{ k: 'maxLevel', level: 3 }] }),
  node('ha8', 'handwerk', 4, 500, { requires: ['ha5'], effects: building('demontagewerk') }),
  node('ha9', 'handwerk', 5, 1600, { requires: ['ha7'], dk: 2, mods: [{ stat: 'workersNeeded', op: 'mul', value: -0.15, category: 'produktion' }] }),   // Automatisierung
  node('ha10', 'handwerk', 5, 1900, { requires: ['ha6'], dk: 3, bp: 'bp_kernfertigung', story: true, effects: building('kernschmiede') }),
  node('ha11', 'handwerk', 6, 4400, { requires: ['ha7'], mods: [{ stat: 'buildTime', op: 'mul', value: -0.4 }, { stat: 'upgradeCost', op: 'mul', value: -0.1 }] }),   // Modulbau

  // ------------------------------------------------------------------------------------------------ Erkundung
  node('ex1', 'erkundung', 1, 35),                                                                                                         // Kartografie: the preview rule lives in sim-narrative
  node('ex2', 'erkundung', 2, 60, { requires: ['ex1'], effects: building('funkturm') }),
  node('ex3', 'erkundung', 3, 230, { requires: ['ex2'], dk: 1, mods: [{ stat: 'expTravelTime', op: 'mul', value: -0.2 }] }),               // Vorposten
  node('ex4', 'erkundung', 4, 500, { requires: ['ex3', 'er3'], dk: 1, mods: [{ stat: 'expSupplyCost', op: 'mul', value: -0.2 }, { stat: 'expLicht', op: 'add', value: 1 }] }),   // Eingespielte Trupps
  node('ex5', 'erkundung', 4, 470, { requires: ['ex3'], mods: [{ stat: 'expCheck', op: 'add', value: 10 }] }),                             // Tiefenlot
  node('ex6', 'erkundung', 7, 5100, { requires: ['ex5'], dk: 4, effects: [{ k: 'unlockFeature', id: 'rings' }] }),                         // Fernes Dunkel

  // ------------------------------------------------------------------------------------------------ Erinnerung: node n needs n Splitter
  node('er1', 'erinnerung', 1, 60, { gate: splitter(1) }),                                                                                 // Docht: Orientierung (the forecast texts read this node)
  node('er2', 'erinnerung', 2, 290, { requires: ['er1'], gate: splitter(2), mods: [{ stat: 'storageCap', op: 'mul', value: 0.1 }] }),      // Die Zählerin
  node('er3', 'erinnerung', 3, 380, { requires: ['er2'], gate: splitter(3), mods: [{ stat: 'wissenOutput', op: 'mul', value: 0.15 }, { stat: 'researchQueue', op: 'add', value: 3 }] }),   // Die Archivarin
  node('er4', 'erinnerung', 4, 1000, { requires: ['er3'], gate: splitter(4), effects: building('drohnenhub'), mods: [{ stat: 'crews', op: 'add', value: 1 }] }),   // Die Hand
  node('er5', 'erinnerung', 5, 1400, { requires: ['er4'], gate: splitter(5), mods: [{ stat: 'zuversicht', op: 'add', value: 3 }, { stat: 'injuryTime', op: 'mul', value: -0.5 }] }),   // Die Pflegerin
  node('er6', 'erinnerung', 6, 4400, { requires: ['er5'], gate: splitter(6), mods: [{ stat: 'lightDraw', op: 'mul', value: -0.05, phase: 'nacht' }, { stat: 'zuzugRate', op: 'mul', value: 0.25 }] }),   // Die Stimme
  node('er7', 'erinnerung', 7, 5700, { requires: ['er6'], gate: splitter(7), mods: [{ stat: 'offlineHours', op: 'add', value: 4 }, { stat: 'teamSlots', op: 'add', value: 1 }] }),   // Die Wache
];

// ---- Verfeinerungen: repeatable, endless. 6 000 Wissen × 1.25ⁿ, every third step one Datenkern. They sit in a column of their own.
export const VERFEINERUNG = { cost: 6000, costMul: 1.25, dkEvery: 3, column: 8 } as const;

function vf(id: ResearchId, branch: ResearchBranch, row: number, mod: Modifier): ResearchDef {
  return {
    id, branch, tier: 7, cost: VERFEINERUNG.cost, effects: [], mods: [mod], pos: [VERFEINERUNG.column, row],
    gate: { k: 'chapter', min: 7 }, repeatable: { costMul: VERFEINERUNG.costMul, dkEvery: VERFEINERUNG.dkEvery },
  };
}

const REFINEMENTS: ResearchDef[] = [
  vf('vf_produktion', 'handwerk', 0, { stat: 'output', op: 'mul', value: 0.02 }),
  vf('vf_licht', 'licht', 1, { stat: 'lightDraw', op: 'mul', value: -0.015 }),
  vf('vf_lager', 'energie', 2, { stat: 'storageCap', op: 'mul', value: 0.03 }),
  vf('vf_beute', 'erkundung', 3, { stat: 'expLoot', op: 'mul', value: 0.02 }),
  vf('vf_wissen', 'erinnerung', 4, { stat: 'wissenOutput', op: 'mul', value: 0.02 }),
  vf('vf_zuversicht', 'leben', 5, { stat: 'zuversicht', op: 'add', value: 0.5 }),
];

export const research: ResearchDef[] = [...NODES, ...REFINEMENTS];
