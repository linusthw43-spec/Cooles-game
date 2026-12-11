// Wachbuch (the service book of the Lichtwacht, GAME_DESIGN 16.2) with its eight tabs and the Nachleuchten gauge, and the Echo reader.
import { DISTRICTS, SPECIALIST_IDS } from '../../core/ids';
import type { CodexCategory } from '../../core/types';
import type { EchoRef } from '../../core/state';
import { fmtNum, has, t } from '../../core/strings';
import { Button, Icon, Meter, Portrait, Scope, Tabs, TextField, h, onTap } from '../kit';
import type { UiPort } from '../kit';
import { achievementGroups, codexEntries, echoCounts, faehrteSteps, groupEchos, indexParam, visibleWachbuchTabs, wachbuchTab } from './model';
import type { EchoGroupKey, WachbuchTab } from './model';
import { card, frame, keepTabInView, paragraphs, pill, run, section, slot, tt } from './shared';

const TAB_ICON: Record<WachbuchTab, string> = {
  echos: 's-echo', stimmen: 's-person', orte: 'map', fundstuecke: 's-box', sternbilder: 's-stars', andenken: 's-heart', chronik: 's-quill', erfolge: 's-crown',
};

export function registerWachbuch(ui: UiPort): void {
  const { game } = ui.deps;
  const q = () => game.view.q;
  const v = () => game.view;

  const threadOf = (id: string): string | null => v().content.echos.find((e) => e.id === id)?.thread ?? null;
  const threadName = (key: EchoGroupKey): string => (key === 'alltag' ? (has('thread.alltag') ? t('thread.alltag') : t('scr.wachbuch.alltag')) : tt(ui, 'thread.' + key));   // thread E is named after the KI
  const codexName = (cat: CodexCategory, id: string): string => {
    if (cat === 'sternbilder') { const own = v().state.story.constellations[id]; if (own) return own; }
    if (cat === 'orte') return t('district.' + id + '.name');
    return t('codex.' + cat + '.' + id + '.name');
  };
  const codexDesc = (cat: CodexCategory, id: string): string => {
    if (cat === 'orte') return t('district.' + id + '.desc');
    const key = 'codex.' + cat + '.' + id + '.desc';
    return has(key) ? t(key) : '';
  };

  // ---------------------------------------------------------------------------------------------- tabs
  function echosTab(s: Scope): HTMLElement {
    const root = h('div.scr-wb');
    const gauge = h('div.scr-nl');
    const freshGauge = slot(s);
    s.bind(() => { const n = q().narrative.nachleuchten(); return n ? `${Math.round(n.pct)}|${Math.round(n.zehrLoss)}` : ''; }, (k) => {
      const gs = freshGauge();
      gauge.replaceChildren();
      gauge.hidden = k === '';
      const n = q().narrative.nachleuchten();
      if (!n) return;
      gauge.append(
        h('div.scr-nl__head', null, Icon('s-echo', 20), h('span.scr-nl__title', null, t('scr.wachbuch.nl.title')), h('b.scr-nl__pct', null, t('unit.percent', { n: Math.round(n.pct) }))),
        Meter(gs, { value: () => (q().narrative.nachleuchten()?.pct ?? 0) / 100, tone: () => 'violet' }),
        h('p.scr-hint', null, t('scr.wachbuch.nl.desc')),
        n.zehrLoss >= 0.5 ? h('p.scr-note', { 'data-tone': 'warn' }, Icon('alert', 16), h('span', null, t('scr.wachbuch.nl.zehr', { n: fmtNum(n.zehrLoss, 1) }))) : '');
    });
    const list = h('div.scr-wb__threads');
    s.bind(() => v().state.story.echos.map((e) => (e.read ? '1' : '0')).join(''), () => {
      const echos: readonly EchoRef[] = v().state.story.echos;
      const counts = echoCounts(v().content.echos.map((e) => e.thread));
      list.replaceChildren();
      const groups = groupEchos(echos, threadOf);
      if (groups.length === 0) { list.append(h('p.scr-empty', null, t('scr.wachbuch.empty.echos'))); return; }
      for (const g of groups) {
        const total = g.key === 'alltag' ? null : counts[g.key] ?? g.items.length;
        const chain = h('div.scr-chain', { 'aria-hidden': 'true' });
        const beads = total === null ? g.items.length : total;
        for (let i = 0; i < Math.min(beads, 24); i++) chain.append(h('span.scr-chain__bead', { class: i < g.items.length ? 'is-lit' : '' }));
        const items = g.items.map(({ index, ref }) => {
          const e = q().narrative.echo(index);
          const b = h('button.scr-echo', { type: 'button', 'data-anchor': 'wachbuch.echo.' + index, 'data-read': ref.read ? '1' : '0' },
            Icon(e.carrier === 'splitter' ? 's-shard' : e.carrier === 'schrift' ? 's-scroll' : 's-echo', 20),
            h('span.scr-echo__text', null, h('span.scr-echo__title', null, e.title), e.place ? h('span.scr-echo__place', null, e.place) : ''),
            ref.read ? '' : h('span.scr-echo__new', null, t('scr.wachbuch.new')));
          onTap(b, () => ui.open('echo', { index }), { sfx: 'echo.open' });
          return b;
        });
        list.append(h('section.scr-thread', { 'data-thread': g.key },
          h('header.scr-thread__head', null, h('h2.scr-sec__title', null, threadName(g.key)),
            h('span.scr-thread__count', null, total === null ? fmtNum(g.items.length) : t('scr.wachbuch.of', { n: g.items.length, total }))),
          chain, h('div.scr-thread__items', null, items)));
      }
    });
    root.append(gauge, list);
    return root;
  }

  function stimmenTab(s: Scope): HTMLElement {
    const root = h('div.scr-wb.scr-voices');
    const showStance = (): boolean => v().state.story.assembly !== 'closed' || v().state.story.ending !== null;
    for (const id of SPECIALIST_IDS) {
      const box = h('article.scr-voice', { 'data-speaker': id });
      s.bind(() => { const sp = q().narrative.specialist(id); return `${sp.joined ? 1 : 0}|${sp.state.faehrte}|${showStance() ? 1 : 0}`; }, () => {
        const sp = q().narrative.specialist(id);
        box.replaceChildren();
        box.classList.toggle('is-unknown', !sp.joined);
        if (!sp.joined) {
          box.append(h('span.scr-voice__ghost', { 'aria-hidden': 'true' }, Icon('s-person', 34)), h('div.scr-voice__text', null, h('h3.scr-voice__name', null, t('scr.wachbuch.voice.unknown')), h('p.scr-hint', null, t('scr.wachbuch.voice.unknownHint'))));
          return;
        }
        const steps = faehrteSteps(sp.state.faehrte).map((done, i) => h('li.scr-faehrte__step', { 'data-done': done ? '1' : '0' },
          Icon(done ? 'check' : 'lock', 16), h('span', null, done ? t('spec.' + id + '.faehrte.' + (i + 1)) : t('scr.wachbuch.voice.open'))));
        const stance = showStance() ? (sp.state.faehrte >= 3 ? sp.def.stance.afterFaehrte : sp.def.stance.default) : null;
        box.append(Portrait(id, 64), h('div.scr-voice__text', null,
          h('h3.scr-voice__name', null, t('spec.' + id + '.name')),
          h('div.scr-voice__role', null, t('spec.' + id + '.role')),
          h('blockquote.scr-voice__quote', null, t('spec.' + id + '.quote')),
          h('div.scr-faehrte', null, h('div.scr-faehrte__title', null, Icon('s-route', 16), h('span', null, t('scr.wachbuch.faehrte', { n: sp.state.faehrte }))), h('ol.scr-faehrte__steps', null, steps)),
          stance ? pill('s-fire', t('scr.wachbuch.stance', { seat: t('ending.' + stance + '.name') }), 'amber') : ''));
      });
      root.append(box);
    }
    return root;
  }

  function orteTab(s: Scope): HTMLElement {
    const root = h('div.scr-wb.scr-places');
    s.bind(() => DISTRICTS.map((d) => { const st = v().state.districts[d]; return st.state + (st.altfeuer ? '+' : '') + v().content.districts[d].landmarks.map((l) => (v().state.landmarks[l]?.stage ?? 0) + (v().state.landmarks[l]?.purpose ?? '')).join(''); }).join('|'), () => {
      root.replaceChildren();
      for (const d of DISTRICTS) {
        const st = v().state.districts[d];
        const def = v().content.districts[d];
        if (st.state === 'hidden') {
          root.append(h('article.scr-place.is-unknown', null, h('h3.scr-place__name', null, t('scr.wachbuch.place.unknown')), h('p.scr-hint', null, t('scr.wachbuch.place.unknownHint', { n: def.chapter }))));
          continue;
        }
        const marks = def.landmarks.map((l) => {
          const ls = v().state.landmarks[l];
          const stage = ls?.stage ?? 0;
          const name = stage >= 3 && ls?.purpose ? t('landmark.' + l + '.' + ls.purpose + '.name') : t('landmark.' + l + '.name');
          const thumb = h('span.scr-place__thumb', { 'aria-hidden': 'true' });
          if (stage >= 3 && ls?.purpose) {
            void ui.deps.render.thumbnail({ landmark: l, purpose: ls.purpose, size: 96 }).then((url) => { if (url) thumb.style.backgroundImage = `url("${url}")`; }).catch(() => undefined);
          }
          return h('li.scr-place__mark', { 'data-stage': String(stage) }, thumb,
            h('span.scr-place__markname', null, name),
            h('span.scr-place__stage', null, stage >= 3 ? t('scr.wachbuch.place.restored') : stage > 0 ? t('scr.wachbuch.place.stage', { n: stage }) : t('scr.wachbuch.place.ruin')));
        });
        root.append(h('article.scr-place', { 'data-district': d },
          h('header.scr-place__head', null, h('h3.scr-place__name', null, t('district.' + d + '.name')),
            st.state === 'open' ? pill(st.altfeuer ? 's-fire' : 's-moon', st.altfeuer ? t('altfeuer.' + d + '.name') : t('scr.wachbuch.place.dark'), st.altfeuer ? 'amber' : 'mute') : pill('s-eye', t('scr.wachbuch.place.sighted'))),
          h('p.scr-place__desc', null, t('district.' + d + '.desc')),
          h('ul.scr-place__marks', null, marks)));
      }
    });
    return root;
  }

  function codexTab(s: Scope, cats: readonly CodexCategory[], opts: { nameable?: boolean } = {}): HTMLElement {
    const root = h('div.scr-wb');
    const fresh = slot(s);
    s.bind(() => cats.map((c) => v().state.codex[c].join(',')).join('|') + '#' + JSON.stringify(v().state.story.constellations), () => {
      root.replaceChildren();
      const sc = fresh();
      for (const cat of cats) {
        const entries = codexEntries(v().content.codex[cat], v().state.codex[cat]);
        if (entries.length === 0) continue;
        const found = entries.filter((e) => e.found).length;
        const grid = h('div.scr-codex', { 'data-cat': cat });
        for (const e of entries) {
          if (!e.found) { grid.append(h('div.scr-codex__item.is-unknown', { 'aria-label': t('scr.wachbuch.codex.unknown') }, h('span.scr-codex__mark', null, '?'))); continue; }
          const item = h('div.scr-codex__item', { 'data-id': e.id },
            h('span.scr-codex__mark', null, Icon(cat === 'sternbilder' ? 's-stars' : cat === 'nachtleben' ? 's-leaf' : cat === 'lichtfarben' ? 's-fire' : cat === 'braeuche' ? 's-flag' : 's-box', 22)),
            h('div.scr-codex__text', null, h('b.scr-codex__name', null, codexName(cat, e.id)), codexDesc(cat, e.id) ? h('span.scr-codex__desc', null, codexDesc(cat, e.id)) : ''));
          if (cat === 'lichtfarben') {
            const acc = v().content.accents.find((a) => a.id === e.id);
            if (acc) item.querySelector<HTMLElement>('.scr-codex__mark')!.style.color = '#' + acc.color.toString(16).padStart(6, '0');
          }
          // CONTRACT-GAP: codex entries carry no »nameable« flag; every found constellation can be named.
          if (opts.nameable && cat === 'sternbilder') item.append(namer(sc, e.id));
          grid.append(item);
        }
        root.append(section(t('scr.wachbuch.cat.' + cat) + ' · ' + t('scr.wachbuch.of', { n: found, total: entries.length }), grid));
      }
      if (root.childElementCount === 0) root.append(h('p.scr-empty', null, t('scr.wachbuch.empty.' + (cats[0] === 'sternbilder' ? 'sternbilder' : cats[0] === 'fundstuecke' ? 'fundstuecke' : 'andenken'))));
    });
    return root;
  }

  /** Naming a constellation: a text field and a confirm button; the name is the player's and stays over every Neue Wache. */
  function namer(s: Scope, id: string): HTMLElement {
    let draft = v().state.story.constellations[id] ?? '';
    const field = TextField(s, { value: () => draft, maxLength: 24, placeholder: t('scr.wachbuch.name.placeholder'), onChange: (x) => { draft = x; s.refresh(); } });
    field.setAttribute('aria-label', t('scr.wachbuch.name.label'));
    const save = Button(s, {
      label: t('scr.wachbuch.name.save'), kind: 'ghost', anchor: 'wachbuch.name.' + id,
      disabled: () => draft.trim() === '' || draft.trim() === (v().state.story.constellations[id] ?? ''),
      onTap: () => { if (run(ui, { type: 'story/constellation', id, name: draft.trim() }).ok) ui.toast(t('scr.wachbuch.name.done', { name: draft.trim() }), { kind: 'good', icon: 's-stars' }); },
    });
    return h('div.scr-namer', null, field, save);
  }

  function chronikTab(s: Scope): HTMLElement {
    const root = h('div.scr-wb.scr-chronik');
    s.bind(() => v().state.story.chronik.length, () => {
      const list = q().narrative.chronik();
      root.replaceChildren();
      if (list.length === 0) { root.append(h('p.scr-empty', null, t('scr.wachbuch.empty.chronik'))); return; }
      root.append(h('ol.scr-chronik__list', null, [...list].reverse().map((c) => h('li.scr-chronik__item', null, h('span.scr-chronik__day', null, t('unit.day', { n: c.day + 1 })), h('p.scr-chronik__text', null, c.text)))));
    });
    return root;
  }

  function erfolgeTab(s: Scope): HTMLElement {
    const root = h('div.scr-wb');
    s.bind(() => Object.keys(v().state.achievements).length, () => {
      root.replaceChildren();
      const groups = achievementGroups(v().content.achievements, (id) => q().economy.achievement(id).done);
      const all = groups.reduce((n, g) => n + g.items.length, 0);
      const done = groups.reduce((n, g) => n + g.done, 0);
      root.append(h('p.scr-lead', null, t('scr.wachbuch.ach.total', { n: done, total: all })));
      for (const g of groups) {
        root.append(section(t('scr.wachbuch.ach.' + g.group) + ' · ' + t('scr.wachbuch.of', { n: g.done, total: g.items.length }),
          h('div.scr-ach', null, g.items.map((a) => h('div.scr-ach__item', { 'data-done': a.done ? '1' : '0' },
            Icon(a.done ? 's-crown' : 'lock', 20),
            h('div.scr-ach__text', null, h('b', null, t('ach.' + a.id + '.name')), h('span', null, t('ach.' + a.id + '.desc'))))))));
      }
    });
    return root;
  }

  ui.register({
    id: 'wachbuch', layer: 'full',
    create(_ui, params) {
      const s = new Scope();
      const counts = (): Partial<Record<WachbuchTab, number>> => ({
        fundstuecke: v().state.codex.fundstuecke.length,
        sternbilder: v().state.codex.sternbilder.length + v().state.codex.nachtleben.length,
        andenken: v().state.codex.andenken.length + v().state.codex.lichtfarben.length + v().state.codex.braeuche.length,
        orte: DISTRICTS.filter((d) => v().state.districts[d].state !== 'hidden').length,
      });
      let tab: WachbuchTab = wachbuchTab(params);
      const tabsHost = h('div.scr-tabhost');
      const body = h('div');
      let tabScope = s.child();
      const show = (): void => {
        tabScope.dispose();
        tabScope = s.child();
        let el: HTMLElement;
        switch (tab) {
          case 'echos': el = echosTab(tabScope); break;
          case 'stimmen': el = stimmenTab(tabScope); break;
          case 'orte': el = orteTab(tabScope); break;
          case 'fundstuecke': el = codexTab(tabScope, ['fundstuecke']); break;
          case 'sternbilder': el = codexTab(tabScope, ['sternbilder', 'nachtleben'], { nameable: true }); break;
          case 'andenken': el = codexTab(tabScope, ['andenken', 'lichtfarben', 'braeuche']); break;
          case 'chronik': el = chronikTab(tabScope); break;
          default: el = erfolgeTab(tabScope); break;
        }
        body.replaceChildren(el);
        body.scrollTop = 0;
        tabScope.refresh();
      };
      const tabsSlot = slot(s);
      s.bind(() => visibleWachbuchTabs(counts()).join(','), (list) => {
        const tabs = list.split(',') as WachbuchTab[];
        if (!tabs.includes(tab)) tab = 'echos';
        const ts = tabsSlot();
        tabsHost.replaceChildren(Tabs(ts, { tabs: tabs.map((id) => ({ id, label: t('scr.wachbuch.tab.' + id), icon: TAB_ICON[id] })), active: () => tab, onSelect: (id) => { tab = id as WachbuchTab; show(); s.refresh(); } }));
        keepTabInView(ts, tabsHost, () => tab);
        ts.refresh();
      });
      const legacy = Button(s, { label: t('scr.legacy.short'), icon: 's-key', kind: 'ghost', anchor: 'wachbuch.legacy', onTap: () => ui.open('legacy') });
      s.bind(() => v().state.story.ending !== null, (on) => { legacy.hidden = !on; });
      const unread = (): string => { const n = v().state.story.unread; return n > 0 ? t('scr.wachbuch.unread', { n }) : t('scr.wachbuch.kicker'); };
      const el = frame(ui, s, { id: 'wachbuch', title: t('scr.wachbuch.title'), kicker: unread, tone: 'cyan', actions: [legacy], tabs: tabsHost }, body);
      show();
      return { el, scope: s };
    },
  });

  // ---------------------------------------------------------------------------------------------- the Echo reader
  ui.register({
    id: 'echo', layer: 'modal',
    create(_ui, params) {
      const s = new Scope();
      let index = indexParam(params, 'index') ?? 0;
      ui.deps.audio.setScene('dialogue');
      s.add(() => ui.deps.audio.setScene('game'));
      const head = h('div.scr-er__head');
      const text = h('div.scr-er__body');
      const nav = h('div.scr-card__actions');
      const closeBtn = h('button.k-btn.k-btn--ghost.scr-ev__close', { type: 'button', 'aria-label': t('btn.close'), 'data-anchor': 'echo.close' }, Icon('close', 20));
      onTap(closeBtn, () => ui.close('echo'), { sfx: 'ui.close' });
      const el = card({ cls: 'scr-er', tone: 'cyan', label: t('scr.echo.title') }, closeBtn, head, text, nav);
      let step = s.child();
      const show = (): void => {
        step.dispose();
        step = s.child();
        const echos = v().state.story.echos;
        const ref = echos[index];
        if (!ref) { head.replaceChildren(h('h2.scr-card__title', null, t('scr.echo.title'))); text.replaceChildren(h('p.scr-ev__text', null, t('reason.not_found'))); nav.replaceChildren(); return; }
        if (!ref.read && game.mode === 'game') {
          const before = v().state.res.wissen;
          if (game.dispatch({ type: 'story/readEcho', index }).ok) {
            const gain = Math.round(v().state.res.wissen - before);
            if (gain > 0) ui.toast(t('scr.echo.wissen', { n: fmtNum(gain) }), { kind: 'good', icon: 'res.wissen' });
          }
        }
        const e = q().narrative.echo(index);
        const machine = e.carrier === 'splitter' || e.carrier === 'aufzeichnung';
        el.dataset.voice = machine ? 'machine' : ref.k === 'alltag' ? 'alltag' : 'human';
        head.replaceChildren(
          h('div.scr-ev__kicker', null, Icon(machine ? 's-shard' : 's-echo', 16), h('span', null, [e.thread, e.carrier ? t('scr.wachbuch.carrier.' + e.carrier) : ''].filter((x) => x).join(' · '))),
          h('h2.scr-card__title', null, e.title),
          e.place ? h('div.scr-er__place', null, Icon('s-pin', 14), h('span', null, e.place)) : '');
        text.replaceChildren(...paragraphs(e.body, 'scr-er__p'));
        if (ref.k === 'alltag' && ref.faded) text.append(h('p.scr-hint', null, t('scr.echo.faded')));
        const prev = Button(step, { label: t('scr.echo.prev'), icon: 's-back', kind: 'ghost', anchor: 'echo.prev', disabled: () => index <= 0, onTap: () => { index -= 1; show(); } });
        const next = Button(step, { label: t('scr.echo.next'), kind: 'ghost', anchor: 'echo.next', disabled: () => index >= v().state.story.echos.length - 1, onTap: () => { index += 1; show(); } });
        const done = Button(step, { label: t('btn.close'), kind: 'primary', anchor: 'echo.done', onTap: () => ui.close('echo') });
        nav.replaceChildren(prev, next, done);
        step.refresh();
      };
      show();
      return { el, scope: s };
    },
  });
}

