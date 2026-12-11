// `event` (one radio call) and `report` (Bericht am Feuer: every open event of a returned expedition in order, then the haul and the claim).
// Both share one dialog: illustration, typewriter text, options with the exact chance, outcome with reward chips, »Zweiter Blick«.
import type { EventPresentation } from '../../core/queries';
import type { Effect } from '../../core/types';
import type { SimEvent } from '../../core/events';
import { fmtNum, t } from '../../core/strings';
import { Button, Icon, Scope, Typewriter, h, onTap } from '../kit';
import type { UiPort } from '../kit';
import { illustration } from './art';
import { chanceTone, claimEffects, effectsChips, expeditionParam, stockGain } from './model';
import { card, fxChips, paragraphs, run } from './shared';

type Mode = 'funk' | 'bericht';

export function registerEvents(ui: UiPort): void {
  const { game } = ui.deps;
  const q = () => game.view.q;

  function dialog(s: Scope, id: number | null, mode: Mode): HTMLElement {
    const screen = mode === 'funk' ? 'event' : 'report';
    const art = h('div.scr-ev__art');
    const head = h('div.scr-ev__head');
    const main = h('div.scr-ev__main');
    const actions = h('div.scr-ev__actions');
    const closeBtn = h('button.k-btn.k-btn--ghost.scr-ev__close', { type: 'button', 'aria-label': t('btn.close'), 'data-anchor': screen + '.close' }, Icon('close', 20));
    onTap(closeBtn, () => ui.close(screen), { sfx: 'ui.close' });
    let step: Scope = s.child();
    const fresh = (): Scope => { step.dispose(); step = s.child(); return step; };
    const reduced = (): boolean => game.settings.reducedMotion;
    const info = () => (id === null ? null : q().narrative.expedition(id));

    const setArt = (illu: EventPresentation['illustration'], seed: string): void => {
      art.replaceChildren(illustration(illu, seed));
      art.hidden = false;
    };
    const kicker = (via: Mode): HTMLElement => h('div.scr-ev__kicker', null, Icon(via === 'funk' ? 's-radio' : 's-fire', 16), h('span', null, t(via === 'funk' ? 'scr.event.radio' : 'scr.event.report', { node: info()?.nodeName ?? '' })));

    function nothing(text: string): void {
      fresh();
      art.hidden = true;
      head.replaceChildren(h('h2.scr-card__title', null, t(mode === 'funk' ? 'scr.event.title' : 'scr.report.title')));
      main.replaceChildren(h('p.scr-ev__text', null, text));
      actions.replaceChildren(Button(step, { label: t('btn.close'), kind: 'ghost', onTap: () => ui.close(screen) }));
    }

    function choose(): void {
      const sc = fresh();
      if (id === null) { nothing(t('reason.not_found')); return; }
      const ev = q().narrative.pendingEvent(id);
      const exp = info();
      if (!ev) {
        if (!exp) { nothing(t('scr.report.gone')); return; }
        if (exp.exp.phase === 'returned') { if (mode === 'bericht') haul(); else { nothing(t('scr.event.home')); actions.prepend(Button(sc, { label: t('scr.exp.listen'), kind: 'primary', onTap: () => ui.open('report', { expedition: id }) })); } return; }
        nothing(t('scr.event.none'));
        return;
      }
      setArt(ev.illustration, ev.event + ':' + id);
      const left = exp ? exp.undecided : 1;
      head.replaceChildren(kicker(ev.via), h('h2.scr-card__title', null, ev.title),
        ev.manual ? h('div.scr-ev__personal', null, Icon('s-star', 14), h('span', null, t('scr.event.personal'))) : '',
        left > 1 ? h('div.scr-ev__count', null, t('scr.event.left', { n: left })) : '');
      const intro = reduced() ? h('p.k-type', null, ev.intro) : Typewriter(sc, ev.intro, { cps: 55, blip: true });
      intro.classList.add('scr-ev__text');
      const pools = exp ? h('div.scr-ev__pools', null, Icon('s-lamp', 16), h('span', null, t('scr.event.pools', { licht: exp.exp.licht, proviant: exp.exp.proviant }))) : null;
      const opts = h('div.scr-ev__options', { role: 'list' });
      ev.options.forEach((o) => {
        const b = h('button.scr-opt', { type: 'button', role: 'listitem', 'data-anchor': 'event.option.' + o.id, 'aria-disabled': String(o.locked) },
          h('span.scr-opt__label', null, o.label));
        const meta = h('span.scr-opt__meta');
        if (o.check) {
          const tone = chanceTone(o.check.chance);
          meta.append(h('span.scr-opt__check', null, t('scr.skill.' + o.check.skill), ' · ', t('scr.event.difficulty.' + o.check.difficulty)),
            h('span.scr-opt__chance', { 'data-tone': tone }, Icon(tone === 'good' ? 'check' : tone === 'fair' ? 's-dice' : 'alert', 16), h('b', null, t('unit.percent', { n: Math.round(o.check.chance) }))));
        } else meta.append(h('span.scr-opt__check', null, t('scr.event.sure')));
        if (o.cost.licht) meta.append(h('span.scr-opt__cost', null, Icon('s-lamp', 14), '−' + fmtNum(o.cost.licht)));
        if (o.cost.proviant) meta.append(h('span.scr-opt__cost', null, Icon('res.nahrung', 14), '−' + fmtNum(o.cost.proviant)));
        b.appendChild(meta);
        if (o.locked) b.appendChild(h('span.scr-opt__lock', null, Icon('lock', 14), t(o.lockKey ?? 'reason.requirements')));
        onTap(b, () => {
          if (o.locked) return;
          const r = run(ui, { type: 'expedition/choose', id: ev.expedition, option: o.id });
          if (r.ok) outcome();
        }, { sfx: 'ui.confirm' });
        opts.appendChild(b);
      });
      main.replaceChildren(intro, pools ?? '', opts);
      actions.replaceChildren(Button(sc, { label: t('scr.event.later'), kind: 'ghost', anchor: 'event.later', onTap: () => ui.close(screen) }));
    }

    function outcome(): void {
      const sc = fresh();
      const exp = info();
      if (!exp || id === null) { nothing(t('scr.report.gone')); return; }
      const i = exp.exp.log.length - 1;
      const entry = exp.exp.log[i];
      const res = q().narrative.outcomeText(id, i);
      const optLabel = entry ? t('ev.' + entry.event + '.' + entry.option + '.label') : '';
      const checked = entry ? !!game.view.content.events.find((e) => e.id === entry.event)?.options.find((o) => o.id === entry.option)?.check : false;
      head.replaceChildren(kicker(exp.exp.phase === 'returned' ? 'bericht' : 'funk'), h('h2.scr-card__title', null, optLabel));
      const verdict = entry && checked ? h('div.scr-ev__verdict', { 'data-ok': String(entry.success) }, Icon(entry.success ? 'check' : 'alert', 18), h('span', null, t(entry.success ? 'scr.event.success' : 'scr.event.fail'))) : null;
      main.replaceChildren(...(verdict ? [verdict] : []), ...paragraphs(res.text, 'scr-ev__text'), fxChips(effectsChips(res.effects, game.view.content.research)));
      const row: HTMLElement[] = [];
      const reroll = game.can({ type: 'expedition/reroll', id });
      if (entry && !entry.success && checked) {
        const cost = game.view.content.balance.funken.zweiterBlick;
        const b = Button(sc, {
          label: t('scr.event.reroll', { n: cost }), icon: 's-reroll', kind: 'ghost', anchor: 'event.reroll',
          disabled: () => !game.can({ type: 'expedition/reroll', id }).ok,
          onTap: () => { if (run(ui, { type: 'expedition/reroll', id }).ok) outcome(); },
        });
        if (reroll.ok || reroll.reason === 'funken') row.push(b);
      }
      const more = q().narrative.pendingEvent(id) !== null;
      row.push(Button(sc, {
        label: t(more ? 'scr.event.next' : mode === 'bericht' || exp.exp.phase === 'returned' ? 'scr.report.toHaul' : 'scr.event.done'), kind: 'primary', anchor: 'event.next',
        onTap: () => {
          if (more) choose();
          else if (mode === 'bericht' || info()?.exp.phase === 'returned') haul();
          else ui.close(screen);
        },
      }));
      actions.replaceChildren(...row);
    }

    function haul(): void {
      const sc = fresh();
      const exp = info();
      if (!exp || id === null) { nothing(t('scr.report.gone')); return; }
      const def = game.view.content.nodes.find((n) => n.id === exp.exp.node) ?? game.view.state.expeditions.ringNodes.find((n) => n.id === exp.exp.node);
      if (def) setArt(def.kind === 'splitter' ? 'himmel' : 'strasse', 'haul:' + id);
      head.replaceChildren(kicker('bericht'), h('h2.scr-card__title', null, t('scr.report.haulTitle')));
      const chest = h('div.scr-chest', { 'aria-hidden': 'true' }, Icon('s-chest', 56));
      main.replaceChildren(chest, h('p.scr-ev__text', null, t(exp.exp.recalled ? 'scr.report.recalled' : 'scr.report.haulLead', { node: exp.nodeName })));
      actions.replaceChildren(Button(sc, {
        label: t('scr.report.unpack'), icon: 's-box', kind: 'primary', anchor: 'report.claim',
        onTap: () => {
          const before = { ...game.view.state.res };
          const wasCleared = game.view.state.expeditions.nodes[exp.exp.node]?.cleared ?? false;
          const uniques = def && !wasCleared && !exp.exp.foray && !exp.exp.recalled ? def.rewards : [];
          const silent = [...uniques, ...exp.exp.haul];
          // CONTRACT-GAP: the claim returns no list of what it granted; it announces it by events, synchronously inside the dispatch
          const heard: SimEvent[] = [];
          const off = game.events.onAny((ev) => { heard.push(ev); });
          let r: ReturnType<typeof run>;
          try { r = run(ui, { type: 'expedition/claim', id }); } finally { off(); }
          if (!r.ok) return;
          unpacked(claimEffects(stockGain(before, game.view.state.res), heard, game.view.state.story.echos, silent));
        },
      }));
    }

    function unpacked(fx: Effect[]): void {
      const sc = fresh();
      const chips = effectsChips(fx, game.view.content.research);
      head.replaceChildren(kicker('bericht'), h('h2.scr-card__title', null, t('scr.report.unpacked')));
      main.replaceChildren(
        h('div.scr-chest.is-open', { 'aria-hidden': 'true' }, Icon('s-chest', 56)),
        chips.length ? fxChips(chips) : h('p.scr-ev__text', null, t('scr.report.empty')));
      actions.replaceChildren(Button(sc, { label: t('btn.ok'), kind: 'primary', anchor: 'report.done', onTap: () => ui.close(screen) }));
    }

    if (mode === 'bericht' && id !== null && q().narrative.pendingEvent(id) === null && info()?.exp.phase === 'returned') haul();
    else choose();
    return card({ cls: 'scr-ev', tone: mode === 'funk' ? 'cyan' : 'amber', label: t(mode === 'funk' ? 'scr.event.title' : 'scr.report.title') },
      closeBtn, art, h('div.scr-ev__body', null, head, main, actions));
  }

  ui.register({
    id: 'event', layer: 'modal',
    create(_ui, params) {
      const s = new Scope();
      ui.deps.audio.setScene('dialogue');
      s.add(() => ui.deps.audio.setScene('game'));
      return { el: dialog(s, expeditionParam(params), 'funk'), scope: s };
    },
  });
  ui.register({
    id: 'report', layer: 'modal',
    create(_ui, params) {
      const s = new Scope();
      ui.deps.audio.setScene('dialogue');
      s.add(() => ui.deps.audio.setScene('game'));
      return { el: dialog(s, expeditionParam(params), 'bericht'), scope: s };
    },
  });
}

