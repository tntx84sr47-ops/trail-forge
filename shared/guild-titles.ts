/**
 * LEAD G-1 (docs/design/GUILD-ECONOMY-1.md) — the career ladder is a NAME for the I8 profession ranks (0..5).
 * Pure and read-only: no state, no save change, no new XP. Owner decision 2026-12-08: anyone learns everything (no calling
 * choice), so the title is just the rank; the member's headline title is their highest profession.
 */
import { PROFESSIONS, profRank, type Profession } from './professions.ts';
import type { GameState } from './types.ts';

/** i18n key suffix of the title at a profession rank: novice, apprentice, journeyman, expert, master, grandmaster. */
export const RANK_TITLES = ['novice', 'apprentice', 'journeyman', 'expert', 'master', 'grandmaster'] as const;
export type RankTitle = (typeof RANK_TITLES)[number];

export const rankTitle = (rank: number): RankTitle => RANK_TITLES[Math.max(0, Math.min(RANK_TITLES.length - 1, Math.floor(rank) || 0))]!;

/** The member's headline title: the highest profession rank (first in PROFESSIONS order wins a tie); null while nothing is learned yet. */
export function headlineTitle(state: GameState, id: string = state.player.id): { prof: Profession; rank: number; title: RankTitle } | null {
  let best: { prof: Profession; rank: number } | null = null;
  for (const p of PROFESSIONS) {
    const rank = profRank(state, p, id);
    if (rank > 0 && (!best || rank > best.rank)) best = { prof: p, rank };
  }
  return best ? { ...best, title: rankTitle(best.rank) } : null;
}
