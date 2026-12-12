/**
 * ITEMS I-H6: the "tool broken" toast is rate-limited per room member. In a room every member ticks on the same state
 * (withPlayer swaps the member's slice in and sets activeId), so a single shared time let the father's broken axe silence
 * the child's toast for 8 s. Audit of the other module-level runtimes keyed on the world state: travellers.rumourKept and
 * the horse ticks run on the host only, collapse-rules.warnFloating is about the world's buildings, unstick / warm-pool key
 * on the member's own player object — only this one (and itemsTick, fixed in I-H5) was per world by mistake.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { toolCycle } from '../shared/repair.ts';
import type { GameEvent, InvStack } from '../shared/types.ts';

const toasts = (ev: GameEvent[]) => ev.filter((e) => e.type === 'toast').map((e) => (e as { key: string }).key);

describe('I-H6: broken-tool toast per member', () => {
  it("one member's broken axe does not silence another member's toast; each member still gets at most one per 8 s", () => {
    const g = createGame({ seed: 5 });
    const s = g.state;
    s.familyMode = false;
    const broken = (uid: string): InvStack => ({ id: 'axe', qty: 1, g: 0, dur: 0, uid, eq: 1 } as InvStack);
    const as = (id: string, uid: string) => {
      s.activeId = id;
      s.inventory = [broken(uid)];
      const ev: GameEvent[] = [];
      expect(toolCycle(s, 'axe', ev)).toEqual({ speed: 0, yield: 0 });
      return toasts(ev);
    };
    expect(as('dad', 'd1')).toEqual(['toast.tool_broken']);
    expect(as('kid', 'k1')).toEqual(['toast.tool_broken']); // was [] — silenced by dad's toast
    expect(as('dad', 'd1')).toEqual([]); // same member, same 8 s: no spam
    s.simTime += 9;
    expect(as('dad', 'd1')).toEqual(['toast.tool_broken']);
  });
});
