// Settings (graphics, sound, controls, accessibility, the game: name, tutorial, save as text, reset) and photo mode.
import type { Settings } from '../../core/ports';
import { fmtNum, t } from '../../core/strings';
import { Button, Icon, Scope, Slider, TextField, Toggle, h, onTap } from '../kit';
import type { UiPort } from '../kit';
import { FPS_OPTIONS, PLACEMENT_MODES, QUALITY_OPTIONS, TEXT_SCALES, cleanSaveText, importErrorKey, photoName, volumeText } from './model';
import { confirmButton, frame, run, section, segmented } from './shared';

export function registerSettings(ui: UiPort): void {
  const { game, render, platform } = ui.deps;
  const set = (patch: Partial<Settings>): void => game.setSettings(patch);

  ui.register({
    id: 'settings', layer: 'full',
    create() {
      const s = new Scope();
      const st = (): Settings => game.settings;
      const field = (label: string, control: HTMLElement, hint?: HTMLElement | string): HTMLElement =>
        h('div.scr-field', null, h('div.scr-field__label', null, label), control, hint ? (typeof hint === 'string' ? h('p.scr-hint', null, hint) : hint) : '');
      const toggle = (label: string, get: () => boolean, put: (v: boolean) => void, anchor: string): HTMLElement => {
        const el = Toggle(s, { label, value: get, onChange: put });
        el.dataset.anchor = anchor;
        return el;
      };

      // ---- graphics
      const preset = h('p.scr-hint');
      s.bind(() => { const r = render.stats(); return `${st().quality}|${r.preset}|${r.fpsCap}|${st().fps}`; }, () => {
        const r = render.stats();
        const parts = [t('scr.settings.quality.now', { preset: t('scr.settings.quality.' + r.preset) })];
        if (r.fpsCap === 30 && st().fps === 60) parts.push(t('scr.settings.fps.capped'));
        preset.textContent = parts.join(' ');
      });
      const graphics = section(t('scr.settings.graphics'),
        field(t('scr.settings.quality'), segmented(s, { options: QUALITY_OPTIONS.map((id) => ({ id, label: t('scr.settings.quality.' + id) })), value: () => st().quality, onSelect: (quality) => set({ quality }), anchor: 'settings.quality', cls: 'scr-seg--four' }), preset),
        field(t('scr.settings.fps'), segmented(s, { options: FPS_OPTIONS.map((id) => ({ id, label: t('scr.settings.fps.' + id) })), value: () => st().fps, onSelect: (fps) => set({ fps }), anchor: 'settings.fps', cls: 'scr-seg--two' }), t('scr.settings.fps.hint')),
        toggle(t('scr.settings.perf'), () => st().perfOverlay, (perfOverlay) => set({ perfOverlay }), 'settings.perf'));

      // ---- sound
      const vol = (key: 'music' | 'sfx'): HTMLElement => {
        const value = h('b.scr-vol__val');
        s.bind(() => volumeText(st()[key]), (x) => { value.textContent = x; });
        const slider = Slider(s, { value: () => Math.round(st()[key] * 100), min: 0, max: 100, step: 5, onChange: (n) => set(key === 'music' ? { music: n / 100 } : { sfx: n / 100 }) });
        slider.setAttribute('aria-label', t('scr.settings.' + key));
        slider.dataset.anchor = 'settings.' + key;
        return h('div.scr-vol', null, Icon(key === 'music' ? 's-sound' : 's-bolt', 20), h('span.scr-vol__label', null, t('scr.settings.' + key)), slider, value);
      };
      const sound = section(t('scr.settings.sound'), vol('music'), vol('sfx'),
        toggle(t('scr.settings.haptics'), () => st().haptics, (haptics) => set({ haptics }), 'settings.haptics'));

      // ---- controls
      const placeHint = h('p.scr-hint');
      s.bind(() => st().placementMode, (m) => { placeHint.textContent = t('scr.settings.placement.' + m + '.desc'); });
      const controls = section(t('scr.settings.controls'),
        field(t('scr.settings.placement'), segmented(s, { options: PLACEMENT_MODES.map((id) => ({ id, label: t('scr.settings.placement.' + id) })), value: () => st().placementMode, onSelect: (placementMode) => set({ placementMode }), anchor: 'settings.placement', cls: 'scr-seg--two' }), placeHint),
        toggle(t('scr.settings.rotationLock'), () => st().rotationLock, (rotationLock) => set({ rotationLock }), 'settings.rotationLock'),
        toggle(t('scr.settings.leftHanded'), () => st().leftHanded, (leftHanded) => set({ leftHanded }), 'settings.leftHanded'));

      // ---- accessibility
      const access = section(t('scr.settings.access'),
        field(t('scr.settings.textScale'), segmented(s, { options: TEXT_SCALES.map((id) => ({ id, label: t('unit.percent', { n: Math.round(id * 100) }) })), value: () => st().textScale, onSelect: (textScale) => set({ textScale }), anchor: 'settings.textScale', cls: 'scr-seg--four' })),
        toggle(t('scr.settings.reducedMotion'), () => st().reducedMotion, (reducedMotion) => set({ reducedMotion }), 'settings.reducedMotion'),
        toggle(t('scr.settings.highContrast'), () => st().highContrast, (highContrast) => set({ highContrast }), 'settings.highContrast'));

      // ---- the game
      const inGame = game.mode === 'game';
      let name = game.view.state.settings.name;
      const nameField = TextField(s, { value: () => name, maxLength: 24, placeholder: t('scr.settings.name.placeholder'), onChange: (x) => { name = x; s.refresh(); } });
      nameField.setAttribute('aria-label', t('scr.settings.name'));
      const nameSave = Button(s, { label: t('scr.settings.name.save'), kind: 'ghost', anchor: 'settings.name', disabled: () => name.trim() === '' || name.trim() === game.view.state.settings.name, onTap: () => { if (run(ui, { type: 'game/name', name: name.trim() }).ok) ui.toast(t('scr.settings.name.done', { name: name.trim() }), { kind: 'good' }); } });
      const tutorial = Button(s, { label: t('scr.settings.tutorial'), icon: 's-route', kind: 'ghost', anchor: 'settings.tutorial', onTap: () => { if (run(ui, { type: 'tutorial/restart' }).ok) { ui.toast(t('scr.settings.tutorial.done'), { kind: 'good' }); ui.close('settings'); } } });

      // save as text: export, import, reset
      const out = h('textarea.scr-save', { readOnly: true, rows: 3, 'aria-label': t('scr.settings.export'), 'data-anchor': 'settings.exportText', spellcheck: false });
      out.hidden = true;
      const exportBtn = Button(s, {
        label: t('scr.settings.export'), icon: 's-download', kind: 'ghost', anchor: 'settings.export',
        onTap: () => {
          const text = game.exportSave();
          if (!text) { ui.toast(t('scr.settings.export.none'), { kind: 'warn' }); return; }
          out.value = text;
          out.hidden = false;
          out.select();
          const clip = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
          if (platform.share) void platform.share.text(text).catch(() => undefined);
          else if (clip) void clip.writeText(text).then(() => ui.toast(t('scr.settings.export.copied'), { kind: 'good', icon: 's-copy' })).catch(() => ui.toast(t('scr.settings.export.select')));
          else ui.toast(t('scr.settings.export.select'));
        },
      });
      const input = h('textarea.scr-save', { rows: 3, placeholder: t('scr.settings.import.placeholder'), 'aria-label': t('scr.settings.import'), 'data-anchor': 'settings.importText', spellcheck: false, autocomplete: 'off' });
      let pasted = '';
      s.listen(input, 'input', () => { pasted = input.value; s.refresh(); });
      const importMsg = h('p.scr-reason');
      importMsg.hidden = true;
      const importBtn = confirmButton(s, {
        label: t('scr.settings.import'), confirm: t('scr.settings.import.confirm'), icon: 's-upload', kind: 'ghost', anchor: 'settings.import',
        disabled: () => cleanSaveText(pasted) === '',
        onConfirm: () => {
          // CONTRACT-GAP: GamePort.importSave does not enumerate its error codes; known ones get their own text, others a generic one.
          const r = game.importSave(cleanSaveText(pasted));
          if (r.ok) { ui.toast(t('scr.settings.import.done'), { kind: 'good', icon: 's-upload' }); ui.close('settings'); return; }
          importMsg.textContent = t(importErrorKey(r.error));
          importMsg.hidden = false;
          ui.deps.audio.play('ui.deny');
        },
      });
      const reset = confirmButton(s, { label: t('scr.settings.reset'), confirm: t('scr.settings.reset.confirm'), icon: 'alert', kind: 'danger', anchor: 'settings.reset', onConfirm: () => { game.resetAll(); ui.close('settings'); } });
      const credits = Button(s, { label: t('scr.title.credits'), icon: 's-star', kind: 'ghost', anchor: 'settings.credits', onTap: () => ui.open('credits') });

      const gameSec = section(t('scr.settings.game'),
        inGame ? field(t('scr.settings.name'), h('div.scr-namer', null, nameField, nameSave)) : '',
        inGame ? field(t('scr.settings.tutorial.label'), tutorial, t('scr.settings.tutorial.hint')) : '',
        field(t('scr.settings.save'), h('div.scr-row-actions', null, exportBtn), t('scr.settings.export.hint')),
        out,
        field(t('scr.settings.import.label'), input, importMsg),
        h('div.scr-row-actions', null, importBtn),
        field(t('scr.settings.reset.label'), reset, t('scr.settings.reset.hint')),
        credits);

      const body = h('div.scr-settings', null, graphics, sound, controls, access, gameSec,
        h('p.scr-fine', null, t('scr.settings.version', { v: typeof __AFTERLIGHT_BUILD__ === 'string' ? __AFTERLIGHT_BUILD__ : '' })));
      return { el: frame(ui, s, { id: 'settings', title: t('scr.settings.title'), tone: 'cyan' }, body), scope: s };
    },
  });

  // ---------------------------------------------------------------------------------------------- photo mode
  ui.register({
    id: 'photo', layer: 'full',
    create() {
      const s = new Scope();
      ui.setHudVisible(false);
      render.select(null);
      s.add(() => ui.setHudVisible(true));
      let url: string | null = null;
      s.add(() => { if (url) URL.revokeObjectURL(url); });
      let busy = false;
      let alive = true;
      s.add(() => { alive = false; });
      let ps: Scope | null = null;                 // scope of the preview's buttons, disposed when the preview goes
      const hidePreview = (): void => { preview.hidden = true; chrome.hidden = false; ps?.dispose(); ps = null; };
      const close = h('button.k-btn.k-btn--ghost.scr-photo__close', { type: 'button', 'aria-label': t('btn.close'), 'data-anchor': 'photo.close' }, Icon('close', 22));
      onTap(close, () => ui.close('photo'), { sfx: 'ui.close' });
      const hint = h('p.scr-photo__hint', null, t('scr.photo.hint'));
      const preview = h('div.scr-photo__preview');
      preview.hidden = true;
      const shutter = h('button.scr-photo__shutter', { type: 'button', 'aria-label': t('scr.photo.take'), 'data-anchor': 'photo.shutter' }, h('span.scr-photo__ring'));
      const chrome = h('div.scr-photo__chrome', null, close, hint, shutter);
      const flash = h('div.scr-photo__flash', { 'aria-hidden': 'true' });

      onTap(shutter, () => {
        if (busy) return;
        busy = true;
        chrome.classList.add('is-capturing');
        // one frame without the chrome, then capture
        requestAnimationFrame(() => {
          if (!alive) { busy = false; return; }
          // CONTRACT-GAP: RenderPort.capturePhoto takes no framing or time of day; photo mode shoots the current view with the HUD hidden.
          render.capturePhoto().then((bytes) => {
            if (!alive) return;                      // the screen was closed while the frame was read back
            flash.classList.remove('is-on');
            void flash.offsetWidth;
            flash.classList.add('is-on');
            if (game.mode === 'game') game.dispatch({ type: 'ui/note', id: 'photo_taken' });
            showPreview(bytes);
          }).catch(() => ui.toast(t('scr.photo.failed'), { kind: 'warn' })).finally(() => { busy = false; chrome.classList.remove('is-capturing'); });
        });
      }, { sfx: 'ui.confirm' });

      function showPreview(bytes: Uint8Array): void {
        if (url) URL.revokeObjectURL(url);
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        url = URL.createObjectURL(new Blob([copy.buffer], { type: 'image/png' }));
        const name = photoName(game.view.state.settings.name || t('scr.stadt.unnamed'), game.view.clock.day + 1);
        const img = h('img.scr-photo__img', { src: url, alt: t('scr.photo.preview') });
        ps?.dispose();
        const bs = s.child();
        ps = bs;
        const actions = h('div.scr-photo__actions');
        if (platform.share) {
          const share = platform.share;
          actions.append(Button(bs, { label: t('scr.photo.share'), icon: 's-share', kind: 'primary', anchor: 'photo.share', onTap: () => { share.file(bytes, 'image/png', name).catch(() => ui.toast(t('scr.photo.failed'), { kind: 'warn' })); } }));
        } else {
          const a = h('a.k-btn.k-btn--primary.scr-photo__save', { href: url, download: name, 'data-anchor': 'photo.save' }, Icon('s-download', 20), h('span', null, t('scr.photo.save')));
          actions.append(a);
        }
        actions.append(Button(bs, { label: t('scr.photo.again'), icon: 's-camera', kind: 'ghost', anchor: 'photo.again', onTap: hidePreview }));
        preview.replaceChildren(h('div.scr-photo__frame', null, img, h('span.scr-photo__name', null, name, ' · ', t('scr.photo.size', { kb: fmtNum(Math.max(1, Math.round(bytes.byteLength / 1024))) }))), actions);
        preview.hidden = false;
        chrome.hidden = true;
      }

      const el = h('section.scr-photo', { role: 'dialog', 'aria-label': t('scr.photo.title') }, flash, chrome, preview);
      return { el, scope: s, onBack: () => { if (!preview.hidden) { hidePreview(); return true; } return false; } };
    },
  });
}
