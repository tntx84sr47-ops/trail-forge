import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game';

describe('T-18 craft roll + equip keeps grade', () => {
  it('ranger_bag craft is graded, capped by tier, equip/unequip preserve grade', () => {
    const g = createGame({ seed: 3 } as never);
    g.state.inventory.find((r) => r.id === ('hide' as never))!.qty = 40;
    g.state.inventory.find((r) => r.id === ('fiber' as never))!.qty = 80;
    g.state.workbenchTier = 1;
    const pp = g.state.player.position;
    g.state.builds.push({ uid: 'wb1', id: 'workbench', mat: 'wood', x: pp.x + 1, y: pp.y, z: pp.z, rot: 0 } as never);
    const grades: number[] = [];
    for (let i = 0; i < 6; i++) {
      g.command({ type: 'craft', recipeId: 'craft_ranger_bag' });
    }
    for (const r of g.state.inventory) if (r.id === ('ranger_bag' as never)) grades.push(r.g ?? -1);
    expect(grades.length).toBeGreaterThan(0);
    for (const x of grades) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(2); }
    const want = Math.max(...grades);
    g.command({ type: 'equip', itemId: 'ranger_bag' as never });
    expect(g.state.equipment.bag).toBe('ranger_bag');
    expect(g.state.equipQ?.bag?.g).toBe(want);
    g.command({ type: 'unequip', slot: 'bag' });
    expect(g.state.inventory.some((r) => r.id === ('ranger_bag' as never) && r.g === want && r.dur !== undefined)).toBe(true);
  });
});
