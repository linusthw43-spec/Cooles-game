// Stadt (Zuversicht with its breakdown, Erlasse and Bräuche with their visible effect, Prägungen, rank and Leuchtkraft) and trade.
// The Stadt header also leads to trade, photo mode and the settings (the HUD's navigation has five destinations only).
import { DISTRICTS, GOODS } from '../../core/ids';
import type { DistrictId, EdictId, GoodId, PraegungId } from '../../core/ids';
import { fmtNum, fmtRate, t } from '../../core/strings';
import { Button, CostRow, Icon, Meter, Scope, Stepper, Tabs, h, onTap } from '../kit';
import type { UiPort } from '../kit';
import { STADT_TABS, breakdownRows, maxTradeAmount, stadtTab } from './model';
import type { StadtTab } from './model';
import { frame, pill, reasonText, run, section, slot } from './shared';

const TAB_ICON: Record<StadtTab, string> = { zuversicht: 's-heart', erlasse: 's-flag', praegung: 's-grid', rang: 's-crown' };

export function registerStadt(ui: UiPort): void {
  const { game } = ui.deps;
  const q = () => game.view.q;
  const v = () => game.view;

  // ---------------------------------------------------------------------------------------------- Zuversicht
  function zuversichtTab(s: Scope): HTMLElement {
    const big = h('b.scr-z__value');
    const band = h('span.scr-z__band');
    const target = h('span.scr-hint');
    s.bind(() => { const z = q().economy.zuversicht(); return `${Math.round(z.value)}|${Math.round(z.target)}|${z.band}`; }, () => {
      const z = q().economy.zuversicht();
      big.textContent = fmtNum(Math.round(z.value));
      band.replaceChildren(pill(z.band === 'aufbruch' ? 's-up' : z.band === 'rueckzug' ? 's-moon' : 'check', t('scr.stadt.band.' + z.band), z.band === 'aufbruch' ? 'ok' : z.band === 'rueckzug' ? 'warn' : 'mute'));
      const d = Math.round(z.target) - Math.round(z.value);
      target.textContent = d === 0 ? t('scr.stadt.z.steady') : t(d > 0 ? 'scr.stadt.z.rising' : 'scr.stadt.z.falling', { n: fmtNum(Math.round(z.target)) });
    });
    const gauge = Meter(s, { value: () => q().economy.zuversicht().value / 100, tone: () => (q().economy.zuversicht().band === 'rueckzug' ? 'violet' : 'amber') });
    const rows = h('div.scr-bd', { role: 'list' });
    s.bind(() => JSON.stringify(q().economy.zuversicht().parts.map((p) => [p.key, Math.round(p.value * 10)])), () => {
      const list = breakdownRows(q().economy.zuversicht().parts);
      const max = Math.max(1, ...list.map((p) => Math.abs(p.value)));
      rows.replaceChildren(...list.map((p) => {
        const bar = h('span.scr-bd__bar', { 'data-sign': p.value >= 0 ? 'plus' : 'minus' });
        bar.style.setProperty('--w', String(Math.abs(p.value) / max));
        return h('div.scr-bd__row', { role: 'listitem' },
          h('span.scr-bd__label', null, t('z.' + p.key)),
          h('span.scr-bd__track', null, bar),
          h('b.scr-bd__val', null, (p.value > 0 ? '+' : p.value < 0 ? '−' : '') + fmtNum(Math.abs(p.value), Math.abs(p.value) < 10 && p.value % 1 !== 0 ? 1 : 0)));
      }));
    });
    const people = h('div.scr-facts');
    s.bind(() => { const ho = q().economy.housing(); const w = q().economy.workforce(); return `${ho.residents}|${ho.capacity}|${ho.waiting}|${w.total}|${w.employed}|${w.needed}|${w.helpers}`; }, () => {
      const ho = q().economy.housing();
      const w = q().economy.workforce();
      people.replaceChildren(
        fact('people', t('scr.stadt.residents'), t('scr.stadt.ofCap', { n: fmtNum(ho.residents), cap: fmtNum(ho.capacity) })),
        fact('build', t('scr.stadt.workers'), t('scr.stadt.ofCap', { n: fmtNum(w.employed), cap: fmtNum(w.needed) })),
        fact('s-hand', t('scr.stadt.helpers'), fmtNum(w.helpers)),
        ho.waiting > 0 ? fact('s-hourglass', t('scr.stadt.waiting'), fmtNum(ho.waiting)) : '');
    });
    return h('div.scr-stadt', null,
      h('div.scr-z', null, h('div.scr-z__top', null, big, h('div', null, band, target)), gauge),
      section(t('scr.stadt.z.parts'), h('p.scr-hint', null, t('scr.stadt.z.partsHint')), rows),
      section(t('scr.stadt.people'), people));
  }

  function fact(icon: string, label: string, value: string): HTMLElement {
    return h('div.scr-fact', null, Icon(icon, 20), h('span.scr-fact__label', null, label), h('b.scr-fact__val', null, value));
  }

  // ---------------------------------------------------------------------------------------------- Erlasse und Bräuche
  function erlasseTab(s: Scope): HTMLElement {
    const root = h('div.scr-stadt');
    let open: number | null = null;
    const fresh = slot(s);
    s.bind(() => { const e = q().economy.edicts(); return JSON.stringify(e) + '#' + String(open) + '#' + v().state.edicts.changedDay.join(','); }, () => {
      root.replaceChildren();
      const sc = fresh();
      const e = q().economy.edicts();
      if (e.slots === 0) { root.append(h('p.scr-empty', null, t('scr.stadt.edicts.locked'))); return; }
      root.append(h('p.scr-lead', null, t('scr.stadt.edicts.lead')));
      if (!e.canChange) root.append(h('p.scr-note', { 'data-tone': 'info' }, Icon('s-timer', 16), h('span', null, t('scr.stadt.edicts.tomorrow'))));
      for (let slot = 0; slot < e.slots; slot++) {
        const cur = e.active[slot] ?? null;
        const slotEl = h('article.scr-slot', { 'data-anchor': 'stadt.edict.' + slot, 'data-empty': cur ? '0' : '1' },
          h('header.scr-slot__head', null, h('span.scr-slot__nr', null, t('scr.stadt.slot', { n: slot + 1 })),
            cur ? edictCard(cur) : h('span.scr-hint', null, t('scr.stadt.slot.empty'))));
        const actions = h('div.scr-slot__actions');
        actions.append(Button(sc, { label: t(open === slot ? 'btn.cancel' : cur ? 'scr.stadt.edict.change' : 'scr.stadt.edict.choose'), kind: open === slot ? 'ghost' : 'primary', anchor: 'stadt.edict.choose.' + slot, onTap: () => { open = open === slot ? null : slot; s.refresh(); } }));
        if (cur) actions.append(Button(sc, { label: t('scr.stadt.edict.clear'), kind: 'ghost', disabled: () => !game.can({ type: 'edict/set', slot, edict: null }).ok, onTap: () => { run(ui, { type: 'edict/set', slot, edict: null }); } }));
        slotEl.append(actions);
        if (open === slot) {
          const opts = h('div.scr-pick', { role: 'list' });
          const taken = new Set(e.active.filter((x): x is EdictId => !!x));
          for (const id of e.available) {
            if (id === cur) continue;
            const can = game.can({ type: 'edict/set', slot, edict: id });
            const b = h('button.scr-pick__item.scr-edict', { type: 'button', role: 'listitem', 'aria-disabled': String(!can.ok), 'data-anchor': 'stadt.edict.option.' + id }, edictCard(id),
              !can.ok ? h('span.scr-reason', null, taken.has(id) ? t('scr.stadt.edict.inUse') : reasonText(can)) : '');
            onTap(b, () => { if (!can.ok) return; if (run(ui, { type: 'edict/set', slot, edict: id }).ok) { open = null; ui.toast(t('scr.stadt.edict.set', { name: t('edict.' + id + '.name') }), { kind: 'good', icon: 's-flag' }); s.refresh(); } }, { sfx: 'ui.confirm' });
            opts.append(b);
          }
          if (opts.childElementCount === 0) opts.append(h('p.scr-hint', null, t('scr.stadt.edict.noneLeft')));
          slotEl.append(opts);
        }
        root.append(slotEl);
      }
    });
    return root;
  }

  function edictCard(id: EdictId): HTMLElement {
    const def = v().content.edicts.find((d) => d.id === id);
    return h('div.scr-edict__card', null,
      h('div.scr-edict__top', null, h('b', null, t('edict.' + id + '.name')), def ? pill(def.kind === 'brauch' ? 's-fire' : 's-scroll', t('scr.stadt.edict.kind.' + def.kind), def.kind === 'brauch' ? 'amber' : 'cyan') : ''),
      h('span.scr-edict__desc', null, t('edict.' + id + '.desc')),
      def ? h('span.scr-edict__look', null, Icon('s-eye', 14), t('scr.stadt.look.' + def.look)) : '');
  }

  // ---------------------------------------------------------------------------------------------- Prägung
  function praegungTab(s: Scope): HTMLElement {
    const root = h('div.scr-stadt');
    const fresh = slot(s);
    s.bind(() => DISTRICTS.map((d) => { const st = v().state.districts[d]; return st.state + ':' + (st.praegung ?? '') + ':' + st.praegungDay; }).join('|'), () => {
      root.replaceChildren();
      const sc = fresh();
      const open = DISTRICTS.filter((d) => v().state.districts[d].state === 'open');
      root.append(h('p.scr-lead', null, t('scr.stadt.praegung.lead')));
      let any = false;
      for (const d of open) {
        const info = q().city.districtInfo(d);
        if (info.praegungen.length === 0) continue;
        any = true;
        const cur = info.state.praegung;
        const cards = info.praegungen.map((p) => praegungCard(sc, d, p, cur === p));
        root.append(h('article.scr-district', { 'data-district': d },
          h('header.scr-district__head', null, h('h3', null, t('district.' + d + '.name')),
            cur ? pill('check', t('praegung.' + cur + '.name'), 'amber') : pill('s-grid', t('scr.stadt.praegung.none'))),
          !info.canChoosePraegung.ok && info.canChoosePraegung.reason !== 'cooldown' ? h('p.scr-hint', null, reasonText(info.canChoosePraegung)) : '',
          !info.canChoosePraegung.ok && info.canChoosePraegung.reason === 'cooldown' ? h('p.scr-note', { 'data-tone': 'info' }, Icon('s-timer', 16), h('span', null, t('scr.stadt.praegung.tomorrow'))) : '',
          h('div.scr-praeg', null, cards),
          Button(sc, { label: t('btn.show'), icon: 's-pin', kind: 'ghost', onTap: () => { ui.close('stadt'); ui.focus({ k: 'district', id: d }); } })));
      }
      if (!any) root.append(h('p.scr-empty', null, t('scr.stadt.praegung.locked')));
    });
    return root;
  }

  function praegungCard(s: Scope, d: DistrictId, p: PraegungId, active: boolean): HTMLElement {
    const can = (): boolean => game.can({ type: 'district/praegung', district: d, praegung: p }).ok;
    const b = h('div.scr-praeg__card', { 'data-active': active ? '1' : '0' },
      h('b.scr-praeg__name', null, t('praegung.' + p + '.name')),
      h('p.scr-praeg__desc', null, t('praegung.' + p + '.desc')));
    if (!active) b.append(Button(s, { label: t('scr.stadt.praegung.choose'), kind: 'ghost', anchor: 'stadt.praegung.' + p, disabled: () => !can(), onTap: () => { if (run(ui, { type: 'district/praegung', district: d, praegung: p }).ok) ui.toast(t('scr.stadt.praegung.done', { name: t('praegung.' + p + '.name') }), { kind: 'good', icon: 's-grid' }); } }));
    else b.append(h('span.scr-praeg__on', null, Icon('check', 16), t('scr.stadt.praegung.active')));
    return b;
  }

  // ---------------------------------------------------------------------------------------------- Rang
  function rangTab(s: Scope): HTMLElement {
    const head = h('div.scr-rank');
    s.bind(() => { const r = q().economy.rank(); return `${r.rank}|${Math.floor(r.leuchtkraft)}|${r.next}`; }, () => {
      const r = q().economy.rank();
      head.replaceChildren(
        h('div.scr-rank__badge', null, h('span.scr-rank__nr', null, fmtNum(r.rank)), h('span.scr-rank__label', null, t('scr.stadt.rank'))),
        h('div.scr-rank__text', null,
          h('h3.scr-rank__title', null, t('rank.' + r.rank + '.title')),
          h('p.scr-hint', null, r.next > r.leuchtkraft ? t('scr.stadt.rank.next', { n: fmtNum(Math.floor(r.leuchtkraft)), next: fmtNum(r.next) }) : t('scr.stadt.rank.max', { n: fmtNum(Math.floor(r.leuchtkraft)) }))));
    });
    const meter = Meter(s, { value: () => { const r = q().economy.rank(); return r.next > 0 ? Math.min(1, r.leuchtkraft / r.next) : 1; }, tone: () => 'amber' });
    const parts = h('div.scr-bd', { role: 'list' });
    s.bind(() => JSON.stringify(q().economy.rank().parts.map((p) => [p.key, Math.round(p.value)])), () => {
      const list = breakdownRows(q().economy.rank().parts);
      const max = Math.max(1, ...list.map((p) => Math.abs(p.value)));
      parts.replaceChildren(...list.map((p) => {
        const bar = h('span.scr-bd__bar', { 'data-sign': 'plus' });
        bar.style.setProperty('--w', String(Math.abs(p.value) / max));
        return h('div.scr-bd__row', { role: 'listitem' }, h('span.scr-bd__label', null, t('lk.' + p.key)), h('span.scr-bd__track', null, bar), h('b.scr-bd__val', null, fmtNum(Math.round(p.value))));
      }));
    });
    const legacy = Button(s, { label: t('scr.legacy.short'), icon: 's-key', kind: 'ghost', anchor: 'stadt.legacy', onTap: () => ui.open('legacy') });
    s.bind(() => v().state.story.ending !== null, (on) => { legacy.hidden = !on; });
    return h('div.scr-stadt', null, head, meter, section(t('scr.stadt.lk.parts'), parts), legacy);
  }

  ui.register({
    id: 'stadt', layer: 'full',
    create(_ui, params) {
      const s = new Scope();
      let tab: StadtTab = stadtTab(params);
      const body = h('div');
      let ts = s.child();
      const show = (): void => {
        ts.dispose();
        ts = s.child();
        const el = tab === 'zuversicht' ? zuversichtTab(ts) : tab === 'erlasse' ? erlasseTab(ts) : tab === 'praegung' ? praegungTab(ts) : rangTab(ts);
        body.replaceChildren(el);
        body.scrollTop = 0;
        ts.refresh();
      };
      const tabs = Tabs(s, { tabs: STADT_TABS.map((id) => ({ id, label: t('scr.stadt.tab.' + id), icon: TAB_ICON[id] })), active: () => tab, onSelect: (id) => { tab = id as StadtTab; show(); s.refresh(); } });
      // CONTRACT-GAP: HUD navigation has no entry to trade, photo or settings; the Stadt header carries them.
      const trade = Button(s, { icon: 's-trade', kind: 'ghost', anchor: 'stadt.trade', onTap: () => ui.open('trade') });
      trade.setAttribute('aria-label', t('scr.trade.title'));
      s.bind(() => q().economy.trade().unlocked, (on) => { trade.hidden = !on; });
      const photo = Button(s, { icon: 's-camera', kind: 'ghost', anchor: 'stadt.photo', onTap: () => { ui.close('stadt'); ui.open('photo'); } });
      photo.setAttribute('aria-label', t('scr.photo.title'));
      const settings = Button(s, { icon: 's-gear', kind: 'ghost', anchor: 'stadt.settings', onTap: () => ui.open('settings') });
      settings.setAttribute('aria-label', t('scr.settings.title'));
      const name = (): string => v().state.settings.name || t('scr.stadt.unnamed');
      const kicker = (): string => t('scr.stadt.kicker', { day: fmtNum(v().clock.day + 1), n: fmtNum(v().state.pop.residents) });
      const el = frame(ui, s, { id: 'stadt', title: name, kicker, actions: [trade, photo, settings], tabs }, body);
      show();
      return { el, scope: s };
    },
  });

  // ---------------------------------------------------------------------------------------------- trade
  ui.register({
    id: 'trade', layer: 'full',
    create() {
      const s = new Scope();
      const known = (g: GoodId): boolean => GOODS.some((o) => {
        if (o === g) return false;
        const a = q().economy.tradeQuote(g, o, 1).allowed;
        return a.ok || a.reason !== 'locked';
      });
      const goods = (): GoodId[] => GOODS.filter(known);
      let give: GoodId = goods().slice().sort((a, b) => v().state.res[b] - v().state.res[a])[0] ?? 'schrott';
      let get: GoodId = goods().find((g) => g !== give) ?? 'bauteile';
      let amount = 10;
      const se = v().content.balance.se;
      const max = (): number => maxTradeAmount(v().state.res[give], q().economy.trade().volumeLeft, se[give]);
      const clamp = (): void => { amount = Math.max(1, Math.min(Math.max(1, max()), Math.round(amount))); };
      clamp();

      const goodPicker = (which: 'give' | 'get'): HTMLElement => {
        const el = h('div.scr-goods', { role: 'radiogroup', 'data-anchor': 'trade.' + which });
        s.bind(() => goods().join(',') + '#' + give + '#' + get, () => {
          el.replaceChildren(...goods().map((g) => {
            const on = (which === 'give' ? give : get) === g;
            const b = h('button.scr-good', { type: 'button', role: 'radio', 'aria-checked': String(on), class: on ? 'is-active' : '', 'aria-label': t('res.' + g + '.name') },
              Icon('res.' + g, 22), h('span.scr-good__n', null, fmtNum(Math.floor(v().state.res[g]))));
            onTap(b, () => {
              if (which === 'give') { give = g; if (get === g) get = goods().find((x) => x !== g) ?? get; } else { get = g; if (give === g) give = goods().find((x) => x !== g) ?? give; }
              clamp();
              s.refresh();
            }, { sfx: 'ui.tab' });
            return b;
          }));
        });
        return el;
      };
      const quote = () => q().economy.tradeQuote(give, get, amount);
      const result = h('div.scr-quote');
      s.bind(() => { const qu = quote(); return `${give}|${get}|${amount}|${qu.receive.toFixed(2)}|${qu.allowed.ok ? 1 : qu.allowed.reason}`; }, () => {
        const qu = quote();
        result.replaceChildren(
          h('span.scr-quote__side', null, Icon('res.' + give, 22), h('b', null, fmtNum(amount)), h('span', null, t('res.' + give + '.name'))),
          Icon('s-trade', 22),
          h('span.scr-quote__side', null, Icon('res.' + get, 22), h('b', null, fmtNum(Math.floor(qu.receive))), h('span', null, t('res.' + get + '.name'))));
      });
      const why = h('p.scr-reason');
      s.bind(() => reasonText(quote().allowed), (r) => { why.textContent = r; why.hidden = r === ''; });
      const stepper = Stepper(s, { value: () => amount, min: 1, max: () => Math.max(1, max()), onChange: (n) => { amount = n; clamp(); s.refresh(); } });
      const quick = h('div.scr-quick', null, [0.25, 0.5, 1].map((f) => {
        const b = h('button.scr-quick__btn', { type: 'button' }, f === 1 ? t('scr.trade.max') : t('unit.percent', { n: f * 100 }));
        onTap(b, () => { amount = Math.max(1, Math.floor(max() * f)); clamp(); s.refresh(); });
        return b;
      }));
      const go = Button(s, {
        label: t('scr.trade.exchange'), icon: 's-trade', kind: 'primary', anchor: 'trade.exchange', disabled: () => !quote().allowed.ok,
        onTap: () => { const qu = quote(); if (run(ui, { type: 'trade/exchange', give, get, amount }).ok) { ui.toast(t('scr.trade.done', { n: fmtNum(Math.floor(qu.receive)), res: t('res.' + get + '.name') }), { kind: 'good', icon: 'res.' + get }); clamp(); s.refresh(); } },
      });
      const volume = h('div.scr-volume');
      s.bind(() => { const tr = q().economy.trade(); return `${Math.round(tr.volumeLeft)}|${tr.ratio.toFixed(2)}`; }, () => {
        const tr = q().economy.trade();
        volume.replaceChildren(
          pill('s-trade', t('scr.trade.ratio', { r: fmtNum(tr.ratio, 2) }), 'cyan'),
          pill(tr.volumeLeft > 0 ? 's-box' : 's-timer', tr.volumeLeft > 0 ? t('scr.trade.volume.ok', { n: fmtNum(Math.floor(tr.volumeLeft)) }) : t('scr.trade.volume.warn'), tr.volumeLeft > 0 ? 'mute' : 'warn'));
      });
      const offers = h('div.scr-offers');
      const freshOffers = slot(s);
      s.bind(() => JSON.stringify(q().economy.trade().offers) + Object.values(v().state.res).map((x) => Math.floor(x)).join(','), () => {
        const sc = freshOffers();
        const list = q().economy.trade().offers;
        offers.replaceChildren();
        if (list.length === 0) { offers.append(h('p.scr-empty', null, t('scr.trade.noOffers'))); return; }
        list.forEach((o, index) => {
          offers.append(h('article.scr-offer', { 'data-taken': o.taken ? '1' : '0' },
            h('div.scr-offer__deal', null, h('span.scr-hint', null, t('scr.trade.youGive')), CostRow(sc, () => o.give, { showMissing: true }), Icon('s-trade', 18), h('span.scr-hint', null, t('scr.trade.youGet')), CostRow(sc, () => o.get)),
            o.taken ? pill('check', t('scr.trade.taken'), 'ok') : Button(sc, { label: t('scr.trade.accept'), kind: 'ghost', anchor: 'trade.offer.' + index, disabled: () => !game.can({ type: 'trade/offer', index }).ok, onTap: () => { if (run(ui, { type: 'trade/offer', index }).ok) ui.toast(t('scr.trade.offerDone'), { kind: 'good', icon: 's-trade' }); } })));
        });
        sc.refresh();
      });
      const rate = (g: GoodId): string => fmtRate(q().economy.resource(g).net);
      const giveRate = h('span.scr-hint');
      s.bind(() => rate(give), (r) => { giveRate.textContent = t('scr.trade.net', { rate: r }); });
      const body = h('div.scr-trade', null,
        q().economy.trade().unlocked ? '' : h('p.scr-note', { 'data-tone': 'warn' }, Icon('lock', 16), h('span', null, t('scr.trade.locked'))),
        h('div.scr-trade__top', null, volume),
        section(t('scr.trade.give'), goodPicker('give'), giveRate),
        section(t('scr.trade.get'), goodPicker('get')),
        section(t('scr.trade.amount'), h('div.scr-trade__amount', null, stepper, quick), result, why),
        section(t('scr.trade.offers'), h('p.scr-hint', null, t('scr.trade.offersHint')), offers));
      const footer = h('div.scr-foot__bar', null, go);
      return { el: frame(ui, s, { id: 'trade', title: t('scr.trade.title'), kicker: t('scr.trade.kicker'), tone: 'cyan', footer }, body), scope: s };
    },
  });
}
