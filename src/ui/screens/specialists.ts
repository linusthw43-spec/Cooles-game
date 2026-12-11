// Specialists (GAME_DESIGN 11): generated portraits, the five skills, level and experience, talent, lead effect, Fährte and the assignment
// to a building. Each person can do one thing at a time: lead an expedition or lead a building.
import { SKILL_IDS, SPECIALIST_IDS } from '../../core/ids';
import type { SpecialistId } from '../../core/ids';
import { fmtNum, t } from '../../core/strings';
import { Button, Icon, Meter, Portrait, Scope, h, onTap } from '../kit';
import type { UiPort } from '../kit';
import { faehrteSteps, skillPips, xpShare } from './model';
import { frame, pill, run, section } from './shared';

export function registerSpecialists(ui: UiPort): void {
  const { game } = ui.deps;
  const q = () => game.view.q;
  const v = () => game.view;

  /** Where a specialist is right now, as one line. */
  function whereText(id: SpecialistId): string {
    const sp = q().narrative.specialist(id);
    const at = sp.state.at;
    if (at?.k === 'expedition') return t('scr.spec.onExpedition', { node: q().narrative.expedition(at.id)?.nodeName ?? '' });
    if (at?.k === 'building') {
      const b = v().state.buildings.list.find((x) => x.id === at.id);
      return b ? t('scr.spec.leading', { building: t('building.' + b.type + '.name') }) : t('scr.spec.free');
    }
    if (sp.state.status) return t('scr.status.' + sp.state.status);
    if (!sp.available) return t('scr.spec.resting');
    return t('scr.spec.free');
  }

  ui.register({
    id: 'specialists', layer: 'full',
    create() {
      const s = new Scope();
      const joined = (): SpecialistId[] => SPECIALIST_IDS.filter((id) => q().narrative.specialist(id).joined);
      let selected: SpecialistId | null = joined()[0] ?? null;
      let picking = false;

      const strip = h('div.scr-strip', { role: 'tablist' });
      s.bind(() => joined().join(',') + '#' + String(selected), () => {
        strip.replaceChildren();
        for (const id of SPECIALIST_IDS) {
          const sp = q().narrative.specialist(id);
          if (!sp.joined) { strip.append(h('span.scr-strip__ghost', { 'aria-hidden': 'true' }, Icon('s-person', 26))); continue; }
          const b = h('button.scr-strip__item', { type: 'button', role: 'tab', 'aria-selected': String(selected === id), 'data-anchor': 'specialists.' + id, class: selected === id ? 'is-active' : '' },
            Portrait(id, 56), h('span.scr-strip__name', null, t('speaker.' + id)));
          onTap(b, () => { selected = id; picking = false; s.refresh(); }, { sfx: 'ui.tab' });
          strip.append(b);
        }
      });

      const detail = h('div.scr-spec');
      let ds = s.child();
      s.bind(() => {
        if (!selected) return '';
        const sp = q().narrative.specialist(selected);
        return `${selected}|${sp.state.level}|${sp.state.faehrte}|${sp.state.status ?? ''}|${JSON.stringify(sp.state.at)}|${sp.available ? 1 : 0}|${picking ? 1 : 0}|${v().state.buildings.list.length}`;
      }, (key) => {
        ds.dispose();
        ds = s.child();
        detail.replaceChildren();
        if (!key || !selected) { detail.append(h('p.scr-empty', null, t('scr.spec.none'))); return; }
        const id = selected;
        const sp = q().narrative.specialist(id);
        const xp = h('div.scr-spec__xp', null,
          h('span', null, t('unit.level', { n: sp.state.level })),
          Meter(ds, { value: () => xpShare(q().narrative.specialist(id).state.xp, q().narrative.specialist(id).xpNext), tone: () => 'amber' }),
          h('span.scr-hint', null, t('scr.spec.xp', { n: fmtNum(Math.floor(sp.state.xp)), next: fmtNum(Math.ceil(sp.xpNext)) })));
        const skills = h('div.scr-skills', { role: 'list' }, SKILL_IDS.map((sk) => h('div.scr-skill', { role: 'listitem' },
          h('span.scr-skill__name', null, t('scr.skill.' + sk)),
          h('span.scr-skill__pips', { 'aria-label': t('scr.spec.skillValue', { n: sp.def.skills[sk] }) }, skillPips(sp.def.skills[sk]).map((on) => h('span.scr-pip', { class: on ? 'is-on' : '' }))),
          h('b.scr-skill__val', null, String(sp.def.skills[sk])))));
        const steps = faehrteSteps(sp.state.faehrte).map((done, i) => h('li.scr-faehrte__step', { 'data-done': done ? '1' : '0' }, Icon(done ? 'check' : 'lock', 16), h('span', null, done ? t('spec.' + id + '.faehrte.' + (i + 1)) : t('scr.wachbuch.voice.open'))));
        const at = sp.state.at;
        const where = h('div.scr-spec__where', null, Icon(at?.k === 'expedition' ? 's-route' : at?.k === 'building' ? 'build' : sp.state.status ? 'alert' : 's-person', 18), h('span', null, whereText(id)));
        const actions = h('div.scr-spec__actions');
        if (at?.k === 'building') {
          const b = v().state.buildings.list.find((x) => x.id === at.id);
          if (b) actions.append(Button(ds, { label: t('btn.show'), icon: 's-pin', kind: 'ghost', onTap: () => { ui.close('specialists'); ui.focus({ k: 'cell', x: b.x, y: b.y }); ui.deps.render.select({ k: 'building', id: b.id }); } }));
          actions.append(Button(ds, { label: t('scr.spec.recall'), icon: 's-back', kind: 'ghost', anchor: 'specialists.unassign', onTap: () => { run(ui, { type: 'specialist/assign', id, building: null }); } }));
        }
        if (at?.k !== 'expedition') actions.append(Button(ds, { label: t(at?.k === 'building' ? 'scr.spec.move' : 'scr.spec.assign'), icon: 'build', kind: at ? 'ghost' : 'primary', anchor: 'specialists.assign', onTap: () => { picking = !picking; s.refresh(); } }));
        const picker = picking ? candidates(ds, id) : null;
        detail.append(
          h('header.scr-spec__head', null, Portrait(id, 96), h('div', null,
            h('h2.scr-spec__name', null, t('spec.' + id + '.name')),
            h('div.scr-spec__role', null, t('spec.' + id + '.role')),
            xp,
            sp.state.status ? pill('alert', t('scr.status.' + sp.state.status), 'warn') : '')),
          h('blockquote.scr-voice__quote', null, t('spec.' + id + '.quote')),
          section(t('scr.spec.where'), where, actions, picker ?? ''),
          section(t('scr.spec.skills'), skills),
          section(t('scr.spec.lead'), h('p.scr-p', null, t('spec.' + id + '.lead')), h('p.scr-hint', null, t('scr.spec.leadScale', { n: fmtNum(3 * Math.max(0, sp.state.level - 1)) }))),
          section(t('scr.spec.talent') + ' · ' + t('scr.talent.' + sp.def.expeditionTalent), h('p.scr-p', null, t('spec.' + id + '.talent'))),
          section(t('scr.wachbuch.faehrte', { n: sp.state.faehrte }), h('ol.scr-faehrte__steps', null, steps)),
          section(t('scr.spec.bio'), h('p.scr-p', null, t('spec.' + id + '.bio'))));
        ds.refresh();
      });

      /** Buildings this person may lead: the sim answers for each one (the lead rules live there). */
      function candidates(cs: Scope, id: SpecialistId): HTMLElement {
        const list = v().state.buildings.list.filter((b) => (b.state === 'active' || b.state === 'paused' || b.state === 'upgrading') && game.can({ type: 'specialist/assign', id, building: b.id }).ok);
        if (list.length === 0) return h('p.scr-note', { 'data-tone': 'info' }, Icon('alert', 16), h('span', null, t('scr.spec.noCandidates')));
        const leaders = new Map<number, SpecialistId>();
        for (const other of SPECIALIST_IDS) { const at = v().state.specialists[other]?.at; if (at?.k === 'building') leaders.set(at.id, other); }
        list.sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id);
        return h('div.scr-pick', { role: 'list' }, list.slice(0, 40).map((b) => {
          const eff = q().economy.building(b.id);
          const other = leaders.get(b.id);
          const btn = h('button.scr-pick__item', { type: 'button', role: 'listitem', 'data-anchor': 'specialists.pick.' + b.id },
            Icon('build', 18),
            h('span.scr-pick__text', null, h('b', null, t('building.' + b.type + '.name')),
              h('span', null, [t('unit.level', { n: b.level }), eff ? t('unit.percent', { n: Math.round(eff.efficiency * 100) }) : '', other ? t('scr.spec.ledBy', { name: t('speaker.' + other) }) : ''].filter((x) => x).join(' · '))));
          onTap(btn, () => { if (run(ui, { type: 'specialist/assign', id, building: b.id }).ok) { picking = false; ui.toast(t('scr.spec.assigned', { name: t('speaker.' + id), building: t('building.' + b.type + '.name') }), { kind: 'good', icon: 's-person' }); s.refresh(); } }, { sfx: 'ui.confirm' });
          return btn;
        }));
      }

      const body = h('div.scr-specs', null, strip, detail);
      const kicker = (): string => t('scr.spec.kicker', { n: joined().length, total: SPECIALIST_IDS.length });
      return { el: frame(ui, s, { id: 'specialists', title: t('scr.specialists.title'), kicker }, body), scope: s };
    },
  });
}
