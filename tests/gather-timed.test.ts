import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { itemQty } from '../shared/inventory.ts';
import { cycleOutput, weakSpotAngle } from '../shared/gather.ts';

function nearTree() {
  const g = createGame({ seed: 11, mapId: 'moontrail' } as never);
  const tree = g.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
  // ITEMS B3: stand opposite the tree's weak spot, so this measures the base owner rate (the weak spot is a bonus).
  const a = weakSpotAngle(tree.id) + Math.PI;
  g.state.player.position.x = tree.x + Math.cos(a);
  g.state.player.position.z = tree.z + Math.sin(a);
  g.state.hotbar = ['axe', null, null, null, null, null];
  g.state.hotbarIndex = 0;
  g.state.companion.carried = true; // base rate without Adam's +25% help
  return { g, tree };
}
const run = (g: ReturnType<typeof createGame>, sec: number, hold: boolean) => {
  for (let t = 0; t < sec; t += 0.05) {
    if (hold) g.command({ type: 'action' });
    g.tick(0.05);
  }
};

describe('timed gathering (owner rule)', () => {
  it('a tap does not yield instantly and the tree does not vanish', () => {
    const { g, tree } = nearTree();
    const w0 = itemQty(g.state.inventory, 'wood');
    g.command({ type: 'action' });
    expect(itemQty(g.state.inventory, 'wood')).toBe(w0);
    expect(tree.hp).toBe(tree.maxHp);
    run(g, 0.5, false);
    expect(itemQty(g.state.inventory, 'wood')).toBe(w0); // still swinging
    expect(g.state.player.anim).toBe('swing_axe');
    run(g, 0.7, false);
    expect(itemQty(g.state.inventory, 'wood')).toBe(w0 + 1); // one full ≥1 s cycle
    expect(tree.hp).toBe(tree.maxHp - 1);
    expect(g.state.player.work).toBeNull(); // tap = exactly one cycle
  });

  it('level 1 + basic axe = 1 wood per second while holding; tree falls when empty', () => {
    const { g, tree } = nearTree();
    const w0 = itemQty(g.state.inventory, 'wood');
    run(g, 5.05, true);
    expect(itemQty(g.state.inventory, 'wood') - w0).toBe(5);
    for (let i = 0; i < 400 && tree.hp > 0; i++) {
      g.command({ type: 'action' });
      g.tick(0.05);
    }
    expect(tree.hp).toBe(0);
    expect(itemQty(g.state.inventory, 'wood') - w0).toBe(tree.maxHp);
    const ev = g.drainEvents();
    expect(ev.some((e) => e.type === 'fx' && e.name === 'tree_fall')).toBe(true);
    expect(ev.some((e) => e.type === 'toast' && e.key === 'toast.gathered')).toBe(true);
  });

  it('higher character level and tool tier are faster and give more', () => {
    const base = cycleOutput('tree', 1, 1);
    const lvl10 = cycleOutput('tree', 10, 1);
    const tool3 = cycleOutput('tree', 1, 3);
    expect(base.units).toBe(1);
    expect(base.yieldMul).toBe(1);
    expect(lvl10.units).toBeGreaterThan(base.units);
    expect(lvl10.yieldMul).toBeGreaterThan(base.yieldMul);
    expect(tool3.units).toBeGreaterThan(base.units);
    expect(tool3.yieldMul).toBeGreaterThan(base.yieldMul);

    const a = nearTree();
    const a0 = itemQty(a.g.state.inventory, 'wood');
    run(a.g, 4.05, true);
    const b = nearTree();
    const b0 = itemQty(b.g.state.inventory, 'wood');
    b.g.state.vitals.level = 10;
    b.g.state.toolLevels.axe = 3;
    run(b.g, 4.05, true);
    const gotA = itemQty(a.g.state.inventory, 'wood') - a0;
    const gotB = itemQty(b.g.state.inventory, 'wood') - b0;
    expect(gotA).toBe(4);
    expect(gotB).toBeGreaterThan(gotA * 2);
  });

  it('moving or switching tool cancels the work', () => {
    const { g } = nearTree();
    const w0 = itemQty(g.state.inventory, 'wood');
    g.command({ type: 'action' });
    run(g, 0.3, false);
    g.command({ type: 'hotbar', slot: 3 });
    run(g, 1.2, false);
    expect(itemQty(g.state.inventory, 'wood')).toBe(w0);
    expect(g.state.player.work).toBeNull();
  });

  it("Adam helping speeds chopping up by 25%", () => {
    const a = nearTree();
    const a0 = itemQty(a.g.state.inventory, 'wood');
    a.g.state.companion.carried = false;
    run(a.g, 8.05, true);
    expect(itemQty(a.g.state.inventory, 'wood') - a0).toBe(10);
  });

  it('upgradeTool spends resources and raises the tier', () => {
    const { g } = nearTree();
    g.state.inventory = [{ id: 'wood', qty: 30 }, { id: 'stone', qty: 20 }];
    g.command({ type: 'upgradeTool', tool: 'axe' });
    expect(g.state.toolLevels.axe).toBe(2);
    expect(itemQty(g.state.inventory, 'wood')).toBe(10);
  });
});
