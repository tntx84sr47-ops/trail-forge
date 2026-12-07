import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { compareRow, compareWear, upgrades, upgradesBySlot } from '../shared/gear-compare.ts';

const game = () => { const g = createGame(); g.state.familyMode = false; g.state.inventory = []; return g; };
const wear = (g: ReturnType<typeof createGame>, id: string, extra: Record<string, unknown> = {}) => {
  g.state.inventory.push({ id, qty: 1, uid: 'w-' + id, g: 0, dur: 140, ...extra } as never);
  g.command({ type: 'equipUid', uid: 'w-' + id } as never);
};
const row = (id: string, extra: Record<string, unknown> = {}) => ({ id, qty: 1, uid: 'r-' + id, g: 0, dur: 140, ...extra }) as never;

describe('LEAD GEAR-UX-1: clothes compare (dominance)', () => {
  it('an empty slot is filled by any piece that gives something → better, fills', () => {
    const g = game();
    const c = compareWear(g.state, row('hide_vest'))!;
    expect(c).toMatchObject({ kind: 'wear', slot: 'chest', verdict: 'better', fills: true });
    expect(c.stats.armor).toBeGreaterThan(0);
  });
  it('strictly more of something and nothing less → better, with the deltas', () => {
    const g = game(); wear(g, 'cloth_hat');
    const c = compareWear(g.state, row('field_hat'))!;
    expect(c.verdict).toBe('better');
    expect(c.stats.warmth).toBe(1);
    expect(c.stats.armor).toBeUndefined();
  });
  it('a trade-off is "different", never better', () => {
    const g = game(); wear(g, 'hide_vest');
    const c = compareWear(g.state, row('canvas_coat'))!;
    expect(c.verdict).toBe('different'); // armour 12 < 15, warmth 7 > 4
    expect(c.stats.armor!).toBeLessThan(0);
    expect(c.stats.warmth!).toBeGreaterThan(0);
  });
  it('less of everything → worse; the very same piece → same', () => {
    const g = game(); wear(g, 'waxed_boots');
    expect(compareWear(g.state, row('trail_boots'))!.verdict).toBe('worse');
    expect(compareWear(g.state, row('waxed_boots', { uid: 'w-waxed_boots' }))!.verdict).toBe('same');
  });
  it('a broken piece is never better; a higher grade of the same piece is', () => {
    const g = game(); wear(g, 'cloth_hat', { g: 0 });
    expect(compareWear(g.state, row('field_hat', { dur: 0 }))!).toMatchObject({ verdict: 'worse', broken: true });
    expect(compareWear(g.state, row('cloth_hat', { g: 3 }))!.verdict).toBe('better');
  });
  it('a worn broken piece is replaced by any working one', () => {
    const g = game(); wear(g, 'cloth_hat', { dur: 0 });
    expect(compareWear(g.state, row('cloth_hat'))!.verdict).toBe('better');
  });
});

describe('LEAD GEAR-UX-1: hand items compare (loadout score)', () => {
  it('a crafted Superior sling beats the starter dart rifle; same grade does not nag', () => {
    const g = game();
    g.state.inventory.push({ id: 'sling', qty: 1, uid: 's0', g: 0 } as never, { id: 'sling', qty: 1, uid: 's2', g: 2 } as never);
    const hi = compareRow(g.state, g.state.inventory[1]!)!;
    expect(hi).toMatchObject({ kind: 'hand', slot: 'ranged', verdict: 'better' });
    expect(hi.grade).toBe(2);
    expect(compareRow(g.state, g.state.inventory[0]!)!.verdict).toBe('same');
  });
  it('a locked slot never shows upgrades; a broken tool is worse', () => {
    const g = game();
    g.state.inventory.push({ id: 'axe', qty: 1, uid: 'a1', g: 3, dur: 100 } as never, { id: 'axe', qty: 1, uid: 'a2', g: 4, dur: 0 } as never);
    expect(compareRow(g.state, g.state.inventory[0]!)!.verdict).toBe('better');
    expect(compareRow(g.state, g.state.inventory[1]!)!).toMatchObject({ verdict: 'worse', broken: true });
    g.command({ type: 'loadout', op: 'lock', slot: 'tool1' } as never);
    expect(compareRow(g.state, g.state.inventory[0]!)!.verdict).toBe('different');
    expect(upgrades(g.state)).toEqual([]);
  });
});

describe('LEAD GEAR-UX-1: upgrades list', () => {
  it('lists bag indexes and counts per slot; non-gear rows are ignored', () => {
    const g = game();
    g.state.inventory.push({ id: 'wood', qty: 5 } as never, row('field_hat'), row('canvas_pack'), { id: 'sling', qty: 1, uid: 's2', g: 2 } as never);
    const u = upgrades(g.state);
    expect(u.map((x) => x.idx)).toEqual([1, 2, 3]);
    expect(upgradesBySlot(g.state)).toMatchObject({ head: 1, bag: 1, ranged: 1 });
    expect(compareRow(g.state, g.state.inventory[0]!)).toBeNull();
  });
});
