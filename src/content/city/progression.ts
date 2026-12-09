// content-city data file (foundation stub: re-exports the placeholder data of ./_stub).
import type { AchievementDef, DifficultyId, Modifier, RankRewardDef } from '../../core';
import { stub } from './_stubData';

export const ranks: RankRewardDef[] = stub.ranks;
export const achievements: AchievementDef[] = stub.achievements;
export const difficulties: Record<DifficultyId, { mods: Modifier[] }> = stub.difficulties;
