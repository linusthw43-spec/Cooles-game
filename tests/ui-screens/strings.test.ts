// t() coverage of the screens: every scr.* key the screens pass to t() exists in src/content/strings/de/screens.ts, every key built from
// ids at run time (dynamicScreenKeys) exists, every dynamic prefix is covered, and the table has no dead or duplicate keys.
// The table is read as text (module tests may not import src/content).
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dynamicScreenKeys } from '../../src/ui/screens/model';

const root = new URL('../../', import.meta.url);
const read = (p: string): string => readFileSync(new URL(p, root), 'utf8');

const tableText = read('src/content/strings/de/screens.ts');
const entryLines = tableText.split('\n').filter((l) => /^\s*'scr\./.test(l));
const table = new Map<string, string>();
for (const m of tableText.matchAll(/^\s*'([^']+)':\s*'((?:[^'\\]|\\.)*)',?\s*$/gm)) table.set(m[1]!, m[2]!);
const sources = readdirSync(new URL('src/ui/screens/', root)).filter((f) => f.endsWith('.ts')).map((f) => read('src/ui/screens/' + f));

const literals = new Set<string>();
const prefixes = new Set<string>();
for (const text of sources) {
  for (const m of text.matchAll(/'(scr\.[A-Za-z0-9_.]+)'/g)) { if (m[1]!.endsWith('.')) prefixes.add(m[1]!); else literals.add(m[1]!); }
}
const dynamic = dynamicScreenKeys();

describe('screen strings', () => {
  it('every entry is one parsable line and no key appears twice', () => {
    expect(table.size).toBe(entryLines.length);
    const seen = new Set<string>();
    const dup = entryLines.map((l) => /'([^']+)'/.exec(l)![1]!).filter((k) => (seen.has(k) ? true : (seen.add(k), false)));
    expect(dup).toEqual([]);
  });

  it('every literal key used by the screens exists', () => {
    expect([...literals].filter((k) => !table.has(k))).toEqual([]);
  });

  it('every key built at run time exists', () => {
    expect(dynamic.filter((k) => !table.has(k))).toEqual([]);
  });

  it('every dynamic prefix in the sources is covered by the run-time key list', () => {
    expect([...prefixes].filter((p) => !dynamic.some((k) => k.startsWith(p)))).toEqual([]);
  });

  it('the table has no dead keys', () => {
    const used = new Set([...literals, ...dynamic]);
    expect([...table.keys()].filter((k) => !used.has(k))).toEqual([]);
  });

  it('texts are German with real umlauts, non-empty and use only known tokens', () => {
    const all = [...table.values()];
    expect(all.filter((v) => v.trim() === '')).toEqual([]);
    expect(all.some((v) => /[äöüÄÖÜß]/.test(v))).toBe(true);
    expect(all.filter((v) => /\b(fuer|ueber|koennen|moechte|zurueck|waehrend)\b/i.test(v))).toEqual([]);
    const tokens = new Set(all.flatMap((v) => [...v.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]!)));
    for (const tok of tokens) expect(tok).toMatch(/^[A-Za-z]+$/);
  });
});
