// sim-narrative: expeditions, specialists, story (ARCHITECTURE 12.4). The one export is the system object; everything else is private to this directory.
import type { Modifier, NarrativeQueries, SimContext, SimSystem } from '../../core';
import { claimsItself, expeditionCommands, onReturned, stepExpeditions } from './expeditions';
import { makeQueries } from './queries';
import { rt } from './rt';
import { assignCommand, collectSpecialistMods, onBuildingRemoved, tickSpecialists } from './specialists';
import { applyStoryEffect, createStory, storyCommands, tickStory } from './story';

const DIRECTOR_EVERY = 4;                           // the story director and the specialists run once per second

/** Legacy perks, sworn Eide and the epilogue of the chosen ending: an ending transforms the rules, it never switches them off.
 *  CONTRACT-GAP: 5.3 also names "story flags" as a modifier source, but no content def maps a flag to modifiers; none are contributed. */
function collectStoryMods(ctx: SimContext, out: Modifier[]): void {
  const { state, content } = ctx;
  for (const perk of content.legacyPerks) if (state.legacy.perks.includes(perk.id)) for (const m of perk.mods) out.push(m);
  for (const eid of content.eide) if (state.legacy.eide.includes(eid.id)) for (const m of eid.mods) out.push(m);
  const ending = state.story.ending;
  if (ending) for (const m of content.endings[ending].epilogue.mods) out.push(m);
}

export const narrativeSystem: SimSystem<NarrativeQueries> = {
  id: 'narrative',
  queries: makeQueries,
  create: createStory,
  rebuild(ctx) {
    const story = ctx.state.story;
    rt(ctx).team = null;
    story.unread = story.echos.reduce((n, e) => n + (e.read ? 0 : 1), 0);
  },
  tick(ctx) {
    stepExpeditions(ctx);
    if (ctx.tick % DIRECTOR_EVERY !== 0) return;
    tickSpecialists(ctx);
    tickStory(ctx);
  },
  onEvent(ctx, ev) {
    switch (ev.type) {
      case 'effect': applyStoryEffect(ctx, ev.effect); break;
      case 'expedition/returned': onReturned(ctx, ev.id); break;   // after the kernel counted it: a Vorgabe unpacks by itself
      case 'building/removed': rt(ctx).team = null; onBuildingRemoved(ctx, ev.id); break;
      case 'building/placed': case 'building/completed': case 'building/converted': case 'building/paused': case 'mods/changed': case 'game/loaded':
        rt(ctx).team = null;
        break;
      default: break;
    }
  },
  commands: { ...expeditionCommands, 'specialist/assign': assignCommand, ...storyCommands },
  collectModifiers(ctx, out) {
    collectSpecialistMods(ctx, out);
    collectStoryMods(ctx, out);
  },
  /** Nothing to shift (17.2): every due expedition runs arrival and return here, in order; the summary counts what waits and what a Vorgabe unpacks.
   *  CONTRACT-GAP: 17.2 counts only reports with undecided events; a team that is home under »selbst« with nothing open waits for its claim just the same and is counted too; only a return inside the jump counts as unpacked. */
  offline(ctx, _info, summary) {
    const active = ctx.state.expeditions.active;
    const homeBefore = new Set<number>();
    for (const exp of active) if (exp.phase === 'returned') homeBefore.add(exp.id);
    stepExpeditions(ctx);
    for (const exp of active) {
      if (exp.phase !== 'returned') continue;
      // only a return inside this jump unpacks by itself; a team that was already home (e.g. after a personal event) waits for its claim
      if (!homeBefore.has(exp.id) && claimsItself(exp)) summary.expeditionsClaimed += 1;
      else summary.reportsWaiting += 1;
    }
  },
};
