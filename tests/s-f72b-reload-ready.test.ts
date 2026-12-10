// S-f72b4e2: the aim arc brightens when the blowpipe / net is reloaded (client/src/combat/aim-full.ts reloadReady).
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RANGED } from '../shared/combat/ranged.ts';
import { reloadReady } from '../client/src/combat/aim-full.ts';
import type { InvStack } from '../shared/types.ts';

function armed(tool: string) {
  const g = createGame({ seed: 7 });
  g.command({ type: 'setFamily', on: true });
  if (!g.state.inventory.some((r) => r.id === tool)) g.state.inventory.push({ id: tool, qty: 1 } as InvStack);
  g.command({ type: 'setHotbarItem', slot: 2, itemId: tool as never });
  g.command({ type: 'hotbar', slot: 2 });
  g.state.player.pitch = 0.1;
  return g;
}

describe('S-f72b4e2 reload ready', () => {
  for (const tool of ['dart_rifle', 'net_gun']) {
    it(`${tool}: bright while aiming and reloaded, dim when aimed again during the reload`, () => {
      const g = armed(tool);
      expect(reloadReady(g.state)).toBe(false); // not aiming
      g.command({ type: 'aim', on: true });
      expect(reloadReady(g.state)).toBe(true);
      g.command({ type: 'fire' });
      expect(g.state.projectiles.length).toBe(1);
      expect(g.state.player.aiming).toBe(true); // S-02d72e3: the blowpipe / net keep the aim through a shot
      expect(reloadReady(g.state)).toBe(false);
      g.command({ type: 'aim', on: true }); // aim again at once: the arc shows, dashed, while it reloads
      expect(g.state.player.aiming).toBe(true);
      expect(reloadReady(g.state)).toBe(false);
      g.tick(RANGED[tool]!.reload / 2);
      expect(reloadReady(g.state)).toBe(false);
      g.tick(RANGED[tool]!.reload / 2 + 0.05);
      expect(reloadReady(g.state)).toBe(true);
    });
  }

  it('other tools never use the reload rule (the sling / bow keep their full-draw rule)', () => {
    const g = armed('sling');
    g.command({ type: 'aim', on: true });
    expect(reloadReady(g.state)).toBe(false);
  });

  it('S-1536c54: the crossbow in Hardcore — bright when spanned, dashed while it spans again; never in a gentle world', () => {
    const g = createGame({ seed: 11 });
    g.command({ type: 'setFamily', on: false });
    g.state.parental.hardcoreUnlocked = true;
    (g.state as typeof g.state & { hardcore?: boolean }).hardcore = true;
    g.state.hotbar[g.state.hotbarIndex] = 'crossbow' as never;
    g.state.player.pitch = 0.1;
    g.state.inventory.push({ id: 'crossbow_bolt', qty: 5 } as never); // bolts for the shots once ITEMS ships crossbow_bolt (I-E9)
    g.command({ type: 'aim', on: true });
    g.tick(0.05);
    expect(reloadReady(g.state)).toBe(true);
    const n = g.state.projectiles.length;
    g.command({ type: 'fire' });
    expect(g.state.projectiles.length).toBe(n + 1);
    g.command({ type: 'aim', on: true });
    expect(reloadReady(g.state)).toBe(false);
    g.tick(RANGED.crossbow!.reload + 0.1);
    g.command({ type: 'aim', on: true });
    expect(reloadReady(g.state)).toBe(true);
    const f = createGame({ seed: 11 });
    f.state.familyMode = true;
    f.state.hotbar[f.state.hotbarIndex] = 'crossbow' as never;
    f.command({ type: 'aim', on: true });
    f.state.player.aiming = true;
    expect(reloadReady(f.state)).toBe(false);
  });
});
