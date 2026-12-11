// Title over the running attract city, new game, credits.
import { DIFFICULTY_IDS } from '../../core/ids';
import type { DifficultyId } from '../../core/ids';
import { t } from '../../core/strings';
import { Button, Icon, Scope, h, onTap } from '../kit';
import type { UiPort } from '../kit';
import { leuchtschrift } from './leuchtschrift';
import { CREDIT_ROWS, bookmarkLabel } from './model';
import { card, confirmButton, frame, paragraphs, segmented, slot } from './shared';

export function registerTitle(ui: UiPort): void {
  const { game, audio } = ui.deps;

  ui.register({
    id: 'title', layer: 'full',
    create() {
      const s = new Scope();
      audio.setScene('title');
      s.add(() => audio.setScene('game'));
      const go = (fn: () => void): void => { audio.unlock(); fn(); };
      const actions = h('div.scr-title__actions');
      const marks = h('div.scr-title__marks');
      const fresh = slot(s);                                      // the buttons are rebuilt on every save and sim swap
      const render = (): void => {
        const bs = fresh();
        actions.replaceChildren();
        const has = game.hasSave('main');
        if (has) actions.appendChild(Button(bs, { label: t('scr.title.continue'), icon: 's-play', kind: 'primary', anchor: 'title.continue', onTap: () => go(() => { if (!game.continueGame('main')) ui.toast(t('scr.title.loadFailed'), { kind: 'warn' }); }) }));
        if (game.hasSave('branch')) actions.appendChild(Button(bs, { label: t('scr.title.branch'), icon: 's-route', anchor: 'title.branch', onTap: () => go(() => { if (!game.continueGame('branch')) ui.toast(t('scr.title.loadFailed'), { kind: 'warn' }); }) }));
        actions.appendChild(Button(bs, { label: t('scr.title.new'), icon: 's-fire', kind: has ? 'ghost' : 'primary', anchor: 'title.new', onTap: () => go(() => ui.open('newgame')) }));
        marks.replaceChildren();
        for (const b of game.bookmarks()) {
          const btn = h('button.scr-title__mark', { type: 'button', 'data-anchor': 'title.bookmark.' + b.id }, Icon('s-pin', 18), h('span', null, bookmarkLabel(b)));
          onTap(btn, () => go(() => { if (!game.loadBookmark(b.id)) ui.toast(t('scr.title.loadFailed'), { kind: 'warn' }); }));
          marks.appendChild(btn);
        }
        marks.hidden = marks.childElementCount === 0;
      };
      render();
      s.on(game.app, 'app/saved', render);
      s.on(game.app, 'app/simReplaced', render);
      const settings = h('button.scr-title__link', { type: 'button', 'data-anchor': 'title.settings' }, Icon('s-gear', 20), h('span', null, t('scr.title.settings')));
      onTap(settings, () => go(() => ui.open('settings')));
      const credits = h('button.scr-title__link', { type: 'button', 'data-anchor': 'title.credits' }, Icon('s-star', 20), h('span', null, t('scr.title.credits')));
      onTap(credits, () => go(() => ui.open('credits')));
      const el = h('div.scr-title', null,
        h('div.scr-title__brand', null,
          leuchtschrift('Afterlight', { height: 30, maxChars: 12, delayMs: 300, durationMs: 1600, cls: 'scr-title__logo', label: t('app.name') }),
          h('div.scr-title__tag', null, t('scr.title.tagline'))),
        h('div.scr-title__dock', null, actions, marks, h('div.scr-title__links', null, settings, credits)));
      return { el, scope: s, onBack: () => true };              // the title cannot be dismissed with back
    },
  });

  ui.register({
    id: 'newgame', layer: 'modal',
    create() {
      const s = new Scope();
      let title: 'lichtwart' | 'lichtwartin' = 'lichtwartin';
      let difficulty: DifficultyId = 'standard';
      const pick = segmented(s, {
        options: [{ id: 'lichtwartin', label: t('title.lichtwartin'), icon: 's-person' }, { id: 'lichtwart', label: t('title.lichtwart'), icon: 's-person' }],
        value: () => title, onSelect: (v) => { title = v; s.refresh(); }, anchor: 'newgame.title', cls: 'scr-seg--two',
      });
      const diff = segmented(s, {
        options: DIFFICULTY_IDS.map((id) => ({ id, label: t('difficulty.' + id), sub: t('scr.newgame.diff.' + id) })),
        value: () => difficulty, onSelect: (v) => { difficulty = v; s.refresh(); }, anchor: 'newgame.difficulty', cls: 'scr-seg--stack',
      });
      const start = (): void => { audio.unlock(); game.newGame({ title, difficulty }); };
      const replaces = game.hasSave('main');
      const begin = replaces
        ? confirmButton(s, { label: t('scr.newgame.start'), confirm: t('scr.newgame.confirm'), kind: 'primary', icon: 's-fire', anchor: 'newgame.start', onConfirm: start })
        : Button(s, { label: t('scr.newgame.start'), kind: 'primary', icon: 's-fire', anchor: 'newgame.start', onTap: start });
      const cancel = Button(s, { label: t('btn.cancel'), kind: 'ghost', onTap: () => ui.close('newgame') });
      const el = card({ cls: 'scr-newgame', label: t('scr.newgame.title') },
        h('h2.scr-card__title', null, t('scr.newgame.title')),
        h('p.scr-card__lead', null, t('scr.newgame.lead')),
        h('div.scr-field', null, h('div.scr-field__label', null, t('scr.newgame.who')), pick),
        h('div.scr-field', null, h('div.scr-field__label', null, t('scr.newgame.difficulty')), diff),
        replaces ? h('p.scr-note', { 'data-tone': 'warn' }, Icon('alert', 18), h('span', null, t('scr.newgame.replaces'))) : null,
        h('div.scr-card__actions', null, cancel, begin));
      return { el, scope: s };
    },
  });

  ui.register({
    id: 'credits', layer: 'full',
    create() {
      const s = new Scope();
      const body = h('div.scr-credits', null,
        leuchtschrift('Afterlight', { height: 22, maxChars: 12, cls: 'scr-credits__logo', label: t('app.name') }),
        ...paragraphs(t('scr.credits.body'), 'scr-credits__p'),
        h('dl.scr-credits__list', null, CREDIT_ROWS.map((k) => [h('dt', null, t('scr.credits.' + k)), h('dd', null, t('scr.credits.' + k + '.v'))])),
        h('p.scr-credits__last', null, t('scr.credits.last')));
      return { el: frame(ui, s, { id: 'credits', title: t('scr.credits.title') }, body), scope: s };
    },
  });
}
