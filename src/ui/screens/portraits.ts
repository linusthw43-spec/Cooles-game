// Generated speaker portraits (layered SVG, no binary assets), registered with the kit through registerPortraits (ARCHITECTURE 15.1).
// Every face is built from the same bust; hair, clothes, accessories and the rim light of the speaker's colour make the person.
import type { SpeakerId } from '../../core/content';
import { h } from '../kit';

interface Look {
  bg: string; rim: string; skin: string; shade: string; hair: string; cloth: string; collar: string;
  hairShape: string; extra: string; eyes?: 'open' | 'calm' | 'glasses';
}

const BUST = 'M14 100 C16 78 30 70 50 70 C70 70 84 78 86 100 Z';
const NECK = 'M42 58 L42 72 L58 72 L58 58 Z';

const LOOKS: Record<Exclude<SpeakerId, 'ki'>, Look> = {
  ilka: {
    bg: '#121C30', rim: '#FFB347', skin: '#E2B595', shade: '#B98668', hair: '#9AA3AE', cloth: '#3A4E7E', collar: '#1A2740',
    hairShape: '<path d="M29 40 C28 22 40 15 51 15 C63 15 72 23 71 40 C67 31 58 27 50 27 C41 27 34 31 29 40 Z"/><path d="M27 33 L73 33 L70 25 C62 18 38 18 30 25 Z" fill="#26375A"/><path d="M30 33 L70 33" stroke="#FFB347" stroke-width="1.5"/>',
    extra: '<g stroke="#FFC266" stroke-width="2" fill="none"><circle cx="70" cy="86" r="4"/><path d="M70 90 L70 97 M70 94 L73 94"/></g>',
  },
  yaro: {
    bg: '#120F26', rim: '#8A7DB8', skin: '#6B4430', shade: '#4E2F20', hair: '#15110F', cloth: '#2A2448', collar: '#4B4273',
    hairShape: '<path d="M22 60 C20 30 34 12 50 12 C66 12 80 30 78 60 L70 62 C72 40 64 26 50 26 C36 26 28 40 30 62 Z" fill="#2A2448"/><path d="M33 34 C38 27 62 27 67 34 C60 31 40 31 33 34 Z"/>',
    extra: '<g fill="#C9C0E6" opacity="0.9"><path d="M78 18 l-6 -4 l1 6 z M78 18 l6 -4 l-1 6 z"/><circle cx="78" cy="19" r="1"/></g>',
  },
  nuri: {
    bg: '#0C1322', rim: '#45E0E8', skin: '#C08A64', shade: '#97684A', hair: '#2B1A12', cloth: '#145A63', collar: '#1E7C86',
    hairShape: '<path d="M28 44 C26 22 38 14 50 14 C62 14 74 22 72 44 C70 34 62 26 50 26 C38 26 30 34 28 44 Z"/><path d="M70 40 C78 52 76 70 70 82 L66 80 C70 68 70 54 66 44 Z"/>',
    extra: '<g stroke="#63B7BC" stroke-width="1.6" fill="none"><path d="M24 92 L34 84 M26 96 L38 87"/></g>',
  },
  sunniva: {
    bg: '#0C1322', rim: '#B5F5F7', skin: '#F0D2C0', shade: '#C9A493', hair: '#E6E9EE', cloth: '#26375A', collar: '#EEF3F8',
    hairShape: '<path d="M30 44 C28 24 40 16 50 16 C60 16 72 24 70 44 C67 33 60 28 50 28 C40 28 33 33 30 44 Z"/><circle cx="50" cy="13" r="7"/>',
    extra: '', eyes: 'glasses',
  },
  tome: {
    bg: '#120E0B', rim: '#FF7A3D', skin: '#B57C55', shade: '#8C5A3B', hair: '#1E1612', cloth: '#5A2F1E', collar: '#2A1A12',
    hairShape: '<path d="M30 38 C30 24 40 18 50 18 C60 18 70 24 70 38 C66 30 60 28 50 28 C40 28 34 30 30 38 Z"/><path d="M34 50 C34 66 42 70 50 70 C58 70 66 66 66 50 C62 58 56 60 50 60 C44 60 38 58 34 50 Z"/>',
    extra: '<path d="M38 82 L62 82 L64 100 L36 100 Z" fill="#7A4630"/>',
  },
  jorinde: {
    bg: '#0B1612', rim: '#78D98B', skin: '#DDB08E', shade: '#B48765', hair: '#4A3A22', cloth: '#1F3B2C', collar: '#2E5A40',
    hairShape: '<path d="M26 70 C22 40 32 14 50 14 C68 14 78 40 74 70 L66 66 C70 44 62 28 50 28 C38 28 30 44 34 66 Z"/>',
    extra: '<g fill="#78D98B"><path d="M30 26 c4 -6 10 -6 12 -2 c-4 2 -8 3 -12 2z"/><path d="M60 22 c4 -4 9 -3 10 1 c-4 1 -7 1 -10 -1z"/></g>',
  },
  odile: {
    bg: '#120F26', rim: '#9B8CFF', skin: '#E8C9B4', shade: '#BC9D8A', hair: '#111018', cloth: '#2A2448', collar: '#9B8CFF',
    hairShape: '<path d="M30 46 C28 22 40 12 52 12 C66 12 74 24 70 46 C68 32 62 24 50 24 C42 24 34 30 30 46 Z"/><path d="M30 46 C30 54 34 58 36 58 L34 44 Z"/>',
    extra: '<path d="M36 74 L50 86 L64 74 L64 70 L50 80 L36 70 Z" fill="#9B8CFF" opacity="0.85"/>', eyes: 'calm',
  },
  wenzel: {
    bg: '#0C1322', rim: '#FFE9C4', skin: '#5C3B2A', shade: '#422819', hair: '#C9C2B8', cloth: '#1A2740', collar: '#3A4E7E',
    hairShape: '<path d="M31 38 C32 26 40 20 50 20 C60 20 68 26 69 38 C64 32 58 30 50 30 C42 30 36 32 31 38 Z"/><path d="M26 34 L74 34 L70 22 C60 16 40 16 30 22 Z" fill="#26375A"/><path d="M26 34 L80 36" stroke="#26375A" stroke-width="3"/>',
    extra: '<g><rect x="66" y="80" width="10" height="13" fill="#26375A"/><circle cx="71" cy="86" r="3" fill="#FFE9C4"/></g>',
  },
  erzaehler: {
    bg: '#0C1322', rim: '#FFC266', skin: '#C9A27E', shade: '#9C7A5C', hair: '#3A2E26', cloth: '#26375A', collar: '#121C30',
    hairShape: '<path d="M30 40 C30 22 40 16 50 16 C60 16 70 22 70 40 C66 30 60 27 50 27 C40 27 34 30 30 40 Z"/>',
    extra: '<g fill="none" stroke="#FFC266" stroke-width="1.8"><path d="M30 88 L50 84 L70 88 L70 100 L50 96 L30 100 Z"/><path d="M50 84 L50 96"/></g>',
  },
  bewohner: {
    bg: '#121C30', rim: '#FFB347', skin: '#A77E62', shade: '#7E5C46', hair: '#2A2220', cloth: '#26375A', collar: '#1A2740',
    hairShape: '<path d="M30 42 C30 22 40 16 50 16 C60 16 70 22 70 42 C66 31 60 27 50 27 C40 27 34 31 30 42 Z"/>',
    extra: '<g><rect x="70" y="14" width="16" height="20" fill="#05070D" stroke="#26375A"/><rect x="72" y="16" width="5" height="7" fill="#FFC266"/><rect x="79" y="16" width="5" height="7" fill="#FFC266" opacity="0.6"/></g>',
  },
  elin: {
    bg: '#0B1418', rim: '#EEF3F8', skin: '#EBD3C3', shade: '#C2A797', hair: '#F2F4F6', cloth: '#1E7C86', collar: '#EEF3F8',
    hairShape: '<path d="M28 50 C26 26 38 15 50 15 C62 15 74 26 72 50 C70 34 62 27 50 27 C38 27 30 34 28 50 Z"/>',
    extra: '<g stroke="#FFE9C4" stroke-width="1.6" fill="none" opacity="0.9"><path d="M36 14 L40 8 L45 13 L50 6 L55 13 L60 8 L64 14"/></g>', eyes: 'calm',
  },
};

function eyes(kind: Look['eyes'], skinShade: string): string {
  if (kind === 'glasses') return '<g fill="none" stroke="#EEF3F8" stroke-width="1.6"><rect x="36" y="40" width="11" height="8"/><rect x="53" y="40" width="11" height="8"/><path d="M47 43 L53 43"/></g><g fill="#05070D"><circle cx="41.5" cy="44" r="1.4"/><circle cx="58.5" cy="44" r="1.4"/></g>';
  if (kind === 'calm') return `<g stroke="#05070D" stroke-width="1.6" fill="none"><path d="M38 45 Q42 47 46 45"/><path d="M54 45 Q58 47 62 45"/></g><path d="M47 55 Q50 57 53 55" stroke="${skinShade}" stroke-width="1.4" fill="none"/>`;
  return `<g fill="#05070D"><circle cx="42" cy="44.5" r="1.7"/><circle cx="58" cy="44.5" r="1.7"/></g><path d="M38 40 L46 39 M54 39 L62 40" stroke="#05070D" stroke-width="1.2" opacity="0.6"/><path d="M46 56 Q50 58 54 56" stroke="${skinShade}" stroke-width="1.4" fill="none"/>`;
}

/** SVG markup of a 100 × 100 portrait. */
export function portraitSvg(id: SpeakerId): string {
  if (id === 'ki') {
    return '<rect width="100" height="100" fill="#05070D"/>'
      + '<radialGradient id="kg" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#45E0E8" stop-opacity="0.5"/><stop offset="1" stop-color="#05070D" stop-opacity="0"/></radialGradient>'
      + '<circle cx="50" cy="50" r="46" fill="url(#kg)"/>'
      + '<g fill="none" stroke="#45E0E8" stroke-width="1.6"><circle cx="50" cy="50" r="30" stroke-dasharray="4 3"/><circle cx="50" cy="50" r="20" opacity="0.7"/></g>'
      + '<path d="M50 30 C58 42 60 48 60 54 a10 10 0 0 1 -20 0 C40 48 42 42 50 30 Z" fill="#B5F5F7"/>'
      + '<path d="M50 44 C54 50 55 53 55 56 a5 5 0 0 1 -10 0 C45 53 46 50 50 44 Z" fill="#FFB347"/>';
  }
  const L = LOOKS[id];
  const gid = 'pg_' + id;
  return `<rect width="100" height="100" fill="${L.bg}"/>`
    + `<radialGradient id="${gid}" cx="70%" cy="30%" r="80%"><stop offset="0" stop-color="${L.rim}" stop-opacity="0.32"/><stop offset="1" stop-color="${L.bg}" stop-opacity="0"/></radialGradient>`
    + `<rect width="100" height="100" fill="url(#${gid})"/>`
    + `<path d="${BUST}" fill="${L.cloth}"/><path d="M40 70 L50 82 L60 70 Z" fill="${L.collar}"/>`
    + `<path d="${NECK}" fill="${L.shade}"/>`
    + `<ellipse cx="50" cy="44" rx="20" ry="23" fill="${L.skin}"/>`
    + `<path d="M50 21 C62 21 70 31 70 44 C70 58 62 67 50 67 C58 60 62 52 62 44 C62 32 58 25 50 21 Z" fill="${L.shade}" opacity="0.55"/>`
    + `<g fill="${L.hair}">${L.hairShape}</g>`
    + eyes(L.eyes, L.shade)
    + `<path d="M70 30 C76 40 76 52 70 62" stroke="${L.rim}" stroke-width="2" fill="none" opacity="0.85"/>`
    + `<path d="M84 76 C88 84 88 92 86 100" stroke="${L.rim}" stroke-width="2" fill="none" opacity="0.6"/>`
    + L.extra;
}

/** Portrait element for the kit (registerPortraits). */
export function portrait(id: SpeakerId, size: number): HTMLElement {
  const el = h('span.scr-portrait', { 'data-speaker': id, 'aria-hidden': 'true' });
  el.style.width = size + 'px';
  el.style.height = size + 'px';
  el.innerHTML = `<svg viewBox="0 0 100 100" width="${size}" height="${size}">${portraitSvg(id)}</svg>`;
  return el;
}
