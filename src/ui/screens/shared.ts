// Building blocks shared by the screens: the full-screen frame, the dialog card, command dispatch with reason toasts, segmented choices.
import type { Command } from '../../core/commands';
import type { CommandResult } from '../../core/sim';
import type { UiScreenId } from '../../core/ids';
import { t } from '../../core/strings';
import { Button, Icon, Scope, h, onTap } from '../kit';
import type { Child, UiPort } from '../kit';
import type { FxChip } from './model';

/** Dispatches a command; a rejection is explained with the reason text (never silently ignored). */
export function run(ui: UiPort, cmd: Command): CommandResult {
  const r = ui.deps.game.dispatch(cmd);
  if (!r.ok) {
    ui.deps.audio.play('ui.deny');
    ui.toast(t('reason.' + r.reason), { kind: 'warn' });
  }
  return r;
}

/** Reason text of a command result, '' when it is allowed. */
export function reasonText(r: CommandResult): string {
  return r.ok ? '' : t('reason.' + r.reason);
}

export interface FrameOptions {
  id: UiScreenId;
  title: string | (() => string);
  kicker?: string | (() => string);              // small line above the title
  tone?: 'amber' | 'cyan' | 'violet';
  actions?: HTMLElement[];                        // header buttons on the right
  tabs?: HTMLElement;
  footer?: HTMLElement;
  bodyClass?: string;
  onClose?: () => void;
}

/** Full-screen frame: header (back, title, actions), optional tabs, scrolling body, optional footer bar in the thumb zone. */
export function frame(ui: UiPort, s: Scope, o: FrameOptions, body: HTMLElement): HTMLElement {
  const back = h('button.k-btn.k-btn--ghost.scr-back', { type: 'button', 'aria-label': t('btn.back'), 'data-anchor': 'screen.back' }, Icon('back', 22));
  onTap(back, () => (o.onClose ? o.onClose() : ui.close(o.id)), { sfx: 'ui.close' });
  const title = h('h1.scr-head__title');
  const kicker = o.kicker ? h('div.scr-head__kicker') : null;
  if (typeof o.title === 'function') s.bind(o.title, (v) => { title.textContent = v; }); else title.textContent = o.title;
  if (kicker && o.kicker) { const k = o.kicker; if (typeof k === 'function') s.bind(k, (v) => { kicker.textContent = v; }); else kicker.textContent = k; }
  body.classList.add('scr-body');
  if (o.bodyClass) body.classList.add(o.bodyClass);
  return h('section.scr', { 'data-tone': o.tone ?? 'amber', role: 'dialog', 'aria-modal': 'true' },
    h('header.scr-head', null, back, h('div.scr-head__text', null, kicker, title), o.actions ? h('div.scr-head__actions', null, o.actions) : null),
    o.tabs ? h('div.scr-tabs', null, o.tabs) : null,
    body,
    o.footer ? h('footer.scr-foot', null, o.footer) : null);
}

/** A dialog card on the modal layer (radio calls, reports, echo reader, chapter cards, offline summary). */
export function card(o: { cls?: string; tone?: 'amber' | 'cyan' | 'violet'; label?: string }, ...children: Child[]): HTMLElement {
  return h('section.scr-card', { class: o.cls ?? '', 'data-tone': o.tone ?? 'amber', role: 'dialog', 'aria-modal': 'true', 'aria-label': o.label ?? '' }, ...children);
}

/** Section heading inside a screen body. */
export function section(title: string, ...children: Child[]): HTMLElement {
  return h('section.scr-sec', null, h('h2.scr-sec__title', null, title), ...children);
}

/** A row with an icon, a main text, a secondary line and optional trailing content. */
export function row(o: { icon?: string; title: Child; sub?: Child; trail?: Child; cls?: string }): HTMLElement {
  return h('div.scr-row', { class: o.cls ?? '' }, o.icon ? Icon(o.icon, 22) : null,
    h('div.scr-row__text', null, h('div.scr-row__title', null, o.title), o.sub !== undefined && o.sub !== null ? h('div.scr-row__sub', null, o.sub) : null),
    o.trail !== undefined && o.trail !== null ? h('div.scr-row__trail', null, o.trail) : null);
}

/** Segmented single choice (radio group of buttons ≥ 48 px). */
export function segmented<T extends string | number>(s: Scope, o: { options: readonly { id: T; label: string; sub?: string; icon?: string }[]; value: () => T; onSelect: (id: T) => void; anchor?: string; cls?: string }): HTMLElement {
  const el = h('div.scr-seg', { role: 'radiogroup', class: o.cls ?? '' });
  const buttons = o.options.map((opt) => {
    const b = h('button.scr-seg__opt', { type: 'button', role: 'radio', 'data-anchor': o.anchor ? o.anchor + '.' + String(opt.id) : undefined },
      opt.icon ? Icon(opt.icon, 20) : null,
      h('span.scr-seg__label', null, opt.label),
      opt.sub ? h('span.scr-seg__sub', null, opt.sub) : null);
    onTap(b, () => o.onSelect(opt.id), { sfx: 'ui.tab' });
    el.appendChild(b);
    return { b, id: opt.id };
  });
  s.bind(o.value, (v) => {
    for (const x of buttons) { const on = x.id === v; x.b.classList.toggle('is-active', on); x.b.setAttribute('aria-checked', String(on)); }
  });
  return el;
}

/** Reward chips (effects of an event outcome or a haul). */
export function fxChips(list: readonly FxChip[]): HTMLElement {
  return h('div.scr-fx', null, list.map((c, i) => {
    const el = h('span.scr-fx__chip', { 'data-tone': c.tone }, Icon(c.icon, 18), h('span', null, c.text));
    el.style.animationDelay = `${Math.min(i, 10) * 70}ms`;
    return el;
  }));
}

/** A two-step confirmation inside the screen (no system dialogs): the first tap arms, the second within 4 s confirms. */
export function confirmButton(s: Scope, o: { label: string; confirm: string; kind?: 'primary' | 'ghost' | 'danger'; icon?: string; disabled?: () => boolean; anchor?: string; onConfirm: () => void }): HTMLButtonElement {
  let armed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const b = Button(s, {
    label: () => (armed ? o.confirm : o.label), kind: o.kind ?? 'ghost', ...(o.icon ? { icon: o.icon } : {}), ...(o.disabled ? { disabled: o.disabled } : {}), ...(o.anchor ? { anchor: o.anchor } : {}),
    onTap: () => {
      if (!armed) {
        armed = true;
        b.classList.add('is-armed');
        s.refresh();
        timer = setTimeout(() => { armed = false; b.classList.remove('is-armed'); s.refresh(); }, 4000);
        return;
      }
      if (timer) clearTimeout(timer);
      armed = false;
      b.classList.remove('is-armed');
      o.onConfirm();
    },
  });
  s.add(() => { if (timer) clearTimeout(timer); });
  return b;
}

/** Text with paragraphs (`\n` in strings). */
export function paragraphs(text: string, cls = 'scr-p'): HTMLElement[] {
  return text.split('\n').filter((p) => p.trim() !== '').map((p) => h('p', { class: cls }, p));
}

/** Small status pill with an icon (state is never conveyed by colour alone). */
export function pill(icon: string, text: string, tone: 'amber' | 'cyan' | 'violet' | 'ok' | 'warn' | 'mute' = 'mute'): HTMLElement {
  return h('span.scr-pill', { 'data-tone': tone }, Icon(icon, 16), h('span', null, text));
}

/** t() with the story tokens {KI}, {Titel}, {Stadt} of the running city. */
export function tt(ui: UiPort, key: string, params?: Record<string, string | number>): string {
  return t(key, { ...ui.deps.game.view.q.narrative.tokens(), ...params });
}

/** A replaceable child scope: each call disposes the previous one, so content rebuilt inside a binding never leaks bindings. */
export function slot(s: Scope): () => Scope {
  let c: Scope | null = null;
  return () => { c?.dispose(); c = s.child(); return c; };
}

/** Keeps the active tab of a sideways-scrolling tab row in view (a screen opened on a later tab, e.g. `wachbuch { tab: 'erfolge' }` at 360 px). */
export function keepTabInView(s: Scope, host: HTMLElement, active: () => string): void {
  let live = true;
  s.add(() => { live = false; });
  s.bind(active, () => {
    requestAnimationFrame(() => {
      if (!live) return;
      const b = host.querySelector<HTMLElement>('.k-tab.is-active');
      // the row itself or its frame wrapper scrolls, whichever overflows
      let sc = b?.parentElement ?? null;
      for (let up = 0; sc && up < 3 && sc.scrollWidth <= sc.clientWidth + 1; up++) sc = sc.parentElement;
      if (!b || !sc || sc.scrollWidth <= sc.clientWidth + 1) return;
      const br = b.getBoundingClientRect();
      const cr = sc.getBoundingClientRect();
      if (br.left < cr.left) sc.scrollLeft -= cr.left - br.left + 16;
      else if (br.right > cr.right) sc.scrollLeft += br.right - cr.right + 16;
    });
  });
}
