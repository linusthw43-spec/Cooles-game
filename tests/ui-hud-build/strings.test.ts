// t() coverage of the HUD: every hud.* key the HUD sources pass to t() exists in src/content/strings/de/hud.ts, every dynamic key family
// is complete, and the table carries no dead keys. The table is read as text (tests/ui-hud-build may not import src/content).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RESOURCES } from '../../src/core';

const root = new URL('../../', import.meta.url);
const read = (p: string): string => readFileSync(new URL(p, root), 'utf8');
const dir = (p: string): string[] => readdirSync(new URL(p, root)).filter((f) => f.endsWith('.ts')).map((f) => p + f);

const tableText = read('src/content/strings/de/hud.ts');
const table = new Map<string, string>();
for (const m of tableText.matchAll(/^\s*'([^']+)':\s*'((?:[^'\\]|\\.)*)',?\s*$/gm)) table.set(m[1]!, m[2]!);
const sourceFiles = [...dir('src/ui/hud/'), ...dir('src/ui/kit/'), 'src/ui/index.ts'];
const sources = sourceFiles.map((f) => ({ f, text: read(f) }));

/** Dynamic key families: prefix (as written in the source, ending with '.') -> every suffix the HUD can produce. */
const FAMILIES: Record<string, readonly string[]> = {
  'hud.status.': ['ok', 'queued', 'constructing', 'upgrading', 'paused', 'dunkel', 'unterbesetzt', 'mangel', 'voll', 'energie', 'bereit'],
  'hud.factor.': ['light', 'workers', 'inputs', 'energy', 'mood', 'bonus'],
  'hud.source.': ['voll', 'gedimmt', 'aus', 'getrennt'],
  'hud.ruin.': ['queued', 'salvaging', 'preserving'],
  'hud.aura.': ['kultur', 'gruen'],
  'hud.quelle.': ['siegeln', 'betten', 'siegeln.desc', 'betten.desc'],
  'hud.quelle.mode.': ['offen', 'lichtquell', 'schlafstatt'],
  'hud.quelle.notHolding.': ['siegeln', 'betten'],
  'hud.quelle.done.': ['lichtquell', 'schlafstatt'],
  'hud.night.': ['halten', 'sparen', 'notlicht', 'halten.desc', 'sparen.desc', 'notlicht.desc'],
  'hud.stimmung.': ['strahl', 'kerze'],
  'hud.weather.': ['klar', 'wechselhaft', 'sturm'],
  'hud.flood.active.': ['flut', 'sternennacht'],
  'hud.band.': ['rueckzug', 'normal', 'aufbruch'],
  'hud.perf.preset.': ['low', 'medium', 'high'],
  'hud.overlay.': ['none', 'licht', 'energie', 'zuversicht', 'druck', 'none.desc', 'licht.desc', 'energie.desc', 'zuversicht.desc', 'druck.desc'],
  'hud.prompt.name.s.': Array.from({ length: 16 }, (_, i) => String(i)),
  'hud.toast.feature.': ['funken', 'research', 'expeditions', 'forecast'],
};
/** Optional family: shown only when the key exists (has()). */
const OPTIONAL: Record<string, readonly string[]> = { 'hud.res.desc.': RESOURCES };
/** Prefixes that build UI anchor ids, not string keys. */
const ANCHOR_PREFIXES = ['hud.alert.', 'hud.res.'];

// A literal is a string key unless every occurrence of it is an anchor id (data-anchor, anchor:, dataset.anchor, toolButton's anchor argument).
const total = new Map<string, number>();
const asAnchor = new Map<string, number>();
const prefixes = new Set<string>();
const bump = (m: Map<string, number>, k: string): void => { m.set(k, (m.get(k) ?? 0) + 1); };
for (const { text } of sources) {
  for (const m of text.matchAll(/'(hud\.[A-Za-z0-9_.]+)'/g)) { if (m[1]!.endsWith('.')) prefixes.add(m[1]!); else bump(total, m[1]!); }
  for (const m of text.matchAll(/(?:'data-anchor':\s*|anchor:\s*|dataset\.anchor\s*=\s*)'(hud\.[A-Za-z0-9_.]+)'/g)) bump(asAnchor, m[1]!);
  for (const m of text.matchAll(/toolButton\([^\n]*?, '(hud\.[A-Za-z0-9_.]+)', \(\)/g)) bump(asAnchor, m[1]!);
}
const stringKeys = [...total.keys()].filter((k) => (asAnchor.get(k) ?? 0) < total.get(k)!);

describe('hud strings', () => {
  it('the table parses and holds only hud.* keys', () => {
    expect(table.size).toBeGreaterThan(300);
    const declared = [...tableText.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]!);
    expect(declared.length).toBe(table.size);                       // every entry is a plain one-line string
    expect(new Set(declared).size).toBe(declared.length);           // no duplicates
    for (const k of declared) expect(k.startsWith('hud.'), k).toBe(true);
  });

  it('every literal key the HUD uses exists', () => {
    const missing = stringKeys.filter((k) => !table.has(k));
    expect(missing).toEqual([]);
  });

  it('every dynamic key family is known to this test and complete', () => {
    for (const p of prefixes) {
      if (ANCHOR_PREFIXES.includes(p)) continue;
      expect(p in FAMILIES || p in OPTIONAL, 'unknown dynamic key family ' + p).toBe(true);
    }
    for (const [p, suffixes] of Object.entries(FAMILIES)) {
      expect(prefixes.has(p), 'family no longer used: ' + p).toBe(true);
      for (const s of suffixes) expect(table.has(p + s), p + s).toBe(true);
    }
  });

  it('has no dead keys', () => {
    const familyKeys = new Set(Object.entries(FAMILIES).flatMap(([p, ss]) => ss.map((s) => p + s)));
    const optional = new Set(Object.entries(OPTIONAL).flatMap(([p, ss]) => ss.map((s) => p + s)));
    const used = new Set(stringKeys);
    const dead = [...table.keys()].filter((k) => !used.has(k) && !familyKeys.has(k) && !optional.has(k));
    expect(dead).toEqual([]);
  });

  it('is written for players: no empty texts, no technical leftovers, typographic quotes', () => {
    for (const [k, v] of table) {
      expect(v.trim().length, k).toBeGreaterThan(0);
      expect(/TODO|TBD|xxx|\bundefined\b|\bnull\b/i.test(v), k).toBe(false);
      expect(v.includes('"'), k).toBe(false);
      expect(/\{[^}]*\{|\}[^{]*\}/.test(v.replace(/\{[A-Za-z]+\}/g, '')), k).toBe(false);   // balanced {param}
    }
  });

  it('keeps the HUD sources free of umlauts in string literals (strings live in the table)', () => {
    for (const { f, text } of sources) {
      for (const m of text.matchAll(/'([^'\n]*)'/g)) expect(/[äöüÄÖÜß]/.test(m[1]!), `${f}: '${m[1]}'`).toBe(false);
    }
  });

  it('the settlement name suggestions are distinct and fit the name field', () => {
    const names = FAMILIES['hud.prompt.name.s.']!.map((s) => table.get('hud.prompt.name.s.' + s)!);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n.length).toBeLessThanOrEqual(24);
  });
});
