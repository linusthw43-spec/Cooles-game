// Expedition map (node graph over the world, fog of war, running expeditions, rings, Aufholhilfe) and the team builder.
import { EXP_POLICIES, SPECIALIST_IDS } from '../../core/ids';
import type { ExpPolicy, NodeId, SpecialistId } from '../../core/ids';
import type { ExpeditionNodeDef } from '../../core/content';
import { fmtDuration, fmtNum, has, t } from '../../core/strings';
import { Button, CostRow, Icon, Meter, Portrait, Scope, Stepper, h, keyedList, onTap } from '../kit';
import type { UiPort } from '../kit';
import { drawFog, mapBackground } from './art';
import {
  MAP_HOME, MAP_SIZE, POLICY_ORDER, SUPPLIES, clampCrew, crewBounds, effectsChips, expeditionPhase, fogRadius, impactSummary, markerPos, phaseTarget, stringParam,
} from './model';
import type { NodeState, Supply } from './model';
import { panZoom } from './panzoom';
import { confirmButton, frame, fxChips, pill, reasonText, run, section, segmented, slot } from './shared';

const KIND_ICON: Record<string, string> = {
  ruinenfeld: 's-box', depot: 's-box', signal: 's-radio', archiv: 's-scroll', werk: 's-gear', daemmerknoten: 's-eye', tor: 's-route', kurios: 's-star', splitter: 's-shard',
};

function nodeTitle(ui: UiPort, id: NodeId): string {
  const n = ui.deps.game.view.q.narrative.nodes().find((x) => x.def.id === id);
  return n ? n.name : '';
}

export function registerExpeditions(ui: UiPort): void {
  const { game } = ui.deps;
  const q = () => game.view.q;

  ui.register({
    id: 'expeditions', layer: 'full',
    create() {
      const s = new Scope();
      const view = game.view;
      let selected: NodeId | null = null;

      // ---- map
      const bg = mapBackground(view.derived.world, view.derived.light.level, view.state.seed);
      const fog = h('canvas.scr-map__fog', { width: 250, height: 250 });
      const links = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      links.setAttribute('viewBox', `0 0 ${MAP_SIZE} ${MAP_SIZE}`);
      links.setAttribute('class', 'scr-map__links');
      const nodesLayer = h('div.scr-map__nodes');
      const markers = h('div.scr-map__markers');
      const home = h('div.scr-map__home', { style: { left: MAP_HOME[0] + 'px', top: MAP_HOME[1] + 'px' } }, h('span.scr-map__homefire', null, Icon('s-fire', 22)), h('span.scr-map__label', null, t('scr.exp.home')));
      const content = h('div.scr-map', null, bg, links as unknown as HTMLElement, fog, home, nodesLayer, markers);
      const pz = panZoom(s, content, { width: MAP_SIZE, height: MAP_SIZE, minScale: 0.32, maxScale: 2.2, cls: 'scr-map__view' });

      const nodeButtons = new Map<NodeId, HTMLButtonElement>();
      const states = (): { def: ExpeditionNodeDef; state: NodeState; name: string }[] => q().narrative.nodes().filter((n) => n.state !== 'hidden');
      const sig = (): string => states().map((n) => n.def.id + ':' + n.state).join('|') + '#' + String(selected);
      s.bind(sig, () => {
        const list = states();
        const byId = new Map(list.map((n) => [n.def.id, n]));
        // links between known places
        links.replaceChildren();
        for (const n of list) {
          if (n.def.links.length === 0) {
            if (n.def.chapter === 0) links.appendChild(line(MAP_HOME, n.def.pos, n.state === 'cleared'));
            continue;
          }
          for (const l of n.def.links) {
            const o = byId.get(l);
            if (o) links.appendChild(line(o.def.pos, n.def.pos, n.state === 'cleared' && o.state === 'cleared'));
          }
        }
        // nodes
        const keep = new Set<NodeId>();
        for (const n of list) {
          keep.add(n.def.id);
          let b = nodeButtons.get(n.def.id);
          if (!b) {
            const id = n.def.id;
            b = h('button.scr-node', { type: 'button', 'data-anchor': 'exp.node.' + id, style: { left: n.def.pos[0] + 'px', top: n.def.pos[1] + 'px' } },
              h('span.scr-node__dot', null, Icon(KIND_ICON[n.def.kind] ?? 's-star', 18)), h('span.scr-node__label'));
            onTap(b, () => { selected = id; s.refresh(); });
            nodeButtons.set(id, b);
            nodesLayer.appendChild(b);
          }
          b.dataset.state = n.state;
          b.dataset.critical = n.def.critical ? '1' : '0';
          b.classList.toggle('is-selected', selected === n.def.id);
          b.setAttribute('aria-label', n.name);
          b.querySelector('.scr-node__label')!.textContent = n.state === 'visible' ? '?' : n.name;
        }
        for (const [id, b] of nodeButtons) if (!keep.has(id)) { b.remove(); nodeButtons.delete(id); }
        // fog: home and every known place push it back
        drawFog(fog, [{ x: MAP_HOME[0], y: MAP_HOME[1], r: 150 }, ...list.map((n) => ({ x: n.def.pos[0], y: n.def.pos[1], r: fogRadius(n.state) }))]);
      });

      // running expeditions on the map
      keyedList(markers, s, () => game.view.state.expeditions.active, (e) => e.id, (e, rs) => {
        const m = h('span.scr-map__marker', { 'aria-hidden': 'true' }, Icon('s-lamp', 16));
        rs.bind(() => {
          const exp = game.view.state.expeditions.active.find((x) => x.id === e.id);
          const def = exp ? q().narrative.nodes().find((n) => n.def.id === exp.node)?.def : undefined;
          if (!exp || !def) return '';
          const [x, y] = markerPos(exp, def.pos, game.view.state.time.tick);
          return `${x.toFixed(1)},${y.toFixed(1)},${exp.phase}`;
        }, (v) => {
          if (!v) { m.hidden = true; return; }
          const [x, y, phase] = v.split(',');
          m.hidden = false;
          m.style.left = x + 'px';
          m.style.top = y + 'px';
          m.dataset.phase = phase;
        });
        return m;
      });

      // ---- selected place
      const info = h('div.scr-exp__info');
      const freshInfo = slot(s);
      s.bind(() => {
        if (!selected) return '';
        const n = q().narrative.nodes().find((x) => x.def.id === selected);
        return n ? `${n.def.id}:${n.state}:${q().narrative.teams().used}` : '';
      }, (key) => {
        const is = freshInfo();
        info.replaceChildren();
        info.hidden = key === '';
        if (!key || !selected) return;
        const n = q().narrative.nodes().find((x) => x.def.id === selected)!;
        const def = n.def;
        const f = q().narrative.forecast(def.id, null, def.crew[0], 'normal', n.state === 'cleared');
        const descKey = 'node.' + def.id + '.desc';
        const lines = h('div.scr-exp__meta', null,
          pill(KIND_ICON[def.kind] ?? 's-star', t('scr.kind.' + def.kind)),
          pill('s-up', t('unit.level', { n: def.tier })),
          n.state !== 'visible' ? pill('s-timer', fmtDuration(f.durationSec)) : null,
          def.critical ? pill('s-flag', t('scr.exp.critical'), 'amber') : null,
          n.state === 'cleared' ? pill('check', t('scr.exp.cleared'), 'ok') : null);
        const close = h('button.k-btn.k-btn--ghost.scr-exp__infoclose', { type: 'button', 'aria-label': t('btn.close') }, Icon('close', 20));
        onTap(close, () => { selected = null; s.refresh(); }, { sfx: 'ui.close' });
        let action: HTMLElement | null = null;
        if (n.state === 'available') action = Button(is, { label: t('scr.exp.plan'), icon: 's-route', kind: 'primary', anchor: 'exp.plan', onTap: () => ui.open('team', { node: def.id }) });
        else if (n.state === 'cleared' && def.streifzug) action = Button(is, { label: t('scr.exp.foray', { time: fmtDuration(def.streifzug.durationMin * 60) }), icon: 's-route', anchor: 'exp.plan', onTap: () => ui.open('team', { node: def.id }) });
        const status = n.state === 'active' ? t('scr.exp.status.active') : n.state === 'visible' ? t('scr.exp.status.visible') : n.state === 'cleared' && !def.streifzug ? t('scr.exp.status.done') : '';
        info.append(
          h('div.scr-exp__infohead', null, h('div', null, h('h3.scr-exp__name', null, n.state === 'visible' ? t('scr.exp.unknown') : n.name), lines), close),
          n.state !== 'visible' && has(descKey) ? h('p.scr-exp__desc', null, t(descKey)) : '',
          status ? h('p.scr-exp__status', null, status) : '',
          action ?? '');
      });

      // ---- catch-up offer (Aufholhilfe)
      const help = h('div.scr-exp__help');
      const freshHelp = slot(s);
      s.bind(() => { const c = q().narrative.catchUp(); return c ? c.node + ':' + c.good : ''; }, (k) => {
        const hs = freshHelp();
        help.replaceChildren();
        help.hidden = k === '';
        const c = q().narrative.catchUp();
        if (!c) return;
        const show = Button(hs, { label: t('btn.show'), kind: 'ghost', onTap: () => { selected = c.node; const d = q().narrative.nodes().find((x) => x.def.id === c.node); if (d) pz.focus(d.def.pos[0], d.def.pos[1], Math.max(pz.scale(), 0.8), true); s.refresh(); } });
        help.append(Portrait('ki', 40), h('p', null, t('scr.exp.catchUp', { KI: q().narrative.kiName(), node: nodeTitle(ui, c.node), good: t('res.' + c.good + '.name') })), show);
      });

      // ---- running expeditions
      const list = h('div.scr-exp__list');
      const empty = h('p.scr-empty', null, t('scr.exp.none'));
      s.bind(() => game.view.state.expeditions.active.length === 0, (v) => { empty.hidden = !v; });
      keyedList(list, s, () => game.view.state.expeditions.active, (e) => e.id, (e, rs) => expeditionRow(ui, rs, e.id));

      const teams = (): string => {
        const tm = q().narrative.teams();
        const ring = game.view.state.expeditions.ring;
        return t('scr.exp.teams', { used: tm.used, slots: tm.slots }) + (tm.resting > 0 ? ' · ' + t('scr.exp.resting', { n: tm.resting }) : '') + (ring > 0 ? ' · ' + t('scr.exp.ring', { n: ring }) : '');
      };
      const specs = Button(s, { icon: 's-person', kind: 'ghost', anchor: 'exp.specialists', onTap: () => ui.open('specialists') });
      specs.setAttribute('aria-label', t('scr.specialists.title'));
      const panel = h('div.scr-exp__panel', null, info, help, section(t('scr.exp.running'), empty, list));
      const body = h('div.scr-exp', null, pz.el, panel);
      const el = frame(ui, s, { id: 'expeditions', title: t('scr.exp.title'), kicker: teams, actions: [specs] }, body);

      requestAnimationFrame(() => {
        const known = states().filter((n) => n.state !== 'visible');
        if (known.length === 0) { pz.focus(MAP_HOME[0], MAP_HOME[1], 1); return; }
        const xs = [MAP_HOME[0], ...known.map((n) => n.def.pos[0])];
        const ys = [MAP_HOME[1], ...known.map((n) => n.def.pos[1])];
        const x0 = Math.min(...xs) - 90;
        const y0 = Math.min(...ys) - 90;
        pz.fit({ x: x0, y: y0, w: Math.max(...xs) + 90 - x0, h: Math.max(...ys) + 90 - y0 }, 1.1);
      });
      return { el, scope: s };
    },
  });

  function line(a: readonly [number, number], b: readonly [number, number], done: boolean): SVGLineElement {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', String(a[0]));
    l.setAttribute('y1', String(a[1]));
    l.setAttribute('x2', String(b[0]));
    l.setAttribute('y2', String(b[1]));
    l.setAttribute('class', done ? 'is-done' : 'is-open');
    return l;
  }

  function expeditionRow(ui: UiPort, s: Scope, id: number): HTMLElement {
    const info = () => q().narrative.expedition(id);
    const phase = () => { const i = info(); return i ? expeditionPhase(i.exp, i.undecided) : 'haul'; };
    const title = h('div.scr-row__title');
    const sub = h('div.scr-row__sub');
    const icon = h('span.scr-exprow__icon');
    s.bind(() => info()?.nodeName ?? '', (v) => { title.textContent = v; });
    s.bind(() => {
      const i = info();
      if (!i) return '';
      const p = phase();
      const lead = i.exp.leader ? t('spec.' + i.exp.leader + '.name') : t('scr.team.noLeader');
      return t('scr.exp.phase.' + p) + (p === 'outbound' || p === 'inbound' || p === 'radio' ? ' · ' + fmtDuration(i.remainingSec) : '') + ' · ' + lead;
    }, (v) => { sub.textContent = v; });
    s.bind(phase, (p) => { icon.replaceChildren(Icon(p === 'radio' ? 's-radio' : p === 'report' ? 's-scroll' : p === 'haul' ? 's-box' : 's-lamp', 22)); icon.dataset.phase = p; });
    const meter = Meter(s, { value: () => info()?.progress ?? 1, tone: () => (phase() === 'radio' || phase() === 'report' ? 'cyan' : 'amber') });
    const open = Button(s, {
      label: () => t(phase() === 'radio' ? 'scr.exp.answer' : phase() === 'report' ? 'scr.exp.listen' : 'scr.exp.unpack'), kind: 'primary', anchor: 'exp.open.' + id,
      onTap: () => { const target = phaseTarget(phase()); if (target) ui.open(target, { expedition: id }); },
    });
    s.bind(() => phaseTarget(phase()) !== null, (v) => { open.hidden = !v; });
    const rush = Button(s, {
      label: () => t('scr.exp.rush', { n: game.view.content.balance.funken.eilmarsch.cost }), icon: 's-bolt', kind: 'ghost',
      disabled: () => !game.can({ type: 'expedition/rush', id }).ok,
      onTap: () => { run(ui, { type: 'expedition/rush', id }); },
    });
    s.bind(() => { const i = info(); return !!i && i.exp.phase !== 'returned' && !i.exp.rushed && game.view.state.unlocks.features.includes('funken'); }, (v) => { rush.hidden = !v; });
    const recall = confirmButton(s, { label: t('scr.exp.recall'), confirm: t('scr.exp.recall.confirm'), kind: 'ghost', icon: 's-back', onConfirm: () => { run(ui, { type: 'expedition/recall', id }); } });
    s.bind(() => info()?.exp.phase === 'outbound', (v) => { recall.hidden = !v; });
    const policy = Button(s, {
      label: () => t('scr.exp.policy', { policy: t('scr.policy.' + (info()?.exp.policy ?? 'selbst')) }), kind: 'ghost', icon: 's-hand',
      onTap: () => {
        const cur = info()?.exp.policy ?? 'selbst';
        const next = POLICY_ORDER[(POLICY_ORDER.indexOf(cur) + 1) % POLICY_ORDER.length]!;
        run(ui, { type: 'expedition/policy', id, policy: next });
      },
    });
    s.bind(() => (info()?.exp.phase ?? 'returned') !== 'returned' || (info()?.undecided ?? 0) > 0, (v) => { policy.hidden = !v; });
    return h('div.scr-exprow', null,
      h('div.scr-exprow__top', null, icon, h('div.scr-row__text', null, title, sub)),
      meter,
      h('div.scr-exprow__actions', null, open, rush, policy, recall));
  }

  // ---------------------------------------------------------------------------------------------- team builder
  ui.register({
    id: 'team', layer: 'full',
    create(_ui, params) {
      const s = new Scope();
      const nodeId = stringParam(params, 'node') ?? '';
      const entry = q().narrative.nodes().find((n) => n.def.id === nodeId);
      if (!entry) {
        const body = h('div', null, h('p.scr-empty', null, t('reason.not_found')));
        return { el: frame(ui, s, { id: 'team', title: t('scr.team.title') }, body), scope: s };
      }
      const def = entry.def;
      const foray = entry.state === 'cleared';
      const sel: { leader: SpecialistId | null; crew: number; supply: Supply; policy: ExpPolicy } = {
        leader: null, crew: def.crew[0], supply: 'normal', policy: game.view.state.expeditions.lastPolicy,
      };
      const bounds = () => crewBounds(def.crew, q().narrative.teams().crewAvailable);
      sel.crew = clampCrew(sel.crew, bounds());
      // the forecast is read by eight bindings per refresh: computed once per tick and selection
      type Forecast = ReturnType<ReturnType<typeof q>['narrative']['forecast']>;
      let fcKey = '';
      let fcVal: Forecast | null = null;
      let fcView: unknown = null;
      const fc = (): Forecast => {
        const key = `${game.view.state.time.tick}|${sel.leader ?? ''}|${sel.crew}|${sel.supply}|${game.view.state.res.nahrung}|${game.view.state.res.funken}`;
        if (fcVal === null || key !== fcKey || fcView !== game.view) { fcVal = q().narrative.forecast(def.id, sel.leader, sel.crew, sel.supply, foray); fcKey = key; fcView = game.view; }
        return fcVal;
      };
      const update = (): void => s.refresh();

      // leader
      const leaders = h('div.scr-leaders', { role: 'radiogroup' });
      const leaderCard = (id: SpecialistId | null): HTMLElement => {
        const b = h('button.scr-leader', { type: 'button', role: 'radio', 'data-anchor': 'team.leader.' + (id ?? 'none') },
          id ? Portrait(id, 52) : h('span.scr-leader__none', null, Icon('s-person', 26)),
          h('span.scr-leader__name', null, id ? t('speaker.' + id) : t('scr.team.noLeader')),
          h('span.scr-leader__sub'));
        onTap(b, () => { sel.leader = id; update(); });
        s.bind(() => {
          if (!id) return t('scr.team.noLeader.sub');
          const sp = q().narrative.specialist(id);
          if (!sp.available) return sp.state.status ? t('scr.status.' + sp.state.status) : sp.state.at ? t(sp.state.at.k === 'expedition' ? 'scr.spec.away' : 'scr.spec.leads') : t('scr.spec.resting');
          return t('unit.level', { n: sp.state.level }) + ' · ' + t('scr.talent.' + sp.def.expeditionTalent);
        }, (v) => { b.querySelector('.scr-leader__sub')!.textContent = v; });
        s.bind(() => `${sel.leader === id ? 1 : 0}|${id ? (q().narrative.specialist(id).available ? 1 : 0) : 1}`, () => {
          const on = sel.leader === id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-checked', String(on));
          b.disabled = id ? !q().narrative.specialist(id).available && !on : false;
        });
        return b;
      };
      leaders.appendChild(leaderCard(null));
      for (const id of SPECIALIST_IDS) if (q().narrative.specialist(id).joined) leaders.appendChild(leaderCard(id));

      // crew and its production impact
      const impact = h('p.scr-team__impact');
      s.bind(() => { const i = impactSummary(q().economy.workforceImpact(sel.crew)); return `${i.before}|${i.after}|${i.lost}|${i.buildings}|${i.none ? 1 : 0}`; }, () => {
        const i = impactSummary(q().economy.workforceImpact(sel.crew));
        impact.replaceChildren(Icon(i.none ? 'check' : 'alert', 18), h('span', null, i.none ? t('scr.team.impact.none') : t('scr.team.impact', { before: i.before, after: i.after, n: i.lost, b: i.buildings })));
        impact.dataset.tone = i.none ? 'ok' : 'warn';
      });
      const crew = Stepper(s, { value: () => sel.crew, min: bounds().min, max: () => bounds().max, onChange: (v) => { sel.crew = clampCrew(v, bounds()); update(); } });
      crew.dataset.anchor = 'team.crew';

      const supply = segmented(s, {
        options: SUPPLIES.map((id) => ({ id, label: t('scr.supply.' + id), sub: t('scr.supply.' + id + '.sub', { check: signedCheck(game.view.content.balance.expedition.supply[id]?.check ?? 0) }) })),
        value: () => sel.supply, onSelect: (v) => { sel.supply = v; update(); }, anchor: 'team.supply',
      });
      const policy = segmented(s, {
        options: EXP_POLICIES.map((id) => ({ id, label: t('scr.policy.' + id) })),
        value: () => sel.policy, onSelect: (v) => { sel.policy = v; update(); }, anchor: 'team.policy', cls: 'scr-seg--wrap',
      });
      const policyDesc = h('p.scr-hint');
      s.bind(() => sel.policy, (p) => { policyDesc.textContent = t('scr.policy.' + p + '.desc'); });

      // forecast
      const dur = h('span.scr-big');
      s.bind(() => fmtDuration(fc().durationSec), (v) => { dur.textContent = v; });
      const risk = h('span.scr-risk');
      s.bind(() => fc().risk, (r) => { risk.dataset.risk = r; risk.replaceChildren(Icon(r === 'hoch' ? 'alert' : r === 'mittel' ? 's-dice' : 'check', 18), h('span', null, t('scr.team.risk.' + r))); });
      const pools = h('span.scr-team__pools');
      s.bind(() => `${fc().licht}|${fc().proviant}`, () => { const f = fc(); pools.textContent = t('scr.team.pools', { licht: f.licht, proviant: f.proviant }); });
      const preview = h('div.scr-team__preview');
      s.bind(() => JSON.stringify(fc().preview), () => {
        const p = fc().preview;
        preview.replaceChildren();
        if (!p) return;
        preview.append(h('p.scr-hint', null, t(p.events === 1 ? 'scr.team.events.1' : 'scr.team.events', { n: p.events })));
        if (p.sure.length) preview.append(h('div.scr-hint', null, t('scr.team.sure')), fxChips(effectsChips(p.sure, game.view.content.research)));
      });
      const why = h('p.scr-reason');
      s.bind(() => reasonText(fc().allowed), (v) => { why.textContent = v; why.hidden = v === ''; });

      const go = Button(s, {
        label: t(foray ? 'scr.team.goForay' : 'scr.team.go'), icon: 's-route', kind: 'primary', anchor: 'team.launch',
        disabled: () => !fc().allowed.ok,
        onTap: () => {
          const r = run(ui, { type: 'expedition/launch', node: def.id, leader: sel.leader, crew: sel.crew, supply: sel.supply, policy: sel.policy, ...(foray ? { foray: true } : {}) });
          if (r.ok) { ui.close('team'); ui.toast(t('scr.team.launched', { node: entry.name }), { kind: 'good', icon: 's-route' }); }
        },
      });
      const descKey = 'node.' + def.id + '.desc';
      const body = h('div.scr-team', null,
        has(descKey) ? h('p.scr-lead', null, t(descKey)) : null,
        foray ? h('p.scr-note', { 'data-tone': 'info' }, Icon('s-route', 18), h('span', null, t('scr.team.forayNote'))) : null,
        section(t('scr.team.leader'), leaders),
        section(t('scr.team.crew'), h('div.scr-team__crew', null, h('span.scr-team__scouts', null, Icon('people', 20), t('scr.team.scouts', { n: game.view.content.balance.expedition.scouts })), crew), impact),
        section(t('scr.team.supply'), supply, h('div.scr-team__cost', null, CostRow(s, () => fc().cost), pools)),
        section(t('scr.team.policy'), policy, policyDesc),
        section(t('scr.team.forecast'), h('div.scr-team__fc', null, h('div', null, h('div.scr-hint', null, t('scr.team.duration')), dur), risk), preview));
      const footer = h('div.scr-foot__bar', null, why, go);
      const el = frame(ui, s, { id: 'team', title: entry.name, kicker: t('scr.kind.' + def.kind) + ' · ' + t('unit.level', { n: def.tier }), footer }, body);
      return { el, scope: s };
    },
  });
}

function signedCheck(n: number): string {
  return n === 0 ? '±0' : (n > 0 ? '+' : '−') + fmtNum(Math.abs(n));
}
