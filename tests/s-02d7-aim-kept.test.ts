// S-02d72e3: the blowpipe / net keep the aim (and the arc) through a shot; the sling / bow still end it.
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RANGED } from '../shared/combat/ranged.ts';
import type { InvStack } from '../shared/types.ts';

function armed(tool: string) {
  const g = createGame({ seed: 7 });
  g.command({ type: 'setFamily', on: true });
  if (!g.state.inventory.some((r) => r.id === tool)) g.state.inventory.push({ id: tool, qty: 1 } as InvStack);
  g.command({ type: 'setHotbarItem', slot: 2, itemId: tool as never });
  g.command({ type: 'hotbar', slot: 2 });
  g.state.player.pitch = 0.1;
  g.state.animals.length = 0;
  if (g.state.combat) { g.state.combat.mobs.length = 0; g.state.combat.bosses = []; }
  return g;
}

describe('S-02d72e3 aim kept through a shot', () => {
  for (const tool of ['dart_rifle', 'net_gun']) {
    it(`${tool}: still aiming after the shot, the arc back on the next tick, the next shot after the reload`, () => {
      const g = armed(tool);
      g.command({ type: 'aim', on: true });
      g.tick(0.05);
      g.command({ type: 'fire' });
      expect(g.state.projectiles.length).toBe(1);
      expect(g.state.player.aiming).toBe(true);
      g.tick(0.05);
      expect(g.state.aimPath.length).toBeGreaterThan(2);
      g.command({ type: 'fire' }); // still reloading: nothing
      expect(g.state.projectiles.length).toBe(1);
      g.tick(RANGED[tool]!.reload + 0.05);
      g.drainEvents();
      g.command({ type: 'fire' });
      expect(g.drainEvents().some((e) => e.type === 'fx' && (e as { name: string }).name === 'throw')).toBe(true); // (the first may have landed already)
      g.command({ type: 'aim', on: false });
      expect(g.state.player.aiming).toBe(false); // letting go of Aim still ends it
    });
  }

  it('switching to another tool ends the kept aim (gathering works again)', () => {
    const g = armed('dart_rifle');
    g.command({ type: 'aim', on: true });
    g.tick(0.05);
    g.command({ type: 'fire' });
    expect(g.state.player.aiming).toBe(true);
    g.command({ type: 'hotbar', slot: 2 }); // the same slot: still aiming
    expect(g.state.player.aiming).toBe(true);
    g.command({ type: 'hotbar', slot: 0 });
    expect(g.state.player.aiming).toBe(false);
  });

  it('S-6944de1: the crossbow in Hardcore keeps the aim through a bolt too', () => {
    const g = createGame({ seed: 11 });
    g.command({ type: 'setFamily', on: false });
    g.state.parental.hardcoreUnlocked = true;
    (g.state as typeof g.state & { hardcore?: boolean }).hardcore = true;
    g.state.hotbar[g.state.hotbarIndex] = 'crossbow' as never;
    g.state.player.pitch = 0.1;
    g.state.inventory.push({ id: 'crossbow_bolt', qty: 5 } as never); // bolts for the shots once ITEMS ships crossbow_bolt (I-E9)
    g.command({ type: 'aim', on: true });
    g.tick(0.05);
    const n = g.state.projectiles.length;
    g.command({ type: 'fire' });
    expect(g.state.projectiles.length).toBe(n + 1);
    expect(g.state.player.aiming).toBe(true);
    g.tick(0.05);
    expect(g.state.aimPath.length).toBeGreaterThan(2);
  });

  it('the sling still ends the aim with the throw (a new spin each time)', () => {
    const g = armed('sling');
    g.command({ type: 'aim', on: true });
    g.tick(1.2);
    g.command({ type: 'fire' });
    expect(g.state.player.aiming).toBe(false);
  });
});
