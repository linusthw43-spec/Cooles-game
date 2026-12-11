// The story screens: chapter intro/outro cards, the offline summary with the Rücklage chest, the Versammlung with its four seats,
// the ending sequences with the epilogue rules card, and the legacy screen (Neue Wache with perks and Eide).
import { ENDING_IDS } from '../../core/ids';
import type { EndingId } from '../../core/ids';
import type { OfflineSummary } from '../../core/sim';
import { fmtNum, has, t } from '../../core/strings';
import { Button, CostRow, Icon, Portrait, Scope, Typewriter, h, onTap } from '../kit';
import type { UiPort } from '../kit';
import { leuchtschrift } from './leuchtschrift';
import {
  LEGACY_KEEPS, bookmarkLabel, chapterParam, eideMultiplier, endingLines, endingParam, enqueueCard, legacyBudget, moodShares, offlineLines, suggestNext, toggleIn,
} from './model';
import type { NextStep } from './model';
import { card, confirmButton, frame, paragraphs, pill, reasonText, run, section, slot, tt } from './shared';

const SEAT_ICON: Record<EndingId, string> = { morgen: 's-fire', abend: 's-moon', zwielicht: 's-eye', waechter: 's-stars' };

export function registerStory(ui: UiPort): void {
  const { game, audio, render } = ui.deps;
  const q = () => game.view.q;
  const v = () => game.view;

  // ---------------------------------------------------------------------------------------------- chapter cards
  // `story/chapterComplete` and the next `story/chapter` arrive in one step and both open this screen: the cards queue up in order.
  let chapterQueue: { chapter: number; phase: 'intro' | 'outro' }[] = [];
  ui.register({
    id: 'chapter', layer: 'modal',
    create(_ui, params) {
      const s = new Scope();
      const p = chapterParam(params);
      // CONTRACT-GAP: chapterComplete and the next chapter both open the chapter screen in one burst; cards are queued instead of replacing each other.
      if (p) chapterQueue = enqueueCard(chapterQueue, p);
      // re-opening re-creates the screen synchronously; only a real close (nothing open after this task) forgets the queue
      s.add(() => { queueMicrotask(() => { if (!ui.isOpen('chapter')) chapterQueue = []; }); });
      audio.play('chapter');
      const host = h('div.scr-chap__host');
      const el = h('section.scr-chap', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('scr.chapter.label') }, host);
      const fresh = slot(s);
      const show = (): void => {
        const cs = fresh();
        const cur = chapterQueue[0];
        if (!cur) { ui.close('chapter'); return; }
        const n = cur.chapter;
        const kicker = cur.phase === 'outro' ? t('scr.chapter.done', { n }) : n === 0 ? t('scr.chapter.prolog') : t('scr.chapter.n', { n });
        const text = tt(ui, 'chapter.' + n + '.' + cur.phase);
        const gates = cur.phase === 'intro' && q().narrative.chapter().chapter === n ? q().narrative.chapter().gates : [];
        const go = Button(cs, {
          label: t(chapterQueue.length > 1 ? 'btn.next' : cur.phase === 'intro' ? 'scr.chapter.begin' : 'btn.continue'), kind: 'primary', anchor: 'chapter.next',
          onTap: () => { chapterQueue = chapterQueue.slice(1); if (chapterQueue.length === 0) ui.close('chapter'); else show(); },
        });
        host.replaceChildren(h('div.scr-chap__inner', { 'data-phase': cur.phase },
          h('div.scr-chap__kicker', null, kicker),
          leuchtschrift(t('chapter.' + n + '.title'), { height: 26, maxChars: 14, delayMs: 200, durationMs: 1500, cls: 'scr-chap__title', label: t('chapter.' + n + '.title') }),
          h('div.scr-chap__text', null, ...paragraphs(text, 'scr-chap__p')),
          gates.length ? h('ul.scr-chap__gates', { 'aria-label': t('scr.chapter.goals') }, gates.map((g) => h('li', { 'data-done': g.done ? '1' : '0' }, Icon(g.done ? 'check' : 's-flag', 16), h('span', null, tt(ui, 'chapter.' + n + '.gate.' + g.id))))) : '',
          h('div.scr-chap__actions', null, go)));
      };
      show();
      return { el, scope: s, onBack: () => { chapterQueue = chapterQueue.slice(1); if (chapterQueue.length > 0) { show(); return true; } return false; } };
    },
  });

  // ---------------------------------------------------------------------------------------------- offline summary
  ui.register({
    id: 'offline', layer: 'modal',
    create(_ui, params) {
      const s = new Scope();
      const summary = (params && typeof params === 'object' ? (params as { summary?: OfflineSummary }).summary : undefined) ?? null;
      const lines = summary ? offlineLines(summary) : [];
      const chest = h('div.scr-chest-box', { 'data-anchor': 'offline.chest' });
      const fresh = slot(s);
      s.bind(() => JSON.stringify(q().economy.ruecklage()), () => {
        const cs = fresh();
        const r = q().economy.ruecklage();
        chest.replaceChildren();
        chest.dataset.empty = r.empty ? '1' : '0';
        chest.append(h('div.scr-chest', { class: r.empty ? 'is-open' : '', 'aria-hidden': 'true' }, Icon('s-chest', 48)),
          h('div.scr-chest-box__text', null,
            h('b', null, t(r.empty ? 'scr.offline.chest.empty' : 'scr.offline.chest')),
            r.empty ? h('span.scr-hint', null, t('scr.offline.chest.emptyHint')) : CostRow(cs, () => q().economy.ruecklage().bundle)),
          r.empty ? '' : Button(cs, {
            label: t('btn.collect'), icon: 's-box', kind: 'primary', anchor: 'offline.collect', disabled: () => !game.can({ type: 'offline/collect' }).ok,
            onTap: () => {
              if (!run(ui, { type: 'offline/collect' }).ok) return;
              const left = q().economy.ruecklage();
              ui.toast(t(left.empty ? 'scr.offline.collected' : 'scr.offline.collectedPart'), { kind: left.empty ? 'good' : 'info', icon: 's-box' });
            },
          }));
        const why = game.can({ type: 'offline/collect' });
        if (!r.empty && !why.ok) chest.append(h('p.scr-reason', null, reasonText(why)));
      });
      const next: NextStep = suggestNext({
        reportsWaiting: summary?.reportsWaiting ?? 0,
        ruecklageEmpty: q().economy.ruecklage().empty,
        researchUnlocked: v().state.unlocks.features.includes('research'),
        queueEmpty: q().economy.researchQueue().queue.length === 0,
      });
      const go = (): void => {
        ui.close('offline');
        if (next === 'report') ui.open('expeditions');
        else if (next === 'research') ui.open('research');
        else if (next === 'build') ui.open('build');
      };
      const suggestion = h('div.scr-next', null, Portrait('ki', 40), h('p', null, t('scr.offline.next.' + next, { KI: q().narrative.kiName() })),
        next === 'collect' ? '' : Button(s, { label: t('btn.show'), kind: 'ghost', anchor: 'offline.next', onTap: go }));
      const el = card({ cls: 'scr-off', tone: 'amber', label: t('scr.offline.title') },
        h('div.scr-ev__kicker', null, Icon('s-moon', 16), h('span', null, t('scr.offline.kicker'))),
        h('h2.scr-card__title', null, t('scr.offline.title')),
        h('ul.scr-off__lines', null, lines.map((l) => h('li', null, Icon(l.icon, 18), h('span', null, l.text)))),
        chest,
        suggestion,
        h('div.scr-card__actions', null, Button(s, { label: t('btn.continue'), kind: 'primary', anchor: 'offline.close', onTap: () => ui.close('offline') })));
      return { el, scope: s };
    },
  });

  // ---------------------------------------------------------------------------------------------- Versammlung
  ui.register({
    id: 'assembly', layer: 'full',
    create() {
      const s = new Scope();
      audio.setScene('dialogue');
      s.add(() => audio.setScene('game'));
      let chosen: EndingId | null = null;
      const fresh = slot(s);
      const body = h('div.scr-asm');
      const render_ = (): void => {
        const cs = fresh();
        const a = q().narrative.assembly();
        const seats = q().narrative.endings();
        const ending = v().state.story.ending;
        body.replaceChildren();
        if (ending) {
          body.append(h('p.scr-lead', null, t('scr.assembly.over', { name: t('ending.' + ending + '.name') })),
            Button(cs, { label: t('scr.assembly.replay'), icon: 's-play', kind: 'ghost', onTap: () => { ui.close('assembly'); ui.open('ending', { ending }); } }));
        } else if (a.state === 'closed') {
          body.append(h('p.scr-lead', null, t('scr.assembly.closed')), h('p.scr-hint', null, reasonText(a.canCall)));
        } else {
          body.append(h('p.scr-lead', null, t(a.state === 'ready' ? 'scr.assembly.ready' : 'scr.assembly.lead')));
        }
        // the four seats around the fire
        const byStance = new Map<EndingId, typeof a.speakers>();
        for (const sp of a.speakers) byStance.set(sp.stance, [...(byStance.get(sp.stance) ?? []), sp]);
        const ring = h('div.scr-fire', { role: 'radiogroup', 'aria-label': t('scr.assembly.seats') });
        ring.append(h('div.scr-fire__flame', { 'aria-hidden': 'true' }, Icon('s-fire', 44)));
        for (const seat of seats) {
          const people = byStance.get(seat.id) ?? [];
          const b = h('button.scr-seat', { type: 'button', role: 'radio', 'data-seat': seat.id, 'data-anchor': 'assembly.seat.' + seat.id, 'data-available': seat.available ? '1' : '0', 'aria-checked': String(chosen === seat.id), class: chosen === seat.id ? 'is-active' : '' },
            h('span.scr-seat__icon', null, Icon(seat.available ? SEAT_ICON[seat.id] : 'lock', 22)),
            h('b.scr-seat__name', null, t('ending.' + seat.id + '.name')),
            seat.available ? '' : h('span.scr-seat__hint', null, seat.hint ?? ''),
            people.length ? h('span.scr-seat__people', null, people.map((p) => Portrait(p.id, 26))) : '');
          onTap(b, () => { chosen = seat.id; render_(); }, { sfx: 'ui.tab' });
          ring.append(b);
        }
        body.append(ring);
        // mood of the residents
        const shares = moodShares(a.mood);
        const any = ENDING_IDS.some((id) => shares[id] > 0);
        body.append(section(t('scr.assembly.mood'), any
          ? h('div.scr-mood', null,
            h('div.scr-mood__bar', { role: 'img', 'aria-label': ENDING_IDS.map((id) => t('ending.' + id + '.name') + ' ' + t('unit.percent', { n: shares[id] })).join(', ') },
              ENDING_IDS.filter((id) => shares[id] > 0).map((id) => { const seg = h('span.scr-mood__seg', { 'data-seat': id }); seg.style.flexGrow = String(shares[id]); return seg; })),
            h('ul.scr-mood__legend', null, ENDING_IDS.map((id) => h('li', { 'data-seat': id }, Icon(SEAT_ICON[id], 14), h('span', null, t('ending.' + id + '.name')), h('b', null, t('unit.percent', { n: shares[id] }))))),
            h('p.scr-hint', null, t('scr.assembly.moodHint')))
          : h('p.scr-hint', null, t('scr.assembly.noMood'))));
        // the speakers
        if (a.speakers.length) {
          body.append(section(t('scr.assembly.voices'), h('div.scr-voicelist', null, a.speakers.map((sp) => h('article.scr-say', { 'data-seat': sp.stance },
            Portrait(sp.id, 48),
            h('div.scr-say__text', null, h('b', null, t('speaker.' + sp.id)), h('span.scr-say__seat', null, Icon(SEAT_ICON[sp.stance], 12), t('ending.' + sp.stance + '.name')),
              h('p', null, sp.lines[0]), h('p', null, sp.lines[1])))),
          h('article.scr-say.is-ki', null, Portrait('ki', 48), h('div.scr-say__text', null, h('b', null, q().narrative.kiName()), h('p', null, t('scr.assembly.ki')))))));
        }
        // the chosen seat
        if (chosen && !ending) {
          const seat = seats.find((x) => x.id === chosen)!;
          const id = chosen;
          const can = game.can({ type: 'story/ending', ending: id });
          body.append(h('article.scr-choice', { 'data-seat': id },
            h('h3', null, Icon(SEAT_ICON[id], 20), h('span', null, t('ending.' + id + '.name'))),
            ...paragraphs(tt(ui, 'ending.' + id + '.summary')),
            seat.available ? '' : h('p.scr-note', { 'data-tone': 'info' }, Icon('lock', 16), h('span', null, seat.hint ?? '')),
            can.ok ? confirmButton(cs, {
              label: t('scr.assembly.choose'), confirm: t('scr.assembly.confirm'), kind: 'primary', icon: SEAT_ICON[id], anchor: 'assembly.choose',
              // CONTRACT-GAP: nothing opens the ending screen after story/ending; the assembly opens it itself.
              onConfirm: () => { if (run(ui, { type: 'story/ending', ending: id }).ok) { ui.close('assembly'); ui.open('ending', { ending: id }); } },
            }) : seat.available ? h('p.scr-reason', null, reasonText(can)) : ''));
        }
        const marks = game.bookmarks().filter((b) => b.id === 'vorabend');
        if (marks.length && !ending) body.append(h('p.scr-note', { 'data-tone': 'info' }, Icon('s-pin', 16), h('span', null, t('scr.assembly.bookmark', { label: bookmarkLabel(marks[0]!) }))));
      };
      const call = Button(s, { label: t('scr.assembly.call'), icon: 'people', kind: 'primary', anchor: 'assembly.call', onTap: () => { if (run(ui, { type: 'story/assembly' }).ok) render_(); } });
      s.bind(() => q().narrative.assembly().state === 'ready' && v().state.story.ending === null, (on) => { call.hidden = !on; });
      s.bind(() => `${q().narrative.assembly().state}|${v().state.story.ending ?? ''}|${q().narrative.endings().map((e) => (e.available ? 1 : 0)).join('')}|${q().narrative.assembly().speakers.length}`, () => render_());
      const el = frame(ui, s, { id: 'assembly', title: t('scr.assembly.title'), kicker: t('scr.assembly.kicker'), footer: h('div.scr-foot__bar', null, call) }, body);
      return { el, scope: s };
    },
  });

  // ---------------------------------------------------------------------------------------------- ending sequence
  ui.register({
    id: 'ending', layer: 'modal',
    create(_ui, params) {
      const s = new Scope();
      const id = endingParam(params) ?? v().state.story.ending ?? 'morgen';
      ui.setHudVisible(false);
      audio.setScene('ending');
      s.add(() => { ui.setHudVisible(true); audio.setScene('game'); });
      void render.cinematic(('ending_' + id) as 'ending_morgen').catch(() => undefined);
      const lines = endingLines(id, has).map((k) => tt(ui, k));
      let i = 0;
      const stage = h('div.scr-end__stage');
      const el = h('section.scr-end', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('ending.' + id + '.name'), 'data-seat': id }, stage);
      const fresh = slot(s);
      const reduced = (): boolean => game.settings.reducedMotion;
      const step = (): void => {
        const cs = fresh();
        stage.replaceChildren();
        if (i < lines.length) {
          el.dataset.phase = 'text';
          const text = reduced() ? h('p.k-type', null, lines[i]!) : Typewriter(cs, lines[i]!, { cps: 40 });
          text.classList.add('scr-end__line');
          const next = Button(cs, { label: t('btn.next'), kind: 'ghost', anchor: 'ending.next', onTap: () => { i += 1; step(); } });
          stage.append(i === 0 ? leuchtschrift(t('ending.' + id + '.name'), { height: 22, maxChars: 16, cls: 'scr-end__title', label: t('ending.' + id + '.name') }) : '',
            text, h('div.scr-end__dots', { 'aria-hidden': 'true' }, lines.map((_, k) => h('span', { class: k <= i ? 'is-on' : '' }))), next);
          return;
        }
        if (i === lines.length) {
          el.dataset.phase = 'last';
          stage.append(h('p.scr-end__last', null, tt(ui, 'ending.' + id + '.last')), Button(cs, { label: t('btn.next'), kind: 'ghost', anchor: 'ending.next', onTap: () => { i += 1; step(); } }));
          return;
        }
        el.dataset.phase = 'rules';
        stage.append(card({ cls: 'scr-rules', tone: id === 'abend' ? 'violet' : id === 'morgen' ? 'amber' : 'cyan', label: t('scr.ending.rules.title') },
          h('div.scr-ev__kicker', null, Icon(SEAT_ICON[id], 16), h('span', null, t('scr.ending.rules.kicker', { name: t('ending.' + id + '.name') }))),
          h('h2.scr-card__title', null, t('scr.ending.rules.title')),
          ...paragraphs(t('scr.ending.rules.' + id), 'scr-rules__p'),
          h('p.scr-hint', null, t('scr.ending.rules.always')),
          h('div.scr-card__actions', null,
            Button(cs, { label: t('scr.legacy.short'), icon: 's-key', kind: 'ghost', anchor: 'ending.legacy', onTap: () => { ui.close('ending'); ui.open('legacy'); } }),
            Button(cs, { label: t('scr.ending.continue'), icon: 's-play', kind: 'primary', anchor: 'ending.continue', onTap: () => ui.close('ending') }))));
      };
      step();
      return { el, scope: s, onBack: () => { if (i < lines.length + 1) { i = lines.length + 1; step(); return true; } return false; } };
    },
  });

  // ---------------------------------------------------------------------------------------------- legacy: Neue Wache
  ui.register({
    id: 'legacy', layer: 'full',
    create() {
      const s = new Scope();
      const info = q().narrative.legacy();
      let perks: string[] = [];
      let eide: string[] = [];
      const fresh = slot(s);
      const body = h('div.scr-legacy');
      const unlocked = (): boolean => v().state.story.ending !== null || v().state.unlocks.features.includes('legacy');
      const draw = (): void => {
        const cs = fresh();
        const budget = legacyBudget(info.points, info.perks.map((p) => ({ id: p.def.id, cost: p.def.cost })), perks);
        const mul = eideMultiplier(info.eide, eide);
        body.replaceChildren(
          h('p.scr-lead', null, t('scr.legacy.lead')),
          h('div.scr-legacy__points', null, h('span.scr-big', null, fmtNum(budget.left)), h('span', null, t('scr.legacy.points', { n: fmtNum(info.points) })),
            mul !== 1 ? pill('s-up', t('scr.legacy.mul', { n: fmtNum(mul, 2) }), 'amber') : ''),
          section(t('scr.legacy.perks'), h('div.scr-pick', null, info.perks.map((p) => {
            const on = perks.includes(p.def.id);
            const affordable = on || p.def.cost <= budget.left;
            const b = h('button.scr-perk', { type: 'button', role: 'checkbox', 'aria-checked': String(on), 'aria-disabled': String(!affordable), class: on ? 'is-active' : '', 'data-anchor': 'legacy.perk.' + p.def.id },
              Icon(on ? 'check' : affordable ? 'plus' : 'lock', 18),
              h('span.scr-perk__text', null, h('b', null, t('perk.' + p.def.id + '.name')), h('span', null, t('perk.' + p.def.id + '.desc'))),
              h('span.scr-perk__cost', null, t('scr.legacy.cost', { n: p.def.cost })));
            onTap(b, () => { if (!affordable) return; perks = toggleIn(perks, p.def.id); draw(); });
            return b;
          }))),
          section(t('scr.legacy.eide'), h('p.scr-hint', null, t('scr.legacy.eideHint')), h('div.scr-pick', null, info.eide.map((e) => {
            const on = eide.includes(e.id);
            const b = h('button.scr-perk', { type: 'button', role: 'checkbox', 'aria-checked': String(on), class: on ? 'is-active' : '', 'data-anchor': 'legacy.eid.' + e.id },
              Icon(on ? 'check' : 's-flag', 18),
              h('span.scr-perk__text', null, h('b', null, t('eid.' + e.id + '.name')), h('span', null, t('eid.' + e.id + '.desc'))),
              h('span.scr-perk__cost', null, t('scr.legacy.eidMul', { n: Math.round((e.pointsMul - 1) * 100) })));
            onTap(b, () => { eide = toggleIn(eide, e.id); draw(); });
            return b;
          }))),
          section(t('scr.legacy.keeps'), h('ul.scr-keeps', null, LEGACY_KEEPS.map((k) => h('li', null, Icon('check', 16), h('span', null, t('scr.legacy.keep.' + k)))))),
          unlocked()
            ? confirmButton(cs, { label: t('scr.legacy.start'), confirm: t('scr.legacy.confirm'), kind: 'primary', icon: 's-key', anchor: 'legacy.start', disabled: () => !budget.ok, onConfirm: () => { game.startLegacy(perks, eide); } })
            : h('p.scr-note', { 'data-tone': 'info' }, Icon('lock', 16), h('span', null, t('scr.legacy.locked'))));
      };
      draw();
      return { el: frame(ui, s, { id: 'legacy', title: t('scr.legacy.title'), kicker: t('scr.legacy.kicker'), tone: 'violet' }, body), scope: s };
    },
  });
}
