// content-city: the BalanceDef (numbers of GAME_DESIGN 4.4, 5, 6, 7, 8.0, 9.1, 10, 12, 14, 16, 17; the model values of 21).
import type { BalanceDef } from '../../core';

export const balance: BalanceDef = {
  // ---- light, clock, energy (5, 6.1, 6.4)
  lightEfficiency: [0, 0.7, 1, 1.15],
  phi: { tag: 1, daemmerung: 1.25, nacht: 1.5, morgengrauen: 1.25 },
  softNights: 3, softNightPhi: 1.25,
  solarByPhase: { tag: 1, daemmerung: 0.5, nacht: 0, morgengrauen: 0.5 },
  windByPhase: { tag: 0.8, daemmerung: 1.2, nacht: 1.3, morgengrauen: 1.2 },
  tideMin: 0.4, tideMax: 1.6,
  pressureSpan: [1.25, 0.5],
  floodPressure: 4 / 3,
  floodIntervalDays: [5, 8],
  dimFactor: 0.4,
  batteryEfficiency: 0.9,

  // ---- people (10)
  consumption: { nahrung: 0.15, wasser: 0.1, energy: 0.03 },
  workforceShare: 0.5,
  zuversicht: {
    base: 40, speedPerMin: 3, prodBase: 0.85, prodPerPoint: 0.003, zuzugLo: 40, zuzugSpan: 30,
    shortage: 25, varietyPer: 3, varietyMax: 9, varietyShare: 0.15, comfortPer: 5, comfortMax: 20, crowdPerPct: 0.5, crowdMax: 15,
    lightBright: 10, lightRadiant: 5, lightDark: 15, auraPer: 4, auraMax: 2, rauchMax: 8, klinik: 5, kantine: 3, kantineFood: 0.2, schule: 2,
    idleShare: 0.25, idle: 4, overworkShare: 1.15, overwork: 4, aufbruch: 75, aufbruchLeave: 72, aufbruchFunken: 0.1,
    rueckzug: 30, rueckzugEnd: 35, rueckzugShare: 0.2, floodHeld: 5, floodLost: -3,
  },
  zuzugSecondsPerResident: 30,

  // ---- construction and reclaiming (8.0, 9.1)
  buildSecondsByArea: [{ maxArea: 4, seconds: 8 }, { maxArea: 6, seconds: 20 }, { maxArea: 9, seconds: 45 }, { maxArea: 16, seconds: 90 }],
  levelGates: { level2: 'ha2', level3: 'ha7' },
  refund: { fullSeconds: 60, partial: 0.75 },
  crewsBase: 2,
  buildQueueMax: 12,
  helperSecondsPerRubble: 20,
  preserve: { costShare: 0.4, seconds: [90, 240], lkPerCell: 8, auraRadius: 2, einzug: { costMul: 0.7, timeMul: 0.5 } },

  // ---- Funken (4.4): the gain table is the only source and the tuning knob for 2–3 Funken per active minute
  funken: {
    cap: 40, nightMul: 1.25, holdSeconds: 60,
    gains: {
      reveal10: 1, rubble2: 1, buildingHeld: 1, upgradeHeld: 2, ruin: 2, landmarkStage: 4, event: 3, expeditionBase: 4, expeditionPerTier: 1,
      research: 4, echo: 3, saumlicht: 3, milestone: 10, heldNight: 15,
    },
    rushSecondsPerFunke: 10,
    schub: { base: 6, perBuilding: 1, maxCost: 20, seconds: 180, mul: 2, max: 2 },
    eilmarsch: { cost: 10, pct: 25 }, zweiterBlick: 6,
    geistesblitz: { cost: 8, minutes: 3, minPerChapter: 10 },
    lichtpuls: { cost: 15, seconds: 45, radius: 1, pressureMul: 0.75, saum: [1, 2] },
  },

  // ---- trade (7): 2:1, the best single ratio counts, hard floors keep every round trip a loss
  trade: { ratio: 2, minRatio: 1.25, volumeShare: 0.1, offerRatio: 1.2, minOfferRatio: 1.1, offers: 3 },

  // ---- absence (17)
  offline: { rate: 0.0625, hours: 8, minBatteryShare: 0.4 },

  // ---- Leuchtkraft and rank (16.1)
  rank: {
    lkPerRankSq: 28, flatFrom: 30, flatStep: 1500, max: 50,
    lk: {
      lit: 1, litDim: 0.5, litRadiant: 1.5, resident: 4, landmark: 120, quelle: 60, preservedCell: 8, research: 25, echo: 15, alltag: 5,
      ring: 300, meister: 400, wunderStage: 1000,
    },
  },

  // ---- research (14)
  research: { queue: 5, echoWissen: [15, 15, 40, 90, 160, 250, 350, 450], alltagShare: 0.2, notesShare: 0.18, ruinSalvage: 3, ruinPreserve: 6, landmarkStage: 12 },

  // ---- endless game (16.3, 10.1)
  wunder: { partShare: 0.05, partMaxShare: 0.3, partChance: 0.25 },
  heimkehrer: { ringBase: 60, ringStep: 10, ringMax: 150 },

  // ---- Kerzenhöhe (6.5)
  kerze: { lightDraw: -0.25, saumMul: 2, alltagChance: 0.6, zuversicht: 2 },
  catchUpFactor: 1.5,

  // ---- expeditions (12)
  expedition: {
    checkBase: { leicht: 70, mittel: 50, schwer: 30 },
    perSkill: 8, perLeaderLevel: 1, perGear: 5, perExtraCrew: 3, maxExtraCrew: 3,
    supply: {
      knapp: { cost: 0.6, check: -10, licht: 2, proviant: 3 },
      normal: { cost: 1, check: 0, licht: 4, proviant: 6 },
      reichlich: { cost: 1.5, check: 10, licht: 6, proviant: 9 },
    },
    tierPenalty: 4, pechschutz: 10, clamp: [5, 95],
    scouts: 2, crewShareMax: 0.2, recallRefund: 0.5, notesSe: 4,
    supplyPerMemberMin: { nahrung: 0.3, wasser: 0.2 }, supplyMinutesCap: 120, lichtCostSchrott: 2,
    failRastPct: 20, streifzugLoot: 0.25, tierLoot: [40, 120, 250, 450, 750, 1050, 1300],
    xp: { base: 15, perTier: 10, perCheck: 5, leadPerMin: 1, curve: [60, 1.6] },
    injuryMinPerTier: 10,
    ring: { lootMul: 1.12, durMul: 1.05, supplyMul: 1.08, nodes: 8 },
  },

  // ---- Dämmerquellen, Saumlichter (6.5)
  quelle: {
    sealDays: 1, bedDays: 1, decay: 0.25, radius: [3, 5], guardRadius: 5,
    reward: [{ k: 'res', bundle: { datenkerne: 1 } }, { k: 'alltagsEcho' }],
    bedReward: [{ k: 'res', bundle: { datenkerne: 1 } }, { k: 'alltagsEcho' }],
    schlafstattZ: 1, schlafstattZMax: 6,
  },
  saumlicht: { perPhase: [1, 3], echoChance: 0.35, cap: 6, treibgutCap: 6, autoShare: 0.5 },
  softlock: { schrottBelow: 15, schrottPerMin: 2 },

  // ---- always-on rules as modifiers
  baseMods: [
    // Kondensator: +25 % at night; a Dämmerflut happens at night and doubles the plain yield (1.25 × 1.6 = 2.0)
    { stat: 'output', op: 'mul', value: 0.25, building: 'kondensator', phase: 'nacht' },
    { stat: 'output', op: 'mul', value: 0.6, building: 'kondensator', phase: 'flood' },
  ],
  depositBonus: {
    schrotthalde: { buildings: ['bergungshof'], mul: 1 },
    waermeschacht: { buildings: ['geothermiesonde'], mul: 1 },
    alte_zisterne: { buildings: ['kondensator'], mul: 1.5 },
    fruchthof: { buildings: ['hydrokultur', 'pilzkeller', 'gewaechshaus'], mul: 1.25 },
  },
  adjacency: [
    { buildings: ['labor'], neighbours: ['labor', 'archiv', 'schule'], mulPer: 0.1, max: 0.3 },
    { buildings: ['gartendeck'], neighbours: ['wabensegment'], mulPer: 0.15, max: 0.3 },
    // Athenäum rule twist: houses of knowledge strengthen each other there (13)
    { buildings: ['archiv', 'labor'], neighbours: ['labor', 'archiv', 'schule'], mulPer: 0.1, max: 0.2, district: 'athenaeum' },
  ],

  // ---- Schrott-Äquivalent: balancing and trade only, never shown
  se: { schrott: 1, wasser: 0.5, nahrung: 2, bauteile: 6, lichtglas: 10, legierung: 24, photonik: 55, kernzellen: 360, wissen: 4 },
  // reference active minutes per chapter 0..7 (about 22.5 h in total, 21.3)
  chapterTargetMinutes: [12, 75, 170, 220, 220, 240, 200, 200],
};
