// Import rules of ARCHITECTURE 2.1, enforced by scanning import statements.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

function walk(dir: string, out: string[] = []): string[] {
  let entries: string[] = [];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|cjs|mjs)$/.test(name) && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

interface Import { spec: string; typeOnly: boolean; target: string }   // target: repo-relative posix path without extension, or the bare package name
interface Source { file: string; text: string; code: string; imports: Import[] }

function strip(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
}
function parse(file: string): Source {
  const text = readFileSync(file, 'utf8');
  const code = strip(text);
  const rel = relative(ROOT, file).split(sep).join('/');
  const imports: Import[] = [];
  const re = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^'"`;]*?\sfrom\s+)?['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (let m = re.exec(code); m; m = re.exec(code)) {
    const spec = m[3] ?? m[4] ?? m[5]!;
    let target = spec;
    if (spec.startsWith('.')) {
      const abs = resolve(dirname(file), spec);
      let isDir = false;
      try { isDir = statSync(abs).isDirectory(); } catch { isDir = false; }
      target = relative(ROOT, isDir ? join(abs, 'index') : abs).split(sep).join('/').replace(/\.ts$/, '');   // a directory import means its index
    }
    imports.push({ spec, typeOnly: !!m[2], target });
  }
  return { file: rel, text, code, imports };
}

const SOURCES = [...walk(join(ROOT, 'src')), ...walk(join(ROOT, 'tests'))].map(parse);
const under = (prefix: string): Source[] => SOURCES.filter((s) => s.file === prefix || s.file.startsWith(prefix.endsWith('/') ? prefix : prefix + '/'));
const inDir = (target: string, dir: string): boolean => target === dir || target === dir.replace(/\.ts$/, '') || target.startsWith(dir + '/');
const isCss = (i: Import): boolean => i.spec.endsWith('.css');

/** Every import of every file under `prefix` must satisfy `allowed`. */
function expectImports(prefix: string, allowed: (i: Import, s: Source) => boolean): void {
  const bad: string[] = [];
  for (const s of under(prefix)) for (const i of s.imports) if (!allowed(i, s)) bad.push(`${s.file} -> ${i.spec}`);
  expect(bad, `forbidden imports under ${prefix}`).toEqual([]);
}

const SYSTEMS = ['city', 'light', 'economy', 'narrative'] as const;
const LAYERS = ['world', 'buildings', 'life'] as const;
// tests/kernel (foundation), tests/integration, tests/content and tests/e2e may import everything.
const MODULE_PATHS: Record<string, string[]> = {
  'sim-city': ['src/sim/city'], 'sim-light': ['src/sim/light'], 'sim-economy': ['src/sim/economy'], 'sim-narrative': ['src/sim/narrative'],
  'render-world': ['src/render/world', 'src/render/shared', 'src/render/index'], 'render-buildings': ['src/render/buildings', 'src/render/shared'],
  'life-fx-audio': ['src/render/life', 'src/render/shared', 'src/audio'], 'ui-hud-build': ['src/ui/kit', 'src/ui/hud', 'src/ui/index'], 'ui-screens': ['src/ui/screens', 'src/ui/kit'],
};

describe('import rules (2.1)', () => {
  it('finds the source tree', () => {
    expect(under('src/core').length).toBeGreaterThan(10);
    expect(under('src/sim/kernel').length).toBeGreaterThan(3);
  });

  it('core imports nothing outside core', () => {
    expectImports('src/core', (i) => inDir(i.target, 'src/core'));
  });

  it('content imports only core and itself', () => {
    expectImports('src/content', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/content'));
  });

  it('the kernel and the save module import only core (and themselves)', () => {
    expectImports('src/sim/kernel', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/sim/kernel'));
    expectImports('src/sim/save', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/sim/save'));
  });

  it.each(SYSTEMS)('sim/%s imports core (not core/ports), the kernel, itself, and content types only', (sys) => {
    const own = 'src/sim/' + sys;
    expectImports(own, (i) => {
      if (i.target === 'src/core/ports') return false;
      if (inDir(i.target, 'src/core') || inDir(i.target, 'src/sim/kernel') || inDir(i.target, own)) return true;
      return inDir(i.target, 'src/content') && i.typeOnly;
    });
  });

  it('only sim/index.ts imports more than one system', () => {
    const offenders = SOURCES.filter((s) => s.file.startsWith('src/') && s.file !== 'src/sim/index.ts')
      .filter((s) => SYSTEMS.filter((sys) => s.imports.some((i) => inDir(i.target, 'src/sim/' + sys))).length > 1).map((s) => s.file);
    expect(offenders).toEqual([]);
    expectImports('src/sim/index.ts', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/sim/kernel') || SYSTEMS.some((sys) => inDir(i.target, 'src/sim/' + sys)));
  });

  it.each(LAYERS)('render/%s imports core, render/shared, itself and three', (layer) => {
    const own = 'src/render/' + layer;
    expectImports(own, (i) => i.target === 'three' || inDir(i.target, 'src/core') || inDir(i.target, 'src/render/shared') || inDir(i.target, own));
  });

  it('render/shared imports core and three; render/index.ts is the only file importing several layers', () => {
    expectImports('src/render/shared', (i) => i.target === 'three' || inDir(i.target, 'src/core') || inDir(i.target, 'src/render/shared'));
    expectImports('src/render/index.ts', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/render/shared') || LAYERS.some((l) => inDir(i.target, 'src/render/' + l)));
    const offenders = SOURCES.filter((s) => s.file.startsWith('src/') && s.file !== 'src/render/index.ts')
      .filter((s) => LAYERS.filter((l) => s.imports.some((i) => inDir(i.target, 'src/render/' + l))).length > 1).map((s) => s.file);
    expect(offenders).toEqual([]);
  });

  it('render/shared exports no function that creates a layer', () => {
    for (const s of under('src/render/shared')) expect(s.code, s.file).not.toMatch(/export\s+(async\s+)?function\s+create\w*(Layer|Renderer)\b/);
  });

  it('audio, platform and the UI layers stay inside their lanes', () => {
    expectImports('src/audio', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/audio'));
    expectImports('src/platform', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/platform') || i.target.startsWith('@capacitor/'));
    expectImports('src/ui/kit', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/ui/kit'));
    expectImports('src/ui/hud', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/ui/kit') || inDir(i.target, 'src/ui/hud'));
    expectImports('src/ui/screens', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/ui/kit') || inDir(i.target, 'src/ui/screens'));
    expectImports('src/ui/index.ts', (i) => inDir(i.target, 'src/core') || inDir(i.target, 'src/ui/kit'));
    expect(SOURCES.filter((s) => s.file.startsWith('src/ui/') && s.imports.some((i) => !isCss(i) && (i.target === 'three' || inDir(i.target, 'src/sim') || inDir(i.target, 'src/render')))).map((s) => s.file)).toEqual([]);
  });

  it('module tests import only their own module, core, the kernel and the fixtures', () => {
    const bad: string[] = [];
    for (const [mod, paths] of Object.entries(MODULE_PATHS)) {
      for (const s of under('tests/' + mod)) for (const i of s.imports) {
        if (!i.spec.startsWith('.')) continue;                       // vitest, node:*
        if (inDir(i.target, 'tests/' + mod) || inDir(i.target, 'tests/fixtures') || inDir(i.target, 'src/core') || inDir(i.target, 'src/sim/kernel')) continue;
        if (paths.some((p) => inDir(i.target, p))) continue;
        bad.push(`${s.file} -> ${i.spec}`);
      }
    }
    expect(bad).toEqual([]);
  });
});

describe('purity rules', () => {
  it('no DOM identifier in src/core', () => {
    const dom = /\b(document|window|navigator|localStorage|performance)\s*\.|\b(HTMLElement|HTMLCanvasElement|HTML[A-Z]\w+Element|PointerEvent|MouseEvent|TouchEvent|KeyboardEvent|Blob|ImageData|AudioContext|requestAnimationFrame)\b/;
    for (const s of under('src/core')) expect(dom.exec(s.code)?.[0], s.file).toBeUndefined();
  });

  it('no wall clock, unseeded randomness or console in src/sim and src/core', () => {
    const impure = /\bDate\b|\bMath\.random\b|\bconsole\b|\bsetTimeout\b|\bsetInterval\b|\bperformance\b/;
    for (const s of [...under('src/sim'), ...under('src/core')]) expect(impure.exec(s.code)?.[0], s.file).toBeUndefined();
  });

  it('player-facing German text stays in string tables', () => {
    // cheap guard: code outside src/content never embeds umlauts in string literals
    const umlaut = /['"`][^'"`\n]*[äöüÄÖÜß][^'"`\n]*['"`]/;
    for (const s of [...under('src/ui'), ...under('src/render'), ...under('src/app'), ...under('src/audio'), ...under('src/platform'), ...under('src/sim')]) expect(umlaut.exec(s.code)?.[0], s.file).toBeUndefined();
  });
});
