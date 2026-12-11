// »Leuchtschrift«: a monoline capital alphabet drawn as SVG polylines that ignite stroke by stroke (ARCHITECTURE 15.3).
// Used for the logo and the chapter and ending titles. Glyphs live on a grid of cap height 6; umlaut dots sit above it.
import { h } from '../kit';

interface Glyph { w: number; p: string[] }
const O = '1,0 3,0 4,1 4,5 3,6 1,6 0,5 0,1 1,0';
const P = '0,6 0,0 3,0 4,1 4,2 3,3 0,3';
const DOTS = ['1,-1.6 1,-0.8', '3,-1.6 3,-0.8'];

export const GLYPHS: Record<string, Glyph> = {
  A: { w: 4, p: ['0,6 0,2 2,0 4,2 4,6', '0,3.6 4,3.6'] },
  B: { w: 4, p: ['0,6 0,0 3,0 4,1 4,2 3,3 0,3', '3,3 4,4 4,5 3,6 0,6'] },
  C: { w: 4, p: ['4,0 1,0 0,1 0,5 1,6 4,6'] },
  D: { w: 4, p: ['0,0 3,0 4,1 4,5 3,6 0,6 0,0'] },
  E: { w: 3.6, p: ['3.6,0 0,0 0,6 3.6,6', '0,3 2.8,3'] },
  F: { w: 3.6, p: ['3.6,0 0,0 0,6', '0,3 2.8,3'] },
  G: { w: 4, p: ['4,1 3,0 1,0 0,1 0,5 1,6 4,6 4,3 2.2,3'] },
  H: { w: 4, p: ['0,0 0,6', '4,0 4,6', '0,3 4,3'] },
  I: { w: 0.01, p: ['0,0 0,6'] },
  J: { w: 3.6, p: ['3.6,0 3.6,5 2.6,6 1,6 0,5'] },
  K: { w: 4, p: ['0,0 0,6', '4,0 1.2,3 4,6', '0,3 1.2,3'] },
  L: { w: 3.6, p: ['0,0 0,6 3.6,6'] },
  M: { w: 5, p: ['0,6 0,0 2.5,3.2 5,0 5,6'] },
  N: { w: 4, p: ['0,6 0,0 4,6 4,0'] },
  O: { w: 4, p: [O] },
  P: { w: 4, p: [P] },
  Q: { w: 4, p: [O, '2.6,4.6 4.2,6.4'] },
  R: { w: 4, p: [P, '2,3 4,6'] },
  S: { w: 4, p: ['4,0 1,0 0,1 0,2 1,3 3,3 4,4 4,5 3,6 0,6'] },
  T: { w: 4, p: ['0,0 4,0', '2,0 2,6'] },
  U: { w: 4, p: ['0,0 0,5 1,6 3,6 4,5 4,0'] },
  V: { w: 4, p: ['0,0 2,6 4,0'] },
  W: { w: 5.6, p: ['0,0 1.4,6 2.8,2.4 4.2,6 5.6,0'] },
  X: { w: 4, p: ['0,0 4,6', '4,0 0,6'] },
  Y: { w: 4, p: ['0,0 2,3 4,0', '2,3 2,6'] },
  Z: { w: 4, p: ['0,0 4,0 0,6 4,6'] },
  Ä: { w: 4, p: ['0,6 0,2 2,0 4,2 4,6', '0,3.6 4,3.6', ...DOTS] },
  Ö: { w: 4, p: [O, ...DOTS] },
  Ü: { w: 4, p: ['0,0 0,5 1,6 3,6 4,5 4,0', ...DOTS] },
  0: { w: 4, p: [O, '3.4,0.8 0.6,5.2'] },
  1: { w: 2.4, p: ['0.4,1.2 1.6,0 1.6,6', '0.2,6 2.4,6'] },
  2: { w: 4, p: ['0,1 1,0 3,0 4,1 4,2 0,6 4,6'] },
  3: { w: 4, p: ['0,0 4,0 2,2.6 3,2.6 4,3.6 4,5 3,6 0,6'] },
  4: { w: 4, p: ['3,6 3,0 0,4.2 4,4.2'] },
  5: { w: 4, p: ['4,0 0,0 0,3 3,3 4,4 4,5 3,6 0,6'] },
  6: { w: 4, p: ['3.4,0 1,0 0,1 0,5 1,6 3,6 4,5 4,4 3,3 0,3'] },
  7: { w: 4, p: ['0,0 4,0 1.4,6'] },
  8: { w: 4, p: ['1,3 0,2 0,1 1,0 3,0 4,1 4,2 3,3 1,3 0,4 0,5 1,6 3,6 4,5 4,4 3,3'] },
  9: { w: 4, p: ['4,3 1,3 0,2 0,1 1,0 3,0 4,1 4,5 3,6 0.6,6'] },
  '.': { w: 0.01, p: ['0,5.5 0,6'] },
  ',': { w: 0.6, p: ['0.6,5.4 0,6.8'] },
  ':': { w: 0.01, p: ['0,1.8 0,2.3', '0,5.5 0,6'] },
  '-': { w: 2.4, p: ['0,3.2 2.4,3.2'] },
  '–': { w: 3.2, p: ['0,3.2 3.2,3.2'] },
  '·': { w: 0.01, p: ['0,3 0,3.5'] },
  '!': { w: 0.01, p: ['0,0 0,4.2', '0,5.5 0,6'] },
  '?': { w: 4, p: ['0,1 1,0 3,0 4,1 4,2 2,3.4 2,4.2', '2,5.5 2,6'] },
  '»': { w: 3, p: ['0,1.6 1.4,3 0,4.4', '1.6,1.6 3,3 1.6,4.4'] },
  '«': { w: 3, p: ['1.4,1.6 0,3 1.4,4.4', '3,1.6 1.6,3 3,4.4'] },
  "'": { w: 0.01, p: ['0,0 0,1.4'] },
};

const GAP = 1.5;
const SPACE = 3;
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Splits text into lines of at most `maxChars` characters at word boundaries (a longer word stands alone). */
export function wrapWords(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (cur === '') cur = word;
    else if ((cur + ' ' + word).length <= maxChars) cur += ' ' + word;
    else { lines.push(cur); cur = word; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

/** Width of a line in grid units. */
export function lineWidth(line: string): number {
  let w = 0;
  let first = true;
  for (const ch of line) {
    if (ch === ' ') { w += SPACE; first = true; continue; }
    const g = GLYPHS[ch];
    if (!g) continue;
    w += (first ? 0 : GAP) + g.w;
    first = false;
  }
  return w;
}

/** The title as an igniting SVG; `height` is the cap height in CSS px of one line. Characters outside the alphabet are left out. */
export function leuchtschrift(text: string, o: { height: number; maxChars?: number; delayMs?: number; durationMs?: number; cls?: string; label?: string }): HTMLElement {
  const upper = text.toUpperCase().replace(/[„“”"]/g, '');
  const lines = wrapWords(upper, o.maxChars ?? 14);
  const lineH = 6 + 4;                                           // cap height plus room for umlaut dots and leading
  const widths = lines.map(lineWidth);
  const maxW = Math.max(1, ...widths);
  const pad = 1;
  const svg = document.createElementNS(SVG_NS, 'svg');
  const vbW = maxW + pad * 2;
  const vbH = lines.length * lineH - 2 + pad * 2;
  svg.setAttribute('viewBox', `${-pad} ${-2 - pad} ${vbW} ${vbH}`);
  svg.setAttribute('class', 'scr-ls__svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.width = (vbW * o.height) / 6 + 'px';
  svg.style.height = (vbH * o.height) / 6 + 'px';
  const total = Math.max(1, upper.replace(/\s/g, '').length);
  const dur = o.durationMs ?? 1400;
  let n = 0;
  lines.forEach((line, li) => {
    let x = (maxW - widths[li]!) / 2;
    const y = li * lineH;
    let first = true;
    for (const ch of line) {
      if (ch === ' ') { x += SPACE; first = true; continue; }
      const g = GLYPHS[ch];
      if (!g) continue;
      if (!first) x += GAP;
      first = false;
      for (const pts of g.p) {
        const pl = document.createElementNS(SVG_NS, 'polyline');
        pl.setAttribute('points', pts.split(' ').map((pt) => { const [px, py] = pt.split(',').map(Number) as [number, number]; return `${(px + x).toFixed(2)},${(py + y).toFixed(2)}`; }).join(' '));
        pl.setAttribute('pathLength', '1');
        pl.setAttribute('class', 'scr-ls__stroke');
        pl.style.animationDelay = Math.round((o.delayMs ?? 0) + (n / total) * dur) + 'ms';
        svg.appendChild(pl);
      }
      x += g.w;
      n += 1;
    }
  });
  return h('span.scr-ls', { class: o.cls ?? '', role: 'img', 'aria-label': o.label ?? text }, svg as unknown as HTMLElement);
}
