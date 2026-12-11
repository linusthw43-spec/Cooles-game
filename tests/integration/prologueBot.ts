// The prologue bot (ARCHITECTURE 19, GAME_DESIGN 18): follows only the tutorial goals with real systems and real content,
// acting once per game second like a quick player. prologue.test.ts checks its run; other suites use it to build a city.
import type { BuildingId, Sim, SimEvent } from '../../src/core';
import { affordable, beacon, newSim, placeNear, rings, tendExpeditions } from './harness';

const BUILD_STEPS: Partial<Record<string, BuildingId>> = {
  halde: 'bergungshof', quartier: 'notquartier', wasser: 'kondensator', nahrung: 'hydrokultur', segel: 'solarsegel', speicher: 'speicherbank', posten: 'kundschafterposten',
};

export interface PrologueRun {
  sim: Sim; done: boolean; ticks: number; echoTick: number | null; launchTick: number | null; maxWaitSec: number; waitStep: string;
  rueckzug: boolean; lightShortage: boolean; clockHeldUntil: string | null; funkenEarned: number; steps: [string, number][];
}

/** Plays the prologue to its end (or `limitMin` minutes). */
export function playPrologue(seed: number, limitMin = 40): PrologueRun {
  const sim = newSim(seed);
  const run: PrologueRun = { sim, done: false, ticks: 0, echoTick: null, launchTick: null, maxWaitSec: 0, waitStep: '', rueckzug: false, lightShortage: false, clockHeldUntil: null, funkenEarned: 0, steps: [] };
  const home = beacon(sim);
  let lastStep = '';
  let waitingSince = 0;
  let lastDay = sim.clock.tickInDay;
  for (let sec = 0; sec < limitMin * 60; sec++) {
    const tut = sim.state.story.tutorial;
    if (tut.done || tut.step === null) { run.done = true; break; }
    const step = tut.step;
    if (step !== lastStep) { run.steps.push([step, sim.state.time.tick]); lastStep = step; waitingSince = sec; }
    let progressed = act(sim, step, home);
    if (!progressed && BUILD_STEPS[step] === undefined && step !== 'dach') waitingSince = sec;   // only build steps can wait for resources
    if (progressed) waitingSince = sec;
    if (sec - waitingSince > run.maxWaitSec) { run.maxWaitSec = sec - waitingSince; run.waitStep = step; }
    tendExpeditions(sim);
    sim.advance(4);
    for (const ev of sim.drainEvents() as SimEvent[]) {
      if (ev.type === 'light/shortage' && ev.active) run.lightShortage = true;
      if (ev.type === 'funken/gained') run.funkenEarned += ev.n;
    }
    if (sim.q.economy.zuversicht().band === 'rueckzug') run.rueckzug = true;
    if (run.echoTick === null && sim.state.story.echos.length > 0) run.echoTick = sim.state.time.tick;
    if (run.launchTick === null && (sim.state.stats.expeditionsLaunched ?? 0) > 0) run.launchTick = sim.state.time.tick;
    // the day clock must stand still until the Speicherbank step released it
    if (run.clockHeldUntil === null && sim.clock.tickInDay !== lastDay) run.clockHeldUntil = sim.state.story.tutorial.step ?? 'done';
    lastDay = sim.clock.tickInDay;
  }
  run.ticks = sim.state.time.tick;
  return run;
}

/** One player action for the current step; true when it changed something (or the step needs no resources). */
function act(sim: Sim, step: string, home: { x: number; y: number }): boolean {
  switch (step) {
    case 'farbe':
      sim.dispatch({ type: 'style/accent', accent: 2 });
      return sim.dispatch({ type: 'ui/note', id: 'accent_chosen' }).ok;
    case 'kamera':
      return sim.dispatch({ type: 'ui/note', id: 'camera_moved' }).ok;
    case 'truemmer': {
      for (const c of rings(home.x, home.y, 12)) {
        if (sim.q.city.rubbleAt(c.x, c.y) && sim.q.light.levelAt(c.x, c.y) > 0 && sim.dispatch({ type: 'rubble/clear', x: c.x, y: c.y }).ok) return true;
      }
      return false;
    }
    case 'mast': {
      const echo = sim.state.pickups.list.find((p) => p.kind === 'echo' && sim.content.echos.find((e) => e.id === p.echo)?.citySite === 'start');
      const at = echo ?? home;
      if (sim.state.buildings.list.some((b) => b.type === 'lichtmast')) return true;
      return affordable(sim, 'lichtmast') && placeNear(sim, 'lichtmast', at.x, at.y, 24) !== null;
    }
    case 'echo': {
      const echo = sim.state.pickups.list.find((p) => p.kind === 'echo' && sim.q.light.exploredAt(p.x, p.y));
      return !!echo && sim.dispatch({ type: 'pickup/collect', id: echo.id }).ok;
    }
    case 'aufbruch':
    case 'bericht': {
      if (sim.state.expeditions.active.length > 0 || sim.state.expeditions.nodes.n1_apotheke?.cleared) return true;
      const base = { type: 'expedition/launch', node: 'n1_apotheke', crew: 0, supply: 'normal', policy: 'ausgewogen' } as const;
      return sim.dispatch({ ...base, leader: 'ilka' }).ok || sim.dispatch({ ...base, leader: null }).ok;
    }
    case 'name':
      sim.dispatch({ type: 'game/name', name: 'Neuhafen' });
      return sim.dispatch({ type: 'ui/note', id: 'city_named' }).ok;
    case 'nacht':
      return true;
    case 'ruine': {
      if (Object.values(sim.state.ruins).some((r) => r.s === 'queued' || r.s === 'salvaging' || r.s === 'preserving')) return true;
      const ruins = sim.derived.world.ruins.filter((r) => !r.landmark && sim.state.ruins[r.id]?.s !== 'gone');
      ruins.sort((a, b) => Math.hypot(a.rect.x - home.x, a.rect.y - home.y) - Math.hypot(b.rect.x - home.x, b.rect.y - home.y));
      for (const r of ruins) if (sim.dispatch({ type: 'ruin/salvage', ruin: r.id }).ok) return true;
      return false;
    }
    case 'dach': {
      const h = sim.q.economy.housing();
      const pending = sim.state.buildings.list.filter((b) => b.type === 'notquartier' && b.state !== 'active').length;
      if (h.capacity + pending * 4 >= 12) return true;
      return affordable(sim, 'notquartier') && placeNear(sim, 'notquartier', home.x, home.y) !== null;
    }
    default: {
      const b = BUILD_STEPS[step];
      if (!b) return true;
      if (sim.state.buildings.list.some((x) => x.type === b)) return true;
      if (!affordable(sim, b)) return false;
      if (b === 'bergungshof') {
        const halde = sim.derived.world.deposits.find((d) => d.kind === 'schrotthalde');
        return !!halde && placeNear(sim, b, halde.rect.x, halde.rect.y, 6) !== null;
      }
      return placeNear(sim, b, home.x, home.y) !== null;
    }
  }
}

