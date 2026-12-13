/**
 * ITEMS C2-8 (docs/design/CRAFT-2.md item 8) — the maker's mark. A durable item keeps who made it (`by`, written when it is crafted,
 * looted or refit); the card shows «Made by Jacqueline · Expert · Tailor». The rank is the maker's CURRENT rank in the craft that
 * makes this item (the stored mark has no history). Pure and read-only: no save change.
 */
import { RECIPES } from './data.ts';
import { craftProf, profRank, type Profession } from './professions.ts';
import { rankTitle, type RankTitle } from './guild-titles.ts';
import type { GameState, InvStack } from './types.ts';

export interface MakerMark {
  /** member id as stored */
  by: string;
  /** false when the maker is not a member of this world (a stored id from elsewhere): show the id as is */
  member: boolean;
  prof?: Profession;
  /** 0..5; title is set from rank 1 up (a novice has no title worth printing) */
  rank: number;
  title?: RankTitle;
  /** I-H14: bought at this village's market (the mark is `v:<villageId>`), not made by anyone in the family */
  village?: string;
}

export function makerMark(state: GameState, row: Pick<InvStack, 'id' | 'by'>): MakerMark | null {
  if (!row.by) return null;
  if (row.by.startsWith('v:')) return { by: row.by, member: false, rank: 0, village: row.by.slice(2) }; // I-H14 bought
  const member = !!state.players?.[row.by];
  const prof = craftProf(RECIPES.find((r) => r.output === row.id));
  const rank = member && prof ? profRank(state, prof, row.by) : 0;
  return { by: row.by, member, ...(prof ? { prof } : {}), rank, ...(rank > 0 ? { title: rankTitle(rank) } : {}) };
}
