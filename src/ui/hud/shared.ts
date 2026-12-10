// Shared context and small building blocks of the HUD module.
import type { BuildingId, ResourceId } from '../../core/ids';
import type { AudioPort, GamePort, Platform, PickResult, RenderPort } from '../../core/ports';
import { RESOURCES } from '../../core/ids';
import { fmtDuration, fmtNum, fmtRate, t } from '../../core/strings';
import type { Bundle, Cell, Rot } from '../../core/types';
import type { CommandResult } from '../../core/sim';
import { Button, Icon, ResIcon, h, onTap } from '../kit';
import type { Scope, UiAnchorId, UiPort } from '../kit';

/** What the build menu or an inspector hands to the placement sheet (placement takes no screen parameters, 13.5). */
export interface PlaceRequest { building: BuildingId; movingId?: number; rot?: Rot; at?: Cell }

export interface Hud {
  readonly ui: UiPort;
  readonly game: GamePort;
  readonly render: RenderPort;
  readonly audio: AudioPort;
  readonly platform: Platform;
  place: PlaceRequest | null;
  /** Starts the placement flow for a building (closes other sheets). */
  startPlacement(req: PlaceRequest): void;
  /** Wipe tool (render.sweep): active flag and cells cleared in this session. */
  readonly sweep: { active: boolean; cleared: number };
  setSweep(on: boolean): void;
  /** Opens the inspector for a world hit (pickups are collected directly). */
  inspect(hit: PickResult): void;
  /** Compact chip numbers (narrow screen or large text). */
  compact(): boolean;
}

export const isLandscape = (): boolean => window.innerWidth > window.innerHeight;

/** Reason text for a rejected command (never empty). */
export function reasonText(r: CommandResult): string {
  return r.ok ? '' : t('reason.' + r.reason);
}

/** Section with a small caps heading. */
export function section(title: string | null, ...children: (HTMLElement | null | false)[]): HTMLElement {
  return h('section.hud-sec', null, title ? h('h3.hud-sec__title', null, title) : null, ...children);
}

/** A label / value line; value may be bound. */
export function line(s: Scope, label: string, value: () => string, opts?: { icon?: string; tone?: () => 'normal' | 'good' | 'warn' | 'bad' }): HTMLElement {
  const v = h('span.hud-line__value');
  const el = h('div.hud-line', null, opts?.icon ? Icon(opts.icon, 18) : null, h('span.hud-line__label', null, label), v);
  s.bind(value, (x) => { v.textContent = x; });
  if (opts?.tone) s.bind(opts.tone, (x) => { el.dataset.tone = x; });
  return el;
}

/** Per-minute rates of a bundle as small rows: icon, name, +n/min. */
export function rateRows(b: Bundle, sign: 1 | -1): HTMLElement {
  const el = h('div.hud-rates');
  for (const id of RESOURCES) {
    const n = b[id];
    if (!n) continue;
    el.appendChild(h('span.hud-rate', { 'data-sign': sign > 0 ? 'plus' : 'minus' }, ResIcon(id), h('span', null, t('res.' + id + '.name')), h('b', null, fmtRate(n * sign))));
  }
  return el;
}

/** Bound bundle list "icon amount" (yields, rewards) without affordability colouring. */
export function bundleText(b: Bundle): string {
  return RESOURCES.filter((id) => (b[id] ?? 0) > 0).map((id) => fmtNum(b[id]!) + ' ' + t('res.' + id + '.name')).join(', ');
}

/** An action button with a cost line under it and a reason when not allowed. */
export function actionButton(s: Scope, o: { label: string; icon?: string; kind?: 'primary' | 'ghost' | 'danger'; anchor?: UiAnchorId; allowed: () => CommandResult; onTap: () => void; detail?: () => string }): HTMLElement {
  const btn = Button(s, { label: o.label, ...(o.icon ? { icon: o.icon } : {}), ...(o.kind ? { kind: o.kind } : {}), ...(o.anchor ? { anchor: o.anchor } : {}), disabled: () => !o.allowed().ok, onTap: o.onTap });
  const note = h('span.hud-act__note');
  s.bind(() => { const r = o.allowed(); return r.ok ? (o.detail ? o.detail() : '') : reasonText(r); }, (v) => { note.textContent = v; note.hidden = v === ''; });
  s.bind(() => o.allowed().ok, (ok) => { note.classList.toggle('is-bad', !ok); });
  return h('div.hud-act', null, btn, note);
}

/** Progress ring (SVG) bound to 0..1. */
export function ring(s: Scope, value: () => number, size = 44, tone: 'amber' | 'cyan' | 'violet' = 'amber'): HTMLElement {
  const NS = 'http://www.w3.org/2000/svg';
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  const track = document.createElementNS(NS, 'circle');
  const fill = document.createElementNS(NS, 'circle');
  for (const n of [track, fill]) { n.setAttribute('cx', String(size / 2)); n.setAttribute('cy', String(size / 2)); n.setAttribute('r', String(r)); }
  track.setAttribute('class', 'hud-ring__track');
  fill.setAttribute('class', 'hud-ring__fill');
  fill.setAttribute('stroke-dasharray', c.toFixed(2));
  fill.setAttribute('transform', `rotate(-90 ${size / 2} ${size / 2})`);
  svg.append(track, fill);
  const label = h('span.hud-ring__label');
  const el = h('span.hud-ring', { 'data-tone': tone }, label);
  el.prepend(svg as unknown as HTMLElement);
  s.bind(() => Math.round(Math.max(0, Math.min(1, value())) * 100), (pct) => {
    fill.setAttribute('stroke-dashoffset', (c * (1 - pct / 100)).toFixed(2));
    label.textContent = pct + '%';
  });
  return el;
}

/** Timer line with remaining time and the Sofortbau (Funken) button. */
// CONTRACT-GAP: build/rush and q.city.timer take one numeric id; ruins and landmark stages use -1 - ruinId (sim-city gap)
export function timerBlock(s: Scope, hud: Hud, id: number, anchor?: UiAnchorId): HTMLElement {
  const q = hud.game.view.q;
  const bar = h('span.k-meter', { role: 'progressbar' }, h('span.k-meter__fill'));
  const fill = bar.firstChild as HTMLElement;
  const text = h('span.hud-timer__text');
  s.bind(() => { const tm = q.city.timer(id); return tm ? `${Math.ceil(tm.remainingSec)}|${tm.totalSec}` : ''; }, (k) => {
    const tm = q.city.timer(id);
    if (!tm) { text.textContent = ''; fill.style.transform = 'scaleX(1)'; return; }
    text.textContent = t('hud.timer.left', { time: fmtDuration(tm.remainingSec) });
    fill.style.transform = `scaleX(${(tm.totalSec > 0 ? 1 - tm.remainingSec / tm.totalSec : 1).toFixed(3)})`;
    void k;
  });
  const rush = Button(s, {
    label: () => { const tm = q.city.timer(id); return t('hud.timer.rush', { n: tm ? tm.rushFunken : 0 }); }, icon: 'bolt', ...(anchor ? { anchor } : {}),
    disabled: () => !hud.game.can({ type: 'build/rush', id }).ok,
    onTap: () => { const r = hud.game.dispatch({ type: 'build/rush', id }); if (!r.ok) hud.ui.toast(reasonText(r), { kind: 'warn' }); },
  });
  const wrap = h('div.hud-timer', null, h('div.hud-timer__row', null, Icon('timer', 18), text), bar, rush);
  s.bind(() => hud.game.view.state.unlocks.features.includes('funken'), (on) => { rush.hidden = !on; });
  return wrap;
}

/** Small icon button for the HUD tool column (48 x 48). */
export function toolButton(icon: string, label: string, anchor: UiAnchorId, fn: () => void): HTMLButtonElement {
  const b = h('button.hud-tool', { type: 'button', 'aria-label': label, title: label, 'data-anchor': anchor }, Icon(icon, 22));
  onTap(b, fn);
  return b;
}

/** Replaces the children of `el`, skipping null / false / undefined. */
export function fill(el: HTMLElement, ...children: (Node | string | null | false | undefined)[]): HTMLElement {
  el.replaceChildren(...children.filter((c): c is Node | string => c !== null && c !== false && c !== undefined));
  return el;
}

/** Name of a resource. */
export const resName = (id: ResourceId): string => t('res.' + id + '.name');

const slotScopes = new WeakMap<HTMLElement, Scope>();
/** Child scope for content rebuilt into `host`: disposes the scope of the previous build so stale bindings stop refreshing. */
export function fresh(parent: Scope, host: HTMLElement): Scope {
  slotScopes.get(host)?.dispose();
  const c = parent.child();
  slotScopes.set(host, c);
  return c;
}
