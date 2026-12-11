// Research »Wiederfinden«: pan/zoom tree of six branches, the queue with a suggestion, Geistesblitz and the visible Datenkern reserve.
import type { ResearchId } from '../../core/ids';
import { fmtDuration, fmtNum, fmtRate, has, t } from '../../core/strings';
import { Button, Icon, Meter, Scope, h, keyedList, onTap } from '../kit';
import type { UiPort } from '../kit';
import { RESEARCH_CELL, blockedByReserve, datenkernLine, researchLayout, stringParam } from './model';
import { panZoom } from './panzoom';
import { frame, pill, run, slot } from './shared';

export function registerResearch(ui: UiPort): void {
  const { game } = ui.deps;
  const q = () => game.view.q;

  ui.register({
    id: 'research', layer: 'full',
    create(_ui, params) {
      const s = new Scope();
      const defs = game.view.content.research;
      const layout = researchLayout(defs);
      const byId = new Map(defs.map((d) => [d.id, d]));
      const posOf = new Map(layout.nodes.map((n) => [n.id, n]));
      let selected: ResearchId | null = stringParam(params, 'focus');
      const C = RESEARCH_CELL;

      // ---- tree
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', `0 0 ${layout.width} ${layout.height}`);
      svg.setAttribute('class', 'scr-tree__links');
      for (const d of defs) {
        const to = posOf.get(d.id)!;
        for (const r of d.requires ?? []) {
          const from = posOf.get(r);
          if (!from) continue;
          const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          const x1 = from.x + C.w;
          const y1 = from.y + C.h / 2;
          const x2 = to.x;
          const y2 = to.y + C.h / 2;
          const mx = (x1 + x2) / 2;
          p.setAttribute('d', `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`);
          p.dataset.to = d.id;
          svg.appendChild(p);
        }
      }
      const bands = layout.bands.map((b) => h('div.scr-tree__band', { 'data-branch': b.branch, style: { top: b.y - 8 + 'px', height: b.h + 16 + 'px', width: layout.width + 'px' } },
        h('span.scr-tree__branch', null, t('branch.' + b.branch))));
      const cols = layout.columns.map((c) => h('div.scr-tree__col', { style: { left: c.x + 'px', width: C.w + 'px' } }, c.tier > 7 ? t('scr.research.refine') : t('scr.research.tier', { n: c.tier })));
      const cards = layout.nodes.map((n) => {
        const d = byId.get(n.id)!;
        const name = h('span.scr-rn__name');
        const meta = h('span.scr-rn__meta');
        const bar = Meter(s, { value: () => { const r = q().economy.research(n.id); return r.state === 'active' ? r.progress : 0; }, tone: () => 'cyan' });
        const b = h('button.scr-rn', { type: 'button', 'data-anchor': 'research.node.' + n.id, 'data-branch': d.branch, style: { left: n.x + 'px', top: n.y + 'px', width: C.w + 'px', height: C.h + 'px' } },
          name, meta, bar, d.story ? h('span.scr-rn__story', { title: t('scr.research.story') }, Icon('s-flag', 14)) : null);
        onTap(b, () => { selected = n.id; s.refresh(); });
        s.bind(() => { const r = q().economy.research(n.id); return `${r.state}|${r.level}|${r.cost}|${selected === n.id ? 1 : 0}`; }, () => {
          const r = q().economy.research(n.id);
          b.dataset.state = r.state;
          b.classList.toggle('is-selected', selected === n.id);
          name.textContent = r.state === 'hidden' ? t('scr.research.unknown') : t('research.' + n.id + '.name') + (d.repeatable && r.level > 0 ? ' ' + t('scr.research.level', { n: r.level + 1 }) : '');
          meta.replaceChildren(
            r.state === 'done' ? Icon('check', 14) : r.state === 'locked' || r.state === 'hidden' ? Icon('lock', 14) : Icon('res.wissen', 14),
            h('span', null, r.state === 'done' ? t('scr.research.state.done') : fmtNum(r.cost)),
            d.datenkerne && r.state !== 'done' ? h('span.scr-rn__dk', null, Icon('res.datenkerne', 14), String(d.datenkerne)) : '');
          for (const p of svg.querySelectorAll<SVGPathElement>(`path[data-to="${n.id}"]`)) p.dataset.state = r.state;
        });
        return b;
      });
      const content = h('div.scr-tree', null, ...bands, svg as unknown as HTMLElement, ...cols, ...cards);
      const pz = panZoom(s, content, { width: layout.width, height: layout.height, minScale: 0.4, maxScale: 1.6, cls: 'scr-tree__view' });

      // ---- queue
      const queue = h('div.scr-queue', { 'data-anchor': 'research.queue' });
      const queueHead = h('div.scr-queue__head');
      s.bind(() => { const rq = q().economy.researchQueue(); return `${rq.queue.length}/${rq.max}`; }, (v) => { queueHead.textContent = t('scr.research.queue', { n: v }); });
      const items = h('div.scr-queue__items');
      keyedList(items, s, () => q().economy.researchQueue().queue, (id) => id, (id, rs) => {
        const label = h('span.scr-qi__name', null, t('research.' + id + '.name'));
        const eta = h('span.scr-qi__eta');
        rs.bind(() => { const r = q().economy.research(id); return r.state === 'active' ? (r.etaSec === null ? '–' : fmtDuration(r.etaSec)) : ''; }, (v) => { eta.textContent = v; });
        const b = h('button.scr-qi', { type: 'button' }, label, eta);
        onTap(b, () => { selected = id; focusNode(id, true); s.refresh(); });
        const x = h('button.k-btn.k-btn--ghost.scr-qi__x', { type: 'button', 'aria-label': t('scr.research.dequeue') }, Icon('close', 18));
        onTap(x, () => { run(ui, { type: 'research/dequeue', id }); }, { sfx: 'ui.close' });
        return h('div.scr-qi__wrap', null, b, x);
      });
      const suggestion = h('div.scr-queue__hint');
      const freshSuggestion = slot(s);
      s.bind(() => { const rq = q().economy.researchQueue(); return rq.queue.length === 0 ? rq.suggestion ?? '-' : ''; }, (v) => {
        const ss = freshSuggestion();
        suggestion.replaceChildren();
        suggestion.hidden = v === '';
        if (v === '') return;
        if (v === '-') { suggestion.append(h('span', null, t('scr.research.empty'))); return; }
        const b = Button(ss, { label: t('scr.research.suggest', { name: t('research.' + v + '.name') }), icon: 'plus', kind: 'ghost', anchor: 'research.suggestion', onTap: () => { run(ui, { type: 'research/enqueue', id: v }); } });
        suggestion.append(h('span', null, t('scr.research.suggestLead', { KI: q().narrative.kiName() })), b);
      });
      const dk = h('div.scr-dk', { 'data-anchor': 'research.datenkerne' });
      s.bind(() => JSON.stringify(q().economy.datenkerne()), () => {
        const d = q().economy.datenkerne();
        dk.replaceChildren(Icon('res.datenkerne', 18), h('span', null, t('scr.research.dkStock', { have: d.have, reserved: d.reserved, free: d.free })));
      });
      queue.append(h('div.scr-queue__top', null, queueHead, dk), items, suggestion);

      // ---- detail of the selected node
      const detail = h('div.scr-rd');
      const freshDetail = slot(s);
      s.bind(() => {
        if (!selected || !byId.has(selected)) return '';
        const r = q().economy.research(selected);
        return `${selected}|${r.state}|${r.level}|${r.missing.join(',')}|${JSON.stringify(q().economy.datenkerne())}|${q().economy.researchQueue().queue.length}|${game.can({ type: 'research/enqueue', id: selected }).ok ? 1 : 0}`;
      }, (key) => {
        const ds = freshDetail();
        detail.replaceChildren();
        detail.hidden = key === '';
        if (!key || !selected) return;
        const id = selected;
        const d = byId.get(id)!;
        const r = q().economy.research(id);
        const hidden = r.state === 'hidden';
        const close = h('button.k-btn.k-btn--ghost', { type: 'button', 'aria-label': t('btn.close') }, Icon('close', 20));
        onTap(close, () => { selected = null; s.refresh(); }, { sfx: 'ui.close' });
        const head = h('div.scr-rd__head', null,
          h('div', null,
            h('h3.scr-rd__name', null, hidden ? t('scr.research.unknown') : t('research.' + id + '.name')),
            h('div.scr-rd__pills', null, pill('s-grid', t('branch.' + d.branch)), pill('s-up', t('scr.research.tier', { n: d.tier })), pill(r.state === 'done' ? 'check' : r.state === 'locked' || hidden ? 'lock' : 'res.wissen', t('scr.research.state.' + r.state), r.state === 'done' ? 'ok' : r.state === 'active' || r.state === 'queued' ? 'cyan' : 'mute'),
              d.story ? pill('s-flag', t('scr.research.story'), 'amber') : null)),
          close);
        detail.append(head);
        detail.append(h('p.scr-rd__desc', null, hidden ? t('scr.research.needsBlueprint') : t('research.' + id + '.desc')));
        const facts = h('div.scr-rd__facts', null,
          h('span', null, Icon('res.wissen', 16), fmtNum(r.cost)),
          r.state === 'active' && r.etaSec !== null ? h('span', null, Icon('s-timer', 16), fmtDuration(r.etaSec)) : null,
          r.state === 'active' ? h('span', null, Icon('s-hourglass', 16), t('unit.percent', { n: Math.floor(r.progress * 100) })) : null);
        detail.append(facts);
        if (d.datenkerne && r.state !== 'done') {
          const stock = q().economy.datenkerne();
          detail.append(h('p.scr-rd__dk', { 'data-story': d.story ? '1' : '0' }, Icon('res.datenkerne', 16), h('span', null, datenkernLine(d.datenkerne, stock, !!d.story))));
          if (blockedByReserve(d.datenkerne, stock, !!d.story)) detail.append(h('p.scr-note', { 'data-tone': 'warn' }, Icon('alert', 16), h('span', null, t('scr.research.reserved', { n: stock.reserved }))));
        }
        if (r.missing.length) detail.append(h('p.scr-rd__missing', null, t('scr.research.missing', { list: r.missing.map((m) => t('research.' + m + '.name')).join(', ') })));
        const allowed = game.can({ type: 'research/enqueue', id });
        if (r.state === 'queued' || r.state === 'active') {
          detail.append(Button(ds, { label: t('scr.research.dequeue'), icon: 'minus', kind: 'ghost', anchor: 'research.dequeue', onTap: () => { run(ui, { type: 'research/dequeue', id }); } }));
        } else if (r.state === 'available' || (d.repeatable && r.state !== 'locked' && r.state !== 'hidden')) {
          detail.append(Button(ds, { label: t('scr.research.enqueue'), icon: 'plus', kind: 'primary', anchor: 'research.enqueue', disabled: () => !game.can({ type: 'research/enqueue', id }).ok, onTap: () => { run(ui, { type: 'research/enqueue', id }); } }));
          if (!allowed.ok) detail.append(h('p.scr-reason', null, t('reason.' + allowed.reason)));
        }
      });

      // ---- header
      const wissen = (): string => t('scr.research.kicker', { n: fmtNum(Math.floor(game.view.state.res.wissen)), rate: fmtRate(q().economy.wissenRate()) });
      const blitz = Button(s, {
        label: () => t('scr.research.blitz', { n: q().economy.geistesblitz().cost }), icon: 'res.funken', kind: 'ghost', anchor: 'research.geistesblitz',
        disabled: () => !q().economy.geistesblitz().allowed.ok,
        onTap: () => { const g = q().economy.geistesblitz(); if (run(ui, { type: 'funken/geistesblitz' }).ok) ui.toast(t('scr.research.blitzDone', { n: fmtNum(Math.round(g.wissen)) }), { kind: 'good', icon: 'res.wissen' }); },
      });
      s.bind(() => game.view.state.unlocks.features.includes('funken'), (v) => { blitz.hidden = !v; });
      const sources = h('details.scr-sources', null, h('summary', null, t('scr.research.sources')), h('div.scr-sources__list'));
      s.bind(() => JSON.stringify(q().economy.wissenSources()), () => {
        const list = sources.querySelector('.scr-sources__list')!;
        list.replaceChildren(...q().economy.wissenSources().map((x) => h('div.scr-sources__row', null, h('span', null, has('building.' + x.key + '.name') ? t('building.' + x.key + '.name') : t('scr.research.source.handeln')), h('span', null, fmtRate(x.perMin)))));
      });
      const body = h('div.scr-research', null, queue, pz.el, detail, sources);
      const el = frame(ui, s, { id: 'research', title: t('scr.research.title'), kicker: wissen, tone: 'cyan', actions: [blitz] }, body);

      function focusNode(id: ResearchId, animate: boolean): void {
        const p = posOf.get(id);
        if (p) pz.focus(p.x + C.w / 2, p.y + C.h / 2, Math.max(pz.scale(), 0.8), animate);
      }
      requestAnimationFrame(() => {
        const target = selected ?? q().economy.researchQueue().queue[0] ?? q().economy.researchQueue().suggestion ?? defs.find((d) => q().economy.research(d.id).state === 'available')?.id ?? null;
        if (target) focusNode(target, false);
        else pz.focus(layout.width / 2, layout.height / 2, 0.7);
      });
      return { el, scope: s };
    },
  });
}
