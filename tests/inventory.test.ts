import { describe, it, expect } from 'vitest';
import { createGame, addItem, takeItem, itemQty } from '../shared/index.ts';

describe('inventory stacks / hotbar', () => {
  it('stacks wood', () => {
    const g = createGame({ seed: 1 });
    addItem(g.state.inventory, 'wood', 5);
    expect(itemQty(g.state.inventory, 'wood')).toBeGreaterThanOrEqual(5);
  });
  it('takeItem fails when empty', () => {
    const g = createGame({ seed: 1 });
    g.state.inventory = [{ id: 'wood', qty: 1 }];
    expect(takeItem(g.state.inventory, 'wood', 2)).toBe(false);
  });
  it('hotbar slot change ≤1 command', () => {
    const g = createGame({ seed: 1 });
    g.command({ type: 'hotbar', slot: 4 });
    expect(g.state.hotbarIndex).toBe(4);
  });
  it('setHotbarItem equips tool into slot', () => {
    const g = createGame({ seed: 1 });
    g.command({ type: 'setHotbarItem', slot: 2, itemId: 'sickle' });
    expect(g.state.hotbar[2]).toBe('sickle');
    expect(g.state.hotbarIndex).toBe(2);
  });
  it('move ≥10m via tick', () => {
    const g = createGame({ seed: 1 });
    const x0 = g.state.player.position.x;
    for (let i = 0; i < 40; i++) {
      g.command({ type: 'move', x: 1, z: 0, sprint: true });
      g.tick(0.25);
    }
    expect(Math.abs(g.state.player.position.x - x0)).toBeGreaterThanOrEqual(10);
  });
  it('aim shows aiming flag', () => {
    const g = createGame({ seed: 1 });
    g.command({ type: 'hotbar', slot: 3 });
    g.command({ type: 'aim', on: true });
    expect(g.state.player.aiming).toBe(true);
  });
});
