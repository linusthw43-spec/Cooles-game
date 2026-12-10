// content-city: the seven districts (GAME_DESIGN 13). Rects are the authored macro layout on the 128 × 128 map; rule twists are
// fields where the schema has one (solar, wind, phi, flood, weather, protected ruins) and district-scoped modifiers otherwise.
import type { DistrictDef, DistrictId } from '../../core';

// Dämmerquellen: Laternenviertel 1, Sohle 3, every other district 2 (14). Schrotthalden: 3 each (21).
// Special deposits over the whole city: Wärmeschacht 6, Alte Zisterne 8, Fruchtbarer Hof 8 (9.1).
export const districts: Record<DistrictId, DistrictDef> = {
  laternenviertel: {
    id: 'laternenviertel', chapter: 1, rect: { x: 44, y: 46, w: 40, h: 40 },
    altfeuer: { nr: 7, site: { x: 62, y: 64 } },   // the Leuchtfeuer itself (»Wartungshof«)
    pBase: 1, solarFactor: 1, windFactor: 1, floodFactor: 1, elevation: 0, minBuildable: 0.45,
    mods: [],
    megaproject: 'mp_altfeuer',
    landmarks: ['lampenwerk', 'schleifenbahnhof', 'wasserturm'],
    ruinWeights: { wohnblock: 4, halle: 4, turm: 1, hof: 1 },
    counts: { rubble: 70, ruins: 14, schrotthalden: 3, quellen: 1, echoSites: 3, special: { alte_zisterne: 1, fruchthof: 1 } },
    palette: { accent: 0xffb347, ground: 0x2a2620, ruin: 0x4a3a30 },
  },
  glashafen: {
    id: 'glashafen', chapter: 2, rect: { x: 36, y: 86, w: 56, h: 30 },
    altfeuer: { nr: 1, site: { x: 62, y: 94 } },   // »Molenfeuer«
    pBase: 1.15, solarFactor: 1, windFactor: 1, floodFactor: 1, elevation: -1, minBuildable: 0.45,
    waterRows: 10,
    mods: [],   // water cells and the coast wind bonus are terrain rules
    megaproject: 'mp_molenfeuer',
    landmarks: ['trockendock', 'kuehlhaus', 'zollhaus'],
    ruinWeights: { wohnblock_k2: 2, halle_k2: 5, turm_k2: 2, hof_k2: 1 },
    counts: { rubble: 70, ruins: 14, schrotthalden: 3, quellen: 2, echoSites: 3, special: { alte_zisterne: 1, fruchthof: 1 } },
    palette: { accent: 0x4fd1b0, ground: 0x1c2b2e, ruin: 0x2f4a4c },
  },
  athenaeum: {
    id: 'athenaeum', chapter: 3, rect: { x: 84, y: 50, w: 36, h: 36 },
    altfeuer: { nr: 4, site: { x: 100, y: 66 } },   // »Kollegfeuer«
    pBase: 0.95, solarFactor: 1, windFactor: 1, floodFactor: 1, elevation: 2, minBuildable: 0.45,
    mods: [{ stat: 'greeneryGrowth', op: 'mul', value: 1, district: 'athenaeum' }],   // the adjacency twist is in balance.adjacency
    megaproject: 'mp_sternwarte',
    landmarks: ['hoersaalzentrum', 'lesesaal', 'druckerei'],
    ruinWeights: { wohnblock_k3: 3, halle_k3: 3, turm_k3: 2, hof_k3: 2 },
    counts: { rubble: 70, ruins: 14, schrotthalden: 3, quellen: 2, echoSites: 3, special: { alte_zisterne: 1, fruchthof: 2 } },
    palette: { accent: 0xbfd8ff, ground: 0x232a38, ruin: 0x3c4a66 },
  },
  sohle: {
    id: 'sohle', chapter: 4, rect: { x: 8, y: 46, w: 36, h: 40 },
    altfeuer: { nr: 12, site: { x: 24, y: 64 } },   // »Tieffeuer«
    pBase: 1.3, solarFactor: 0, phiOverride: 1.25, windFactor: 1, floodFactor: 1, elevation: -3, minBuildable: 0.45,
    mods: [],   // eternal twilight: phi fixed at 1.25, no solar yield
    megaproject: 'mp_schleife',
    landmarks: ['zisterne_der_tausend_lampen', 'ventilhalle', 'markthoehle'],
    ruinWeights: { wohnblock_k4: 2, halle_k4: 5, turm_k4: 1, hof_k4: 1 },
    counts: { rubble: 70, ruins: 14, schrotthalden: 3, quellen: 3, echoSites: 3, special: { waermeschacht: 4, alte_zisterne: 2 } },
    palette: { accent: 0xff7a3d, ground: 0x241a1a, ruin: 0x4a2a24 },
  },
  wabe: {
    id: 'wabe', chapter: 5, rect: { x: 8, y: 6, w: 38, h: 40 },
    altfeuer: { nr: 9, site: { x: 25, y: 24 } },   // »Wabenfeuer«
    pBase: 1.15, solarFactor: 1, windFactor: 1, floodFactor: 1, elevation: 1, minBuildable: 0.45,
    mods: [{ stat: 'greeneryGrowth', op: 'mul', value: 0.5, district: 'wabe' }],   // much green; the plug-in puzzle lives in the 12 Wabenplätze
    megaproject: 'mp_wabenkern',
    landmarks: ['palmenhaus', 'wabe7', 'nachthaus'],
    ruinWeights: { wohnblock_k5: 4, halle_k5: 2, turm_k5: 2, hof_k5: 3 },
    counts: { rubble: 70, ruins: 14, schrotthalden: 3, quellen: 2, echoSites: 3, special: { waermeschacht: 1, alte_zisterne: 1, fruchthof: 3 } },
    palette: { accent: 0x7fd97a, ground: 0x1c2a20, ruin: 0x2f4a36 },
  },
  lichthof: {
    id: 'lichthof', chapter: 6, rect: { x: 46, y: 14, w: 36, h: 32 },
    altfeuer: { nr: 2, site: { x: 62, y: 28 } },   // »Ratsfeuer«
    pBase: 1.2, solarFactor: 1, windFactor: 1, floodFactor: 1, elevation: 1, minBuildable: 0.25,
    ruinsProtected: true,   // Denkmalschutz: 24 ruins that can only be preserved
    mods: [{ stat: 'auraStrength', op: 'mul', value: 0.5, aura: 'kultur', district: 'lichthof' }],
    megaproject: 'mp_halle',
    landmarks: ['ratssaal', 'urkundenamt', 'kolonnade'],
    ruinWeights: { wohnblock_k6: 4, halle_k6: 4, turm_k6: 2, hof_k6: 2 },
    counts: { rubble: 70, ruins: 24, schrotthalden: 3, quellen: 2, echoSites: 3, special: { waermeschacht: 1, alte_zisterne: 1, fruchthof: 1 } },
    palette: { accent: 0xffe9a8, ground: 0x2c2a26, ruin: 0x6a6456 },
  },
  anker: {
    id: 'anker', chapter: 7, rect: { x: 82, y: 6, w: 38, h: 40 },
    altfeuer: { nr: 11, site: { x: 99, y: 24 } },   // »Ankerfeuer«
    pBase: 1.3, solarFactor: 1.25, windFactor: 1.5, floodFactor: 2, elevation: 1, minBuildable: 0.45,
    weather: { kinds: [
      { id: 'klar', weight: 40, solar: 1.4, wind: 0.6, pressure: 1 },
      { id: 'wechselhaft', weight: 35, solar: 1, wind: 1, pressure: 1 },
      { id: 'sturm', weight: 25, solar: 0.3, wind: 2.2, pressure: 1.25 },
    ] },
    mods: [],   // best energy land of the city: the factors above; the price is the weather
    megaproject: 'mp_anker',
    landmarks: ['montagehalle', 'wetterstation', 'himmelsdeck'],
    ruinWeights: { wohnblock_k7: 1, halle_k7: 5, turm_k7: 3, hof_k7: 1 },
    counts: { rubble: 70, ruins: 14, schrotthalden: 3, quellen: 2, echoSites: 3, special: { alte_zisterne: 1 } },
    palette: { accent: 0xe6eef8, ground: 0x23272e, ruin: 0x4a5260 },
  },
};
