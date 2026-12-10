import { describe, expect, it } from 'vitest';
import { makeTestContent } from '../fixtures';
import { home, lab, launch } from './lab';

describe('specialists', () => {
  it('join once, with an event and the counter; unknown before', () => {
    const l = lab();
    expect(l.q.specialist('ilka')).toMatchObject({ joined: false, available: false, xpNext: 0, state: { level: 1, at: null } });
    l.events();
    l.fx({ k: 'specialist', id: 'ilka' }, { k: 'specialist', id: 'ilka' });
    expect(l.eventsOf('specialist/joined')).toEqual([{ type: 'specialist/joined', id: 'ilka' }]);
    expect(l.q.specialist('ilka')).toMatchObject({ joined: true, available: true, xpNext: 100, def: { id: 'ilka' } });
    expect(l.sim.state.stats.specialistsJoined).toBe(1);
  });

  it('specialist/assign: success and every rejection', () => {
    const l = lab();
    const mast = l.place('lichtmast');
    const werk = l.place('werkstatt');
    const cmd = { type: 'specialist/assign', id: 'ilka', building: mast } as const;
    expect(l.reason(cmd)).toBe('locked');
    l.fx({ k: 'unlockFeature', id: 'specialists' });
    expect(l.reason(cmd)).toBe('not_found');
    l.fx({ k: 'specialist', id: 'ilka' }, { k: 'specialist', id: 'yaro' });
    expect(l.reason({ ...cmd, building: null })).toBe('nothing');
    expect(l.reason({ ...cmd, building: 9999 })).toBe('not_found');
    expect(l.reason({ ...cmd, building: werk })).toBe('invalid');               // Ilka leads light and energy
    l.state.specialists.ilka!.status = 'verletzt';
    l.state.specialists.ilka!.statusUntil = l.sim.state.time.tick + 8;
    expect(l.reason(cmd)).toBe('busy');
    l.seconds(2);
    l.state.specialists.ilka!.restUntil = l.sim.state.time.tick + 8;
    expect(l.reason(cmd)).toBe('cooldown');
    l.seconds(2);
    l.events();
    l.ok(cmd);
    expect(l.sim.state.specialists.ilka!.at).toEqual({ k: 'building', id: mast });
    expect(l.eventsOf('specialist/assigned')).toEqual([{ type: 'specialist/assigned', id: 'ilka' }]);
    expect(l.reason(cmd)).toBe('nothing');
    expect(l.q.specialist('ilka').available).toBe(false);
    expect(l.ctx.req({ k: 'specialistAt', id: 'ilka', building: 'lichtmast' })).toBe(true);
    l.ok({ type: 'specialist/assign', id: 'yaro', building: werk });
    const werk2 = l.place('werkstatt');
    l.ok({ type: 'specialist/assign', id: 'yaro', building: werk2 });           // moving on is one step
    l.state.specialists.tome = { level: 1, xp: 0, at: null, status: null, statusUntil: 0, restUntil: 0, faehrte: 0 };
    expect(l.reason({ type: 'specialist/assign', id: 'tome', building: werk2 })).toBe('occupied');
    l.ok({ ...cmd, building: null });
    expect(l.sim.state.specialists.ilka!.at).toBeNull();
    const id = launch(l, 'n1_apotheke', { leader: 'ilka' });
    expect(l.reason(cmd)).toBe('leader_busy');
    expect(l.reason({ ...cmd, building: null })).toBe('leader_busy');
    home(l, id);
  });

  it('lead modifiers apply to the led building and grow 3 % per level; passives leave with an expedition', () => {
    const l = lab();
    l.fx({ k: 'unlockFeature', id: 'specialists' }, { k: 'specialist', id: 'ilka' });
    const mast = l.place('lichtmast');
    const other = l.place('lichtmast');
    const draw = (id: number): number => l.ctx.stat('lightDraw', 100, { building: 'lichtmast', instance: id });
    expect(l.ctx.stat('buildTime', 100)).toBeCloseTo(95);                       // passive while in the city
    expect(draw(mast)).toBe(100);
    l.ok({ type: 'specialist/assign', id: 'ilka', building: mast });
    expect(draw(mast)).toBeCloseTo(95);
    expect(draw(other)).toBe(100);
    l.state.specialists.ilka!.level = 5;
    l.setMods([]);                                                              // any rebuild of the index picks the level up
    expect(draw(mast)).toBeCloseTo(100 * (1 - 0.05 * 1.12));
    l.ok({ type: 'build/pause', id: mast, paused: true });
    l.setMods([]);
    expect(draw(mast)).toBe(100);                                               // a paused building is not led
    l.ok({ type: 'build/pause', id: mast, paused: false });
    const beacon = l.sim.state.buildings.list.find((b) => b.type === 'leuchtfeuer')!.id;
    expect(l.ctx.stat('lightRadius', 0, { building: 'leuchtfeuer' })).toBe(0);
    l.ok({ type: 'specialist/assign', id: 'ilka', building: beacon });
    expect(l.ctx.stat('lightRadius', 0, { building: 'leuchtfeuer' })).toBe(1);  // onLeuchtfeuer
    expect(draw(mast)).toBe(100);
    l.ok({ type: 'specialist/assign', id: 'ilka', building: null });
    launch(l, 'n1_apotheke', { leader: 'ilka' });
    expect(l.ctx.stat('buildTime', 100)).toBe(100);
  });

  it('a demolished building loses its lead', () => {
    const l = lab();
    l.fx({ k: 'unlockFeature', id: 'specialists' }, { k: 'specialist', id: 'ilka' });
    const mast = l.place('lichtmast');
    l.ok({ type: 'specialist/assign', id: 'ilka', building: mast });
    l.events();
    l.ok({ type: 'build/demolish', id: mast });
    expect(l.sim.state.specialists.ilka!.at).toBeNull();
    expect(l.eventsOf('specialist/assigned').length).toBe(1);
  });

  it('XP: 1 per minute of leading, per expedition by tier and passed checks, x stat(specialistXp); levels up to 10', () => {
    const c = makeTestContent();
    c.balance.expedition.clamp = [100, 100];
    const l = lab({ content: c });
    l.fx({ k: 'unlockFeature', id: 'specialists' }, { k: 'specialist', id: 'ilka' }, { k: 'specialist', id: 'yaro' });
    const mast = l.place('lichtmast');
    l.ok({ type: 'specialist/assign', id: 'ilka', building: mast });
    l.minutes(3);
    expect(l.sim.state.specialists.ilka!.xp).toBe(3);
    l.setMods([{ stat: 'specialistXp', op: 'mul', value: 0.25 }]);
    const id = launch(l, 'n1_apotheke', { leader: 'yaro' });
    home(l, id);
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    l.events();
    l.ok({ type: 'expedition/claim', id });
    expect(l.sim.state.specialists.yaro!.xp).toBeCloseTo((20 + 10 + 5) * 1.25);
    expect(l.q.specialist('yaro').xpNext).toBe(100);
    l.state.specialists.yaro!.xp = 99;
    l.ok({ type: 'specialist/assign', id: 'yaro', building: l.place('werkstatt') });
    l.minutes(1);
    expect(l.sim.state.specialists.yaro).toMatchObject({ level: 2 });
    expect(l.sim.state.specialists.yaro!.xp).toBeCloseTo(0.25);
    expect(l.eventsOf('specialist/levelUp')).toEqual([{ type: 'specialist/levelUp', id: 'yaro', level: 2 }]);
    expect(l.q.specialist('yaro').xpNext).toBe(Math.round(100 * Math.pow(2, 1.5)));
    l.state.specialists.yaro!.level = 9;
    l.state.specialists.yaro!.xp = 1e6;
    l.minutes(1);
    expect(l.sim.state.specialists.yaro).toMatchObject({ level: 10, xp: 0 });
    expect(l.q.specialist('yaro').xpNext).toBe(0);
  });

  it('a Faehrte advances when its step holds: flag mirror, rewards, event; the third step changes the stance', () => {
    const l = lab();
    l.events();
    l.fx({ k: 'specialist', id: 'odile' });
    l.seconds(1);
    expect(l.sim.state.specialists.odile!.faehrte).toBe(1);
    expect(l.sim.state.flags.faehrte_odile).toBe(1);
    expect(l.sim.state.res.wissen).toBe(10);
    expect(l.q.assembly().speakers).toEqual([{ id: 'odile', stance: 'zwielicht', lines: ['Odile spricht für Zwielicht.', 'Odile spricht für Zwielicht.'] }]);
    l.flag('faehrte_test_odile', 2);
    l.seconds(1);
    expect(l.sim.state.specialists.odile!.faehrte).toBe(2);                     // one step per second
    expect(l.sim.state.story.echos).toEqual([{ k: 'echo', id: 'P-I1', read: false }]);
    l.seconds(1);
    expect(l.sim.state.specialists.odile!.faehrte).toBe(3);
    expect(l.sim.state.flags.faehrte_odile).toBe(3);
    expect(l.sim.state.codex.andenken).toEqual(['tasse']);
    expect(l.eventsOf('specialist/faehrte').map((e) => e.step)).toEqual([1, 2, 3]);
    expect(l.sim.state.stats.faehrtenDone).toBe(1);
    expect(l.q.assembly().speakers[0]!.stance).toBe('waechter');
    l.seconds(3);
    expect(l.eventsOf('specialist/faehrte').length).toBe(3);
  });
});
