// View-model functions of the screens (pure, DOM-free).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { setStrings } from '../../src/core';
import type { ResearchBranch } from '../../src/core/ids';
import {
  MAP_HOME, RESEARCH_CELL, SCREEN_IDS, achievementGroups, awayText, blockedByReserve, bookmarkLabel, breakdownRows, chanceTone, chapterParam, clampCrew,
  claimEffects, cleanSaveText, codexEntries, crewBounds, datenkernLine, effectChips, eideMultiplier, endingLines, endingParam, enqueueCard, expeditionParam, expeditionPhase,
  faehrteSteps, fogRadius, groupEchos, impactSummary, importErrorKey, indexParam, legacyBudget, markerPos, maxTradeAmount, moodShares, offlineLines, phaseTarget,
  photoName, rankLine, researchLayout, skillPips, stadtTab, stockGain, stringParam, suggestNext, toggleIn, visibleWachbuchTabs, volumeText, wachbuchTab, xpShare,
} from '../../src/ui/screens/model';

beforeAll(() => {
  const text = readFileSync(new URL('../../src/content/strings/de/screens.ts', import.meta.url), 'utf8');
  const table: Record<string, string> = { 'unit.percent': '{n} %', 'res.schrott.name': 'Schrott', 'res.nahrung.name': 'Nahrung', 'research.werkbank.name': 'Werkbank' };
  for (const m of text.matchAll(/^\s*'([^']+)':\s*'((?:[^'\\]|\\.)*)',?\s*$/gm)) table[m[1]!] = m[2]!;
  setStrings(table);
});

describe('screen parameters (13.5)', () => {
  it('fall back to safe defaults', () => {
    expect(wachbuchTab({ tab: 'sternbilder' })).toBe('sternbilder');
    expect(wachbuchTab({ tab: 'nope' })).toBe('echos');
    expect(wachbuchTab(undefined)).toBe('echos');
    expect(stadtTab({ tab: 'rang' })).toBe('rang');
    expect(stadtTab(null)).toBe('zuversicht');
    expect(expeditionParam({ expedition: 3 })).toBe(3);
    expect(expeditionParam({ expedition: '3' })).toBeNull();
    expect(chapterParam({ chapter: 2, phase: 'outro' })).toEqual({ chapter: 2, phase: 'outro' });
    expect(chapterParam({ chapter: 2 })).toEqual({ chapter: 2, phase: 'intro' });
    expect(chapterParam({ chapter: -1 })).toBeNull();
    expect(stringParam({ node: 'n_depot' }, 'node')).toBe('n_depot');
    expect(stringParam({ node: '' }, 'node')).toBeNull();
    expect(indexParam({ index: 0 }, 'index')).toBe(0);
    expect(indexParam({ index: 1.5 }, 'index')).toBeNull();
    expect(endingParam({ ending: 'abend' })).toBe('abend');
    expect(endingParam({ ending: 'x' })).toBeNull();
  });

  it('lists the twenty screens of the module once each', () => {
    expect(SCREEN_IDS.length).toBe(new Set(SCREEN_IDS).size);
    for (const id of ['title', 'newgame', 'expeditions', 'team', 'event', 'report', 'specialists', 'research', 'trade', 'wachbuch', 'echo', 'stadt', 'chapter', 'offline', 'assembly', 'ending', 'legacy', 'settings', 'photo', 'credits'])
      expect(SCREEN_IDS).toContain(id);
  });

  it('queues chapter cards in order without duplicates', () => {
    let q = enqueueCard([], { chapter: 2, phase: 'intro' });
    q = enqueueCard(q, { chapter: 1, phase: 'outro' });
    q = enqueueCard(q, { chapter: 2, phase: 'intro' });
    expect(q).toEqual([{ chapter: 1, phase: 'outro' }, { chapter: 2, phase: 'intro' }]);
  });
});

describe('expedition map and team', () => {
  it('moves the marker home → place → home', () => {
    const exp = { phase: 'outbound' as const, startTick: 0, arriveTick: 100, returnTick: 300 };
    expect(markerPos(exp, [880, 570], 0)).toEqual([MAP_HOME[0], MAP_HOME[1]]);
    expect(markerPos(exp, [880, 570], 50)).toEqual([680, 570]);
    expect(markerPos({ ...exp, phase: 'inbound' }, [880, 570], 300)).toEqual([480, 570]);
    expect(markerPos({ ...exp, phase: 'returned' }, [880, 570], 999)).toEqual([480, 570]);
    expect(markerPos(exp, [880, 570], 500)).toEqual([880, 570]);
  });

  it('pushes the fog back further for places that were cleared', () => {
    expect(fogRadius('hidden')).toBe(0);
    expect(fogRadius('visible')).toBeLessThan(fogRadius('available'));
    expect(fogRadius('available')).toBeLessThan(fogRadius('cleared'));
  });

  it('maps the phase of a running expedition to the screen that answers it', () => {
    expect(expeditionPhase({ phase: 'outbound' }, 1)).toBe('outbound');
    expect(expeditionPhase({ phase: 'inbound' }, 1)).toBe('radio');
    expect(expeditionPhase({ phase: 'inbound' }, 0)).toBe('inbound');
    expect(expeditionPhase({ phase: 'returned' }, 2)).toBe('report');
    expect(expeditionPhase({ phase: 'returned' }, 0)).toBe('haul');
    expect(phaseTarget('radio')).toBe('event');
    expect(phaseTarget('report')).toBe('report');
    expect(phaseTarget('haul')).toBe('report');
    expect(phaseTarget('outbound')).toBeNull();
  });

  it('keeps the crew inside the place range and the spare workforce', () => {
    const b = crewBounds([2, 6], 4);
    expect(b).toEqual({ min: 2, max: 4 });
    expect(clampCrew(9, b)).toBe(4);
    expect(clampCrew(0, b)).toBe(2);
    expect(crewBounds([2, 6], 0)).toEqual({ min: 2, max: 2 });
  });

  it('summarises the workforce impact preview', () => {
    expect(impactSummary({ before: 1, after: 1, unstaffed: [] }).none).toBe(true);
    const i = impactSummary({ before: 1, after: 0.9, unstaffed: [{ building: 4, lost: 1 }, { building: 7, lost: 2 }] });
    expect(i).toMatchObject({ lost: 3, buildings: 2, none: false, before: 100, after: 90 });
  });

  it('shows exact chances with a tone', () => {
    expect(chanceTone(85)).toBe('good');
    expect(chanceTone(55)).toBe('fair');
    expect(chanceTone(12)).toBe('poor');
  });
});

describe('rewards', () => {
  it('turns effects into reward chips with German text', () => {
    expect(effectChips({ k: 'res', bundle: { schrott: 12, nahrung: -3 } })).toEqual([
      { icon: 'res.schrott', text: '+12 Schrott', tone: 'good' }, { icon: 'res.nahrung', text: '−3 Nahrung', tone: 'bad' }]);
    expect(effectChips({ k: 'residents', n: 0 })).toEqual([]);
    expect(effectChips({ k: 'blueprint', id: 'bp_x' } as never, [{ id: 'werkbank', blueprint: 'bp_x' } as never])[0]!.text).toBe('Bauplan: Werkbank');
  });

  it('counts only what actually arrived in storage', () => {
    expect(stockGain({ schrott: 10, nahrung: 5 } as never, { schrott: 14, nahrung: 4 } as never)).toEqual({ schrott: 4 });
  });
});

describe('research', () => {
  it('lays out columns per tier and bands per branch without overlap', () => {
    const defs = [
      { id: 'a', branch: 'licht' as ResearchBranch, pos: [0, 0] as [number, number] },
      { id: 'b', branch: 'licht' as ResearchBranch, pos: [1, 1] as [number, number] },
      { id: 'c', branch: 'handwerk' as ResearchBranch, pos: [0, 0] as [number, number] },
    ];
    const l = researchLayout(defs as never);
    expect(l.columns.length).toBe(2);
    expect(l.bands.length).toBe(2);
    const boxes = l.nodes.map((n) => [n.x, n.y, n.x + RESEARCH_CELL.w, n.y + RESEARCH_CELL.h] as const);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const [a, b] = [boxes[i]!, boxes[j]!];
      expect(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]).toBe(true);
    }
    for (const b of boxes) { expect(b[2]).toBeLessThanOrEqual(l.width); expect(b[3]).toBeLessThanOrEqual(l.height); }
  });

  it('explains the Datenkern reserve', () => {
    expect(blockedByReserve(2, { have: 3, free: 1 }, false)).toBe(true);
    expect(blockedByReserve(2, { have: 3, free: 1 }, true)).toBe(false);
    expect(blockedByReserve(4, { have: 3, free: 1 }, false)).toBe(false);
    expect(datenkernLine(2, { have: 3, reserved: 2, free: 1 }, false)).toBe('Braucht 2 Datenkerne. Für die Geschichte nötig: 2 · du hast: 3 · frei: 1');
  });
});

describe('Wachbuch, specialists, Stadt', () => {
  it('groups echos by thread, Alltags-Echos last', () => {
    const g = groupEchos([{ k: 'alltag', seed: 1, read: false, faded: false }, { k: 'echo', id: 'e_b1' as never, read: true }, { k: 'echo', id: 'e_a1' as never, read: false }],
      (id) => (id === 'e_a1' ? 'A' : id === 'e_b1' ? 'B' : null));
    expect(g.map((x) => x.key)).toEqual(['A', 'B', 'alltag']);
    expect(g[0]!.items[0]!.index).toBe(2);
  });

  it('shows collection tabs only once something was found', () => {
    expect(visibleWachbuchTabs({})).toEqual(['echos', 'stimmen', 'chronik', 'erfolge']);
    expect(visibleWachbuchTabs({ sternbilder: 1 })).toContain('sternbilder');
  });

  it('marks codex entries and achievements', () => {
    expect(codexEntries(['a', 'b'], ['b', 'z'])).toEqual([{ id: 'a', found: false }, { id: 'b', found: true }, { id: 'z', found: true }]);
    const g = achievementGroups([{ id: 'x', group: 'baumeister' }, { id: 'y', group: 'baumeister' }], (id) => id === 'y');
    expect(g).toEqual([{ group: 'baumeister', done: 1, items: [{ id: 'y', done: true }, { id: 'x', done: false }] }]);
  });

  it('draws progress as pips and steps', () => {
    expect(faehrteSteps(2)).toEqual([true, true, false]);
    expect(skillPips(3)).toEqual([true, true, true, false, false]);
    expect(xpShare(50, 200)).toBe(0.25);
    expect(xpShare(5, 0)).toBe(1);
  });

  it('sorts breakdowns by effect and drops zero rows', () => {
    expect(breakdownRows([{ key: 'a', value: 1 }, { key: 'b', value: -4 }, { key: 'c', value: 0 }])).toEqual([{ key: 'b', value: -4 }, { key: 'a', value: 1 }]);
  });

  it('caps the trade amount by stock and day volume', () => {
    expect(maxTradeAmount(100, 30, 2)).toBe(15);
    expect(maxTradeAmount(10, 30, 2)).toBe(10);
    expect(maxTradeAmount(10, 30, 0)).toBe(0);
  });
});

describe('assembly, ending, legacy', () => {
  it('splits the mood into whole percentages that add up to 100', () => {
    const m = moodShares({ morgen: 1, abend: 1, zwielicht: 1 });
    expect(Object.values(m).reduce((a, b) => a + b, 0)).toBe(100);
    expect(moodShares({})).toEqual({ morgen: 0, abend: 0, zwielicht: 0, waechter: 0 });
  });

  it('reads ending lines as far as they exist', () => {
    const keys = new Set(['ending.abend.text.1', 'ending.abend.text.2']);
    expect(endingLines('abend', (k) => keys.has(k))).toEqual(['ending.abend.text.1', 'ending.abend.text.2']);
  });

  it('keeps the legacy budget and the Eide multiplier', () => {
    const perks = [{ id: 'a', cost: 3 }, { id: 'b', cost: 5 }];
    expect(legacyBudget(6, perks, ['a'])).toEqual({ spent: 3, left: 3, ok: true });
    expect(legacyBudget(6, perks, ['a', 'b']).ok).toBe(false);
    expect(eideMultiplier([{ id: 'x', pointsMul: 1.5 }, { id: 'y', pointsMul: 1.2 }], ['x', 'y'])).toBeCloseTo(1.8);
    expect(toggleIn(['a'], 'a')).toEqual([]);
    expect(toggleIn([], 'a')).toEqual(['a']);
  });
});

describe('offline, settings, photo', () => {
  it('writes the offline summary in a fixed order without zero lines', () => {
    const lines = offlineLines({ elapsedMs: 3 * 3600000 + 10 * 60000, simulated: true, ruecklage: {}, wissenToQueue: 0, finishedJobs: 1, reportsWaiting: 0, expeditionsClaimed: 0, arrivals: 2, nightBridged: false });
    expect(lines.length).toBe(3);
    expect(lines[0]!.text).toContain('3 Stunden 10 Minuten');
    expect(awayText(60000)).toBe('eine Minute');
    expect(awayText(3600000)).toBe('eine Stunde');
  });

  it('suggests one next step', () => {
    expect(suggestNext({ reportsWaiting: 1, ruecklageEmpty: false, researchUnlocked: true, queueEmpty: true })).toBe('report');
    expect(suggestNext({ reportsWaiting: 0, ruecklageEmpty: false, researchUnlocked: true, queueEmpty: true })).toBe('collect');
    expect(suggestNext({ reportsWaiting: 0, ruecklageEmpty: true, researchUnlocked: true, queueEmpty: true })).toBe('research');
    expect(suggestNext({ reportsWaiting: 0, ruecklageEmpty: true, researchUnlocked: false, queueEmpty: true })).toBe('build');
  });

  it('cleans pasted save text and names import errors', () => {
    expect(cleanSaveText(' AFT1:ab\n cd \t')).toBe('AFT1:abcd');
    expect(importErrorKey('crc')).toBe('scr.settings.import.error.crc');
    expect(importErrorKey('weird')).toBe('scr.settings.import.error.other');
    expect(importErrorKey(undefined)).toBe('scr.settings.import.error.other');
  });

  it('labels volumes, bookmarks and photo files', () => {
    expect(volumeText(0.456)).toBe('46 %');
    expect(volumeText(2)).toBe('100 %');
    expect(bookmarkLabel({ id: 'vorabend' as never, chapter: 5 })).toBe('Lesezeichen am Vorabend');
    expect(photoName('Glühwürmchen Süd', 12.7)).toBe('afterlight-gluehwuermchen-sued-tag12.png');
    expect(photoName('', 1)).toBe('afterlight-stadt-tag1.png');
  });
});

describe('claim haul (regression: ring extras and foray blueprints were missing from the unpacked chest)', () => {
  it('lists everything the claim announced, once, in order, plus the silent haul effects', () => {
    const echos = [{ k: 'echo', id: 'e_lampe', read: false }, { k: 'alltag', seed: 3, read: false, faded: false }] as never;
    const fx = claimEffects({ schrott: 12 }, [
      { type: 'expedition/claimed', id: 1, tier: 2, auto: false },
      { type: 'wunderteil/found', n: 1 },
      { type: 'codex/added', category: 'fundstuecke', id: 'f_uhr' },
      { type: 'unlock/blueprint', id: 'bp_zier1' },
      { type: 'echo/found', index: 1 },
      { type: 'echo/found', index: 0 },
      { type: 'echo/found', index: 7 },
    ] as never, echos, [
      { k: 'res', bundle: { schrott: 99 } }, { k: 'codex', category: 'fundstuecke', id: 'f_uhr' }, { k: 'lootMul', pct: 20 },
      { k: 'status', who: 'leader', status: 'verletzt', minutes: 0 }, { k: 'zuversicht', delta: 3, days: 1, key: 'x' },
    ] as never);
    expect(fx.map((e) => e.k)).toEqual(['res', 'wunderteil', 'codex', 'blueprint', 'alltagsEcho', 'echo', 'status', 'zuversicht']);
    expect(fx[0]).toEqual({ k: 'res', bundle: { schrott: 12 } });
  });
  it('an empty claim gives no chips', () => {
    expect(claimEffects({}, [], [], [{ k: 'licht', n: -3 }] as never)).toEqual([]);
  });
});

describe('rank line (regression: a pending rank-up read as »Höher geht es nicht«)', () => {
  it('names the next threshold below the top rank, even when the Leuchtkraft already passed it', () => {
    expect(rankLine({ rank: 0, leuchtkraft: 127.6, next: 28 }, 50)).toBe('127 von 28 Leuchtkraft bis zum nächsten Rang');
    expect(rankLine({ rank: 3, leuchtkraft: 300, next: 448 }, 50)).toBe('300 von 448 Leuchtkraft bis zum nächsten Rang');
  });
  it('says so only at the top rank', () => {
    expect(rankLine({ rank: 50, leuchtkraft: 60000, next: 55200 }, 50)).toBe('60.000 Leuchtkraft. Höher geht es nicht.');
  });
});
