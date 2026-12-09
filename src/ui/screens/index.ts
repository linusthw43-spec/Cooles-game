// Screens entry (ARCHITECTURE 15.5). Foundation stub with the final signature: the title over the attract city.
// Owner: ui-screens registers every other screen of 13.5 here.
import './screens.css';
import { t } from '../../core/strings';
import { Button, Scope, h } from '../kit';
import type { UiPort } from '../kit';

export function registerScreens(ui: UiPort): void {
  const { game, audio } = ui.deps;
  ui.register({
    id: 'title', layer: 'full',
    create() {
      const scope = new Scope();
      audio.setScene('title');
      scope.add(() => audio.setScene('game'));
      const actions = h('div.scr-title__actions', null,
        game.hasSave('main') ? Button(scope, { label: t('scr.title.continue'), kind: 'primary', anchor: 'title.continue', onTap: () => { audio.unlock(); game.continueGame('main'); } }) : null,
        Button(scope, {
          label: t('scr.title.new'), kind: game.hasSave('main') ? 'ghost' : 'primary', anchor: 'title.new',
          onTap: () => { audio.unlock(); game.newGame({ title: 'lichtwart', difficulty: 'standard' }); },
        }),
      );
      const el = h('div.scr-title', null,
        h('div.scr-title__logo', null, 'AFTERLIGHT'),
        h('div.scr-title__tag', null, t('scr.title.tagline')),
        actions,
        h('div.scr-title__note', null, t('scr.title.sandbox')));
      return { el, scope, onBack: () => true };                  // the title cannot be dismissed with back
    },
  });
}
