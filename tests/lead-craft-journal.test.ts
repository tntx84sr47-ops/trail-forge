/** LEAD CRAFT-2 §6.2 crafting journal: first craft per member per thing, first Legendary, survives a market rebuild, real craft hook. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { craftJournal, journalCraft, journalCrafted, JOURNAL_MAX } from '../shared/craft-journal.ts';
import { ensureMarket } from '../shared/market.ts';
import { ledger } from '../shared/invariants.ts';
import type { GameEvent } from '../shared/types.ts';

function room() {
  const r = new RoomSim({ seed: 21 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  return { r, s: r.game.state };
}

describe('craft journal', () => {
  it('the first craft is kept and never overwritten; each member has their own journal', () => {
    const { s } = room();
    const ev: GameEvent[] = [];
    s.simTime = 100;
    expect(journalCraft(s, ev, 'dad', 'rope').first).toBe(true);
    s.simTime = 500;
    expect(journalCraft(s, ev, 'dad', 'rope').first).toBe(false);
    expect(journalCraft(s, ev, 'kid', 'rope').first).toBe(true);
    expect(craftJournal(s, 'dad').rows).toEqual([{ item: 'rope', t: 100 }]);
    expect(craftJournal(s, 'kid').rows).toEqual([{ item: 'rope', t: 500 }]);
    expect(ev).toEqual([]); // no toast for an ordinary first
  });
  it('the first Legendary is remembered once and gets one toast', () => {
    const { s } = room();
    const ev: GameEvent[] = [];
    journalCraft(s, ev, 'dad', 'axe', 2);
    expect(craftJournal(s, 'dad').legendary).toBeNull();
    s.simTime = 900;
    expect(journalCraft(s, ev, 'dad', 'axe', 4).legendary).toBe(true);
    expect(journalCraft(s, ev, 'dad', 'axe', 4).legendary).toBe(false);
    expect(craftJournal(s, 'dad').legendary).toEqual({ item: 'axe', t: 900 });
    expect(ev.filter((e) => e.type === 'toast')).toHaveLength(1);
  });
  it('reads the grade from the craft toast, ignores someone else\'s item, is bounded and tolerates junk', () => {
    const { s } = room();
    const ev: GameEvent[] = [{ type: 'toast', key: 'toast.crafted_grade', args: { item: 'bow', grade: 4 } }];
    journalCrafted(s, ev, 'dad', 'sling');
    expect(craftJournal(s, 'dad').legendary).toBeNull();
    journalCrafted(s, ev, 'dad', 'bow');
    expect(craftJournal(s, 'dad').legendary?.item).toBe('bow');
    for (let i = 0; i < JOURNAL_MAX + 50; i++) journalCraft(s, [], 'dad', 'x' + i);
    expect(craftJournal(s, 'dad').rows.length).toBeLessThanOrEqual(JOURNAL_MAX);
    expect(journalCraft(s, [], 'dad', 5 as unknown as string).first).toBe(false);
  });
  it('survives a market rebuild and changes no coins or items', () => {
    const { s } = room();
    const before = JSON.stringify(ledger(s));
    journalCraft(s, [], 'dad', 'rope');
    ensureMarket(s);
    expect(craftJournal(s, 'dad').rows.map((x) => x.item)).toEqual(['rope']);
    expect(JSON.stringify(ledger(s))).toBe(before);
  });
  it('a real craft writes it (and the same craft again changes nothing)', () => {
    const { r, s } = room();
    const bump = (id: string, n: number) => {
      const row = s.inventory.find((i) => i.id === id);
      if (row) row.qty += n;
      else s.inventory.push({ id, qty: n } as never);
    };
    for (const id of ['log', 'wood', 'stone', 'fiber']) bump(id, 40);
    r.game.command({ type: 'craft', recipeId: 'craft_plank' });
    const first = craftJournal(s, s.activeId).rows;
    expect(first.map((x) => x.item)).toContain('plank');
    const t0 = first.find((x) => x.item === 'plank')!.t;
    s.simTime += 300;
    r.game.command({ type: 'craft', recipeId: 'craft_plank' });
    expect(craftJournal(s, s.activeId).rows.find((x) => x.item === 'plank')!.t).toBe(t0);
  });
});
