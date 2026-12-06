import { describe, it, expect } from 'vitest';
import { createGame, AA_HORSE, ensureHorseAa, horseBagPut, addItem } from '../shared/index.ts';

describe('G162 mounted jump + living horse vitals', () => {
  it('mounted jump lifts higher than on foot', () => {
    const g = createGame({ seed: 11 });
    const h = g.state.horses[0]!;
    h.tamed = true;
    ensureHorseAa(h);
    g.state.player.position.y = 1;
    g.state.player.grounded = true;
    g.state.player.mounted = false;
    h.mounted = false;

    g.command({ type: 'jump' });
    g.tick(1 / 30);
    const footVy = g.state.player.velocity.y;

    // Reset for mounted vault
    g.state.player.velocity.y = 0;
    g.state.player.grounded = true;
    g.state.player.position.y = 1;
    g.state.player.mounted = true;
    h.mounted = true;
    g.command({ type: 'jump' });
    g.tick(1 / 30);
    const mountVy = g.state.player.velocity.y;

    expect(mountVy).toBeGreaterThan(footVy);
    expect(mountVy).toBeGreaterThanOrEqual(AA_HORSE.jumpVy - 2); // gravity already subtracted one tick
  });

  it('saddlebag weight + HP are living-mount stats', () => {
    const g = createGame({ seed: 12 });
    const h = g.state.horses[0]!;
    h.tamed = true;
    ensureHorseAa(h);
    expect(h.hp).toBe(AA_HORSE.maxHp);
    expect(AA_HORSE.bagWeightMax).toBe(40);
    expect(AA_HORSE.bagSlots).toBe(8);

    addItem(g.state.inventory, 'wood', 3);
    expect(horseBagPut(g.state, 'wood', 3).ok).toBe(true);
    expect((h.bagWeight ?? 0) > 0).toBe(true);
  });
});
