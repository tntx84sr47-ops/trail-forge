import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

describe('R5 activeSlot', () => {
  it('mirrors hotbarIndex on init, hotbar, and setHotbarItem', () => {
    const g = createGame({ seed: 3 });
    expect(g.state.activeSlot).toBe(g.state.hotbarIndex);
    g.command({ type: 'hotbar', slot: 4 });
    expect(g.state.activeSlot).toBe(4);
    expect(g.state.hotbarIndex).toBe(4);
    g.command({ type: 'setHotbarItem', slot: 2, itemId: 'axe' });
    expect(g.state.activeSlot).toBe(2);
    g.tick(0.1);
    expect(g.state.activeSlot).toBe(g.state.hotbarIndex);
  });
});
