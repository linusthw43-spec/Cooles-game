// Kit components on a fake DOM: h, Scope, keyedList, onTap and the interactive components.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Button, Chip, CostRow, Icon, Meter, Scope, Sheet, Stepper, Swatches, Tabs, TextField, Toggle, h, keyedList, onTap, registerIcons } from '../../src/ui/kit';
import { setAffordCheck } from '../../src/ui/kit/components';
import { setStrings } from '../../src/core';
import { FakeEvent, installFakeDom, text } from './fakedom';
import type { FakeElement } from './fakedom';

let restore: () => void;
beforeAll(() => {
  restore = installFakeDom().restore;
  setStrings({ 'res.schrott.name': 'Schrott', 'res.wasser.name': 'Wasser', 'btn.close': 'Schließen' });
});
afterAll(() => restore());

const fake = (el: unknown): FakeElement => el as FakeElement;

describe('h', () => {
  it('builds classes, attributes, properties, listeners and children', () => {
    const onclick = vi.fn();
    const el = fake(h('button.k-btn.k-btn--primary', { type: 'button', 'data-anchor': 'placement.confirm', 'aria-label': 'Bauen', class: 'extra', onclick, hidden: false }, 'Bau', 'en', 3, null, false, [h('span', null, '!')]));
    expect(el.tagName).toBe('BUTTON');
    expect(el.className).toBe('k-btn k-btn--primary extra');
    expect(el.getAttribute('data-anchor')).toBe('placement.confirm');
    expect(el.dataset.anchor).toBe('placement.confirm');
    expect(el.getAttribute('aria-label')).toBe('Bauen');
    expect(el.type).toBe('button');
    expect(text(el)).toBe('Bauen3!');
    el.click();
    expect(onclick).toHaveBeenCalledTimes(1);
  });
});

describe('Scope', () => {
  it('applies bindings once per changed value and stops after dispose', () => {
    const s = new Scope();
    let v = 1;
    const seen: number[] = [];
    s.bind(() => v, (x) => seen.push(x));
    s.refresh(); s.refresh();
    v = 2; s.refresh();
    expect(seen).toEqual([1, 2]);
    s.dispose();
    v = 3; Scope.refreshActive();
    expect(seen).toEqual([1, 2]);
  });

  it('refreshes children through refreshActive and disposes them with the parent', () => {
    const s = new Scope();
    const c = s.child();
    let v = 'a';
    const seen: string[] = [];
    const cleanup = vi.fn();
    c.bind(() => v, (x) => seen.push(x));
    c.add(cleanup);
    v = 'b'; Scope.refreshActive();
    expect(seen).toEqual(['a', 'b']);
    s.dispose();
    expect(cleanup).toHaveBeenCalledTimes(1);
    v = 'c'; Scope.refreshActive();
    expect(seen).toEqual(['a', 'b']);
  });

  it('add() on a dead scope runs the disposer at once; listen() unhooks on dispose', () => {
    const s = new Scope();
    const el = fake(h('div'));
    const fn = vi.fn();
    s.listen(el as unknown as EventTarget, 'click', fn);
    el.click();
    s.dispose();
    el.click();
    expect(fn).toHaveBeenCalledTimes(1);
    const late = vi.fn();
    s.add(late);
    expect(late).toHaveBeenCalledTimes(1);
  });
});

describe('keyedList', () => {
  it('keeps rows per key, reorders them and disposes removed rows', () => {
    const s = new Scope();
    const parent = h('ul');
    let items = ['a', 'b', 'c'];
    const made: string[] = [];
    const disposed: string[] = [];
    keyedList(parent, s, () => items, (x) => x, (x, rs) => { made.push(x); rs.add(() => disposed.push(x)); return h('li', null, x); });
    expect(text(parent)).toBe('abc');
    const b = fake(parent).children[1];
    items = ['c', 'b']; s.refresh();
    expect(text(parent)).toBe('cb');
    expect(fake(parent).children[1]).toBe(b);
    expect(made).toEqual(['a', 'b', 'c']);
    expect(disposed).toEqual(['a']);
    items = ['c', 'b', 'd']; s.refresh();
    expect(text(parent)).toBe('cbd');
    s.dispose();
    expect(fake(parent).childElementCount).toBe(0);
  });
});

describe('onTap', () => {
  it('ignores disabled and aria-disabled targets and sets touch-action', () => {
    const el = fake(h('button'));
    const fn = vi.fn();
    onTap(el as unknown as HTMLElement, fn);
    expect(el.style.touchAction).toBe('manipulation');
    el.click();
    el.disabled = true; el.click();
    el.disabled = false; el.setAttribute('aria-disabled', 'true'); el.click();
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('components', () => {
  it('Button binds a dynamic label and the disabled state', () => {
    const s = new Scope();
    let label = 'Bauen';
    let off = false;
    const tap = vi.fn();
    const b = fake(Button(s, { label: () => label, icon: 'build', kind: 'primary', anchor: 'placement.confirm', disabled: () => off, onTap: tap }));
    expect(b.className).toContain('k-btn--primary');
    expect(b.dataset.anchor).toBe('placement.confirm');
    expect(text(b)).toBe('Bauen');
    b.click();
    label = 'Bestätigen'; off = true; s.refresh();
    expect(text(b)).toBe('Bestätigen');
    expect(b.disabled).toBe(true);
    b.click();
    expect(tap).toHaveBeenCalledTimes(1);
    s.dispose();
  });

  it('Icon renders a registered SVG and falls back to a dot', () => {
    registerIcons({ 'test.icon': '<path d="M1 1"/>' });
    const el = fake(Icon('test.icon', 30));
    expect(el.style.width).toBe('30px');
    expect(el.firstElementChild?.innerHTML).toBe('<path d="M1 1"/>');
    expect(fake(Icon('does.not.exist')).firstElementChild?.innerHTML).toContain('circle');
  });

  it('Chip shows text and tone and is a button only when tappable', () => {
    const s = new Scope();
    let n = 5;
    const chip = fake(Chip(s, { icon: 'res.schrott', text: () => String(n), tone: () => (n > 3 ? 'good' : 'warn') }));
    expect(chip.tagName).toBe('SPAN');
    expect(text(chip)).toBe('5');
    n = 2; s.refresh();
    expect(text(chip)).toBe('2');
    expect(chip.dataset.tone).toBe('warn');
    const tap = vi.fn();
    const btn = fake(Chip(s, { text: () => 'x', onTap: tap }));
    expect(btn.tagName).toBe('BUTTON');
    btn.click();
    expect(tap).toHaveBeenCalledTimes(1);
    s.dispose();
  });

  it('CostRow lists the bundle and marks what is missing', () => {
    const s = new Scope();
    setAffordCheck((id, amount) => (id === 'schrott' ? amount <= 10 : false));
    const row = fake(CostRow(s, () => ({ schrott: 8, wasser: 3 })));
    expect(row.children.length).toBe(2);
    expect(row.children[0]!.classList.contains('is-missing')).toBe(false);
    expect(row.children[1]!.classList.contains('is-missing')).toBe(true);
    const plain = fake(CostRow(s, () => ({ wasser: 3 }), { showMissing: false }));
    expect(plain.children[0]!.classList.contains('is-missing')).toBe(false);
    setAffordCheck(() => true);
    s.dispose();
  });

  it('Meter animates with transform only', () => {
    const s = new Scope();
    let v = 5;
    const m = fake(Meter(s, { value: () => v, max: () => 10 }));
    expect(m.firstElementChild!.style.transform).toBe('scaleX(0.500)');
    v = 20; s.refresh();
    expect(m.firstElementChild!.style.transform).toBe('scaleX(1.000)');
    expect(m.getAttribute('aria-valuenow')).toBe('100');
    s.dispose();
  });

  it('Tabs mark the active tab and report selection', () => {
    const s = new Scope();
    let active = 'licht';
    const tabs = fake(Tabs(s, { tabs: [{ id: 'licht', label: 'Licht' }, { id: 'wohnen', label: 'Wohnen' }], active: () => active, onSelect: (id) => { active = id; } }));
    expect(tabs.children[0]!.getAttribute('aria-selected')).toBe('true');
    tabs.children[1]!.click();
    s.refresh();
    expect(tabs.children[1]!.classList.contains('is-active')).toBe(true);
    expect(tabs.children[0]!.classList.contains('is-active')).toBe(false);
    s.dispose();
  });

  it('Swatches select colours and lock locked ones', () => {
    const s = new Scope();
    let active: number | null = null;
    const sw = fake(Swatches(s, { colors: () => [{ id: 0, color: 0xffb347 }, { id: 1, color: 0x6fe3ff, locked: true }], active: () => active, onSelect: (id) => { active = id; } }));
    const [a, b] = sw.children as [FakeElement, FakeElement];
    expect(a.style.getPropertyValue('--swatch')).toBe('#ffb347');
    expect(b.disabled).toBe(true);
    b.click();
    expect(active).toBe(null);
    a.click();
    s.refresh();
    expect(active).toBe(0);
    expect(sw.children[0]!.getAttribute('aria-checked')).toBe('true');
    s.dispose();
  });

  it('TextField reports input and does not overwrite while focused', () => {
    const s = new Scope();
    let value = 'Glimmhafen';
    const f = fake(TextField(s, { value: () => value, maxLength: 24, placeholder: 'Name', onChange: (v) => { value = v; } }));
    expect(f.value).toBe('Glimmhafen');
    f.focus();
    f.value = 'Neu';
    f.dispatchEvent(new FakeEvent('input'));
    expect(value).toBe('Neu');
    value = 'Extern'; s.refresh();
    expect(f.value).toBe('Neu');
    f.blur(); s.refresh();
    expect(f.value).toBe('Extern');
    s.dispose();
  });

  it('Stepper clamps and Toggle flips', () => {
    const s = new Scope();
    let v = 1;
    const st = fake(Stepper(s, { value: () => v, min: 0, max: () => 2, onChange: (x) => { v = x; } }));
    const buttons = st.querySelectorAll('button');
    buttons[buttons.length - 1]!.click(); s.refresh();
    buttons[buttons.length - 1]!.click(); s.refresh();
    expect(v).toBe(2);
    let on = false;
    const tg = fake(Toggle(s, { value: () => on, onChange: (x) => { on = x; }, label: 'Haptik' }));
    tg.click(); s.refresh();
    expect(on).toBe(true);
    expect(tg.getAttribute('aria-checked')).toBe('true');
    s.dispose();
  });

  it('Sheet has a close button and closes on a long header swipe', () => {
    const close = vi.fn();
    const sheet = fake(Sheet({ title: 'Bauen', detent: 'half', onClose: close }, h('div')));
    expect(sheet.getAttribute('role')).toBe('dialog');
    expect(sheet.dataset.detent).toBe('half');
    const head = sheet.querySelector('.k-sheet__head')!;
    head.querySelector('button')!.click();
    expect(close).toHaveBeenCalledTimes(1);
    head.dispatchEvent(new FakeEvent('pointerdown', { clientY: 100 }));
    head.dispatchEvent(new FakeEvent('pointermove', { clientY: 140 }));
    expect(sheet.style.transform).toBe('translateY(40px)');
    head.dispatchEvent(new FakeEvent('pointerup', { clientY: 140 }));
    expect(close).toHaveBeenCalledTimes(1);
    head.dispatchEvent(new FakeEvent('pointerdown', { clientY: 100 }));
    head.dispatchEvent(new FakeEvent('pointermove', { clientY: 200 }));
    head.dispatchEvent(new FakeEvent('pointerup', { clientY: 200 }));
    expect(close).toHaveBeenCalledTimes(2);
    expect(sheet.style.transform).toBe('');
  });
});
