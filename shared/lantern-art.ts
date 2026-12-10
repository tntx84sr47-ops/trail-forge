import type { GameState } from './types.ts';

/** LEAD ART-INT-3 — which kit lantern stands at which story lantern site, and when it is lit (pure; the client draws it in render/world2/lantern-art-live.ts). */
export const LANTERN_MODEL: Record<string, 'lake' | 'forest' | 'meadow' | 'ridge' | 'lighthouse'> = {
  lake: 'lake', forest: 'forest', meadow: 'meadow', mountain: 'ridge', surf: 'lighthouse',
};
/** The world flag the quest sets when the lantern is lit (data/quests.json world_once / reward.flags). */
export const litFlag = (id: string): string => `unlock:${id}_lantern`;
export const isLit = (state: Pick<GameState, 'quests'>, id: string): boolean => !!state.quests?.flags?.[litFlag(id)];
