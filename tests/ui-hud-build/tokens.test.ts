// Visual tokens: every text pair keeps WCAG 4.5:1, and tokens.css carries exactly the values of tokens.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TEXT_PAIRS, TOKENS, contrastRatio, cssColor, luminance } from '../../src/ui/kit';

const css = (file: string): string => readFileSync(new URL('../../src/ui/' + file, import.meta.url), 'utf8');

describe('tokens', () => {
  it('computes WCAG luminance and contrast', () => {
    expect(luminance('#000000')).toBe(0);
    expect(luminance('#FFFFFF')).toBeCloseTo(1, 6);
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 6);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 6);
    expect(cssColor(0xffb347)).toBe('#ffb347');
    expect(cssColor(0x45)).toBe('#000045');
  });

  it.each(TEXT_PAIRS.map(([fg, bg]) => [fg, bg] as const))('%s on %s reaches 4.5:1', (fg, bg) => {
    expect(contrastRatio(TOKENS[fg], TOKENS[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('tokens.css declares every token with the same value', () => {
    const text = css('kit/tokens.css');
    for (const [id, hex] of Object.entries(TOKENS)) {
      const m = new RegExp(`--${id}:\\s*(#[0-9A-Fa-f]{6})`).exec(text);
      expect(m, id).not.toBeNull();
      expect(m![1]!.toUpperCase(), id).toBe(hex.toUpperCase());
    }
  });

  it('every CSS variable the kit and HUD use is declared', () => {
    const sources = ['kit/tokens.css', 'kit/kit.css', 'hud/hud.css'].map(css).join('\n');
    const declared = new Set([...sources.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const used = new Set([...sources.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]));
    const runtime = new Set(['--swatch']);   // set per element from TypeScript
    for (const v of used) expect(declared.has(v) || runtime.has(v!), v).toBe(true);
  });

  it('the UI never blurs the canvas and only animates transform and opacity', () => {
    for (const file of ['kit/kit.css', 'hud/hud.css']) {
      const text = css(file);
      expect(text.includes('backdrop-filter:'), file).toBe(false);
      for (const m of text.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\}\s*\}/g)) {
        const props = [...m[1]!.matchAll(/([a-z-]+)\s*:/g)].map((x) => x[1]);
        for (const p of props) expect(['transform', 'opacity'], `${file}: ${m[0].slice(0, 40)}`).toContain(p);
      }
      for (const m of text.matchAll(/transition:\s*([^;}]+)/g)) {
        for (const part of m[1]!.split(',')) expect(['transform', 'opacity'], `${file}: ${part}`).toContain(part.trim().split(/\s+/)[0]);
      }
    }
  });
});

describe('kit.css resets', () => {
  it('element resets carry zero specificity so component classes (primary button colour, font size) win', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(new URL('../../src/ui/kit/kit.css', import.meta.url), 'utf8');
    // a rule like `.k-root button { color: inherit }` (0,1,1) beats `.k-btn--primary` (0,1,0)
    expect(css).not.toMatch(/(^|\})\s*\.k-root\s+(button|input|textarea|select)\b/m);
    expect(css).toContain(':where(.k-root button)');
  });
});
