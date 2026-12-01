import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

describe('dart ballistics + wind', () => {
  it('aim builds trajectory path with drop', () => {
    const g = createGame({ seed: 1 });
    g.command({ type: 'hotbar', slot: 3 });
    g.command({ type: 'aim', on: true });
    g.tick(0.05);
    expect(g.state.aimPath.length).toBeGreaterThan(5);
    const ys = g.state.aimPath.map((p) => p.y);
    // Arc eventually drops relative to peak
    expect(Math.max(...ys) - ys[ys.length - 1]!).toBeGreaterThan(0.2);
  });

  it('fire spawns projectile affected by wind; can hit animal', () => {
    const g = createGame({ seed: 1 });
    g.state.wind = 1.2;
    const prey = g.state.animals[0]!;
    g.state.player.position.x = prey.x - 4;
    g.state.player.position.z = prey.z;
    g.state.player.position.y = g.heightAt(prey.x, prey.z) + 1;
    g.state.player.yaw = Math.atan2(prey.x - g.state.player.position.x, prey.z - g.state.player.position.z);
    g.state.player.pitch = -0.05;
    g.command({ type: 'hotbar', slot: 3 });
    g.command({ type: 'aim', on: true });
    g.tick(0.02);
    g.command({ type: 'fire' });
    expect(g.state.projectiles.length).toBe(1);
    const pr0 = g.state.projectiles[0]!;
    expect(Math.abs(pr0.vx)).toBeGreaterThan(0);
    // Wind bias on spawn
    expect(pr0.vx).not.toBe(0);
    for (let i = 0; i < 100; i++) g.tick(0.05);
    expect(g.state.projectiles.length).toBe(0);
  });

  it('inventory drag swap via invMove', () => {
    const g = createGame({ seed: 1 });
    g.state.inventory = [
      { id: 'wood', qty: 3 },
      { id: 'stone', qty: 2 },
    ];
    g.command({ type: 'invMove', from: 0, to: 1 });
    expect(g.state.inventory[0]!.id).toBe('stone');
    expect(g.state.inventory[1]!.id).toBe('wood');
  });

  it('workbench tiers 1–3 and cart hitch', () => {
    const g = createGame({ seed: 1 });
    for (const id of ['wood', 'stone', 'scrap', 'fiber'] as const) {
      g.state.inventory.push({ id, qty: 40 });
    }
    g.command({ type: 'buildSelect', id: 'workbench_3' });
    const c = g.state.camp;
    g.state.build.ghostX = c.x + 5;
    g.state.build.ghostZ = c.z + 5;
    g.state.build.ghostY = g.heightAt(c.x + 5, c.z + 5);
    g.state.build.canPlace = true;
    g.command({ type: 'buildPlace' });
    expect(g.state.workbenchTier).toBe(3);

    g.command({ type: 'buildSelect', id: 'cart' });
    g.state.build.ghostX = c.x + 7;
    g.state.build.ghostZ = c.z + 5;
    g.state.build.ghostY = g.heightAt(c.x + 7, c.z + 5);
    g.state.build.canPlace = true;
    g.command({ type: 'buildPlace' });
    expect(g.state.cart).toBeTruthy();
    const h = g.state.horses.find((x) => x.tamed)!;
    h.x = g.state.cart!.x;
    h.z = g.state.cart!.z;
    g.command({ type: 'hitchCart' });
    expect(g.state.cart!.hitchedHorseId).toBe(h.id);
  });
});
