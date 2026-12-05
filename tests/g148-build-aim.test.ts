/**
 * G148: craft placeables open Rust-like aim; finger pin; Place / Cancel refund.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';

function stash(g: ReturnType<typeof createGame>, id: string, n: number) {
  const row = g.state.inventory.find((i) => i.id === id);
  if (row) row.qty = Math.max(row.qty, n);
  else g.state.inventory.push({ id: id as never, qty: n });
}

describe('G148 Rust-like build aim', () => {
  it('craft_tent arms ghost instead of auto-dropping; Place lands it; Cancel refunds', () => {
    const g = createGame({ seed: 11 });
    stash(g, 'plank', 20);
    stash(g, 'cloth', 20);
    const before = {
      plank: g.state.inventory.find((i) => i.id === 'plank')!.qty,
      cloth: g.state.inventory.find((i) => i.id === 'cloth')!.qty,
      n: g.state.builds.filter((b) => b.id === 'tent').length,
    };
    g.command({ type: 'craft', recipeId: 'craft_tent' });
    expect(g.state.builds.filter((b) => b.id === 'tent').length).toBe(before.n);
    expect(g.state.build.selected).toBe('tent');
    expect(g.state.build.craftRefund).toBeTruthy();
    expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.build_drag')).toBe(true);

    const px = g.state.player.position.x + 4;
    const pz = g.state.player.position.z + 2;
    g.command({ type: 'buildGhost', x: px, z: pz });
    expect(g.state.build.pin).toBe(true);
    expect(Math.abs(g.state.build.ghostX - px)).toBeLessThanOrEqual(1);

    // Cancel returns materials
    g.command({ type: 'buildCancel' });
    expect(g.state.build.selected).toBeNull();
    expect(g.state.inventory.find((i) => i.id === 'plank')!.qty).toBe(before.plank);
    expect(g.state.inventory.find((i) => i.id === 'cloth')!.qty).toBe(before.cloth);

    // Craft again and Place
    g.command({ type: 'craft', recipeId: 'craft_tent' });
    g.command({ type: 'buildGhost', x: px, z: pz });
    // nudge until placeable if overlap with camp props
    for (let i = 0; i < 12 && !g.state.build.canPlace; i++) {
      g.command({ type: 'buildGhost', x: px + i * 2, z: pz + i });
    }
    expect(g.state.build.canPlace).toBe(true);
    g.command({ type: 'buildPlace' });
    expect(g.state.builds.some((b) => b.id === 'tent')).toBe(true);
    expect(g.state.build.selected).toBeNull();
    expect(g.state.build.craftRefund).toBeNull();
  });

  it('buildGhost refuses beyond 14 m', () => {
    const g = createGame({ seed: 12 });
    g.command({ type: 'buildSelect', id: 'foundation' });
    g.state.panel = null;
    const p = g.state.player.position;
    g.command({ type: 'buildGhost', x: p.x + 40, z: p.z });
    expect(g.state.build.pin).toBe(false);
    expect(g.drainEvents().some((e) => e.type === 'toast' && e.key === 'toast.build_far')).toBe(true);
  });
});
