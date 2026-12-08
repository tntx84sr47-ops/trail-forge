/**
 * S-3f80030 — a short «your aim improved» line each time the active member gains a marksman rank (ITEMS skills.ts,
 * RANGED-1 R4: the rank feeds `masteryOf`, so the sling cone narrows, the perfect window grows and the bow draws faster).
 * RU «Прицел стал точнее (меткость 2/5): праща бьёт кучнее, лук натягивается быстрее» / EN "Your aim improved
 * (marksman 2/5): tighter sling throws, faster bow draw"; at 5/5 it says practice does the rest. S-210427c: with the
 * sling or the bow in hand, only that tool is named.
 * The rank is learned in the skills panel, so the line waits until no panel is open and the banner is free. Switching
 * member, a respec (rank down) or the first frame only take the new rank as the baseline: no line. Every mode (aim is
 * not violence). Pure (no three.js, no DOM): boss-render passes the rank, `say` and whether the banner is busy.
 */
import type { GameState } from '../../../shared/types.ts';

export const aimRankStats = { shown: 0, last: '' };

/** S-210427c: with the sling or the bow in hand, the line names that tool only; with anything else, both. */
export function aimRankLine(rank: number, ru: boolean, tool: string | null = null): string {
  if (rank >= 5) return ru ? 'Лучший прицел (меткость 5/5)! Дальше точнее сделает только практика' : 'Your best aim (marksman 5/5)! Only practice makes it sharper now';
  const what = tool === 'sling' ? (ru ? 'праща бьёт кучнее' : 'tighter sling throws')
    : tool === 'bow' ? (ru ? 'лук натягивается быстрее' : 'faster bow draw')
    : ru ? 'праща бьёт кучнее, лук натягивается быстрее' : 'tighter sling throws, faster bow draw';
  return ru ? `Прицел стал точнее (меткость ${rank}/5): ${what}` : `Your aim improved (marksman ${rank}/5): ${what}`;
}

export class AimRankTip {
  private who = '';
  private rank = -1;
  private pending = 0;

  /** Every frame. `rank`: the active member's marksman rank 0..5 (rangedRank). Returns the line said, if any. */
  tick(state: Pick<GameState, 'activeId' | 'panel'> & Partial<Pick<GameState, 'hotbar' | 'hotbarIndex'>>, rank: number, ru: boolean, say: (text: string, sec: number) => void, blocked: boolean): string | null {
    if (state.activeId !== this.who || this.rank < 0 || rank < this.rank) {
      this.who = state.activeId;
      this.rank = rank;
      this.pending = 0;
      return null;
    }
    if (rank > this.rank) { this.rank = rank; this.pending = rank; }
    if (!this.pending || blocked || state.panel) return null;
    const line = aimRankLine(this.pending, ru, state.hotbar?.[state.hotbarIndex ?? 0] ?? null); // the tool in hand when said
    this.pending = 0;
    aimRankStats.shown++;
    aimRankStats.last = line;
    say(line, 4);
    return line;
  }
}
