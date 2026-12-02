import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { itemQty } from '../shared/inventory.ts';

type G = ReturnType<typeof createGame>;
const fresh = () => createGame({ seed: 5, mapId: 'moontrail' } as never) as G;
const hold = (g: G, sec: number, cmd: Record<string, unknown> = { type: 'action' }) => {
  for (let t = 0; t < sec; t += 0.05) {
    g.command(cmd as never);
    g.tick(0.05);
  }
};
function besideLandAnimal(g: G) {
  const s = g.state as any;
  const a = s.animals.find((x: any) => ['deer', 'boar', 'rabbit', 'fox', 'elk', 'wolf'].includes(x.kind));
  s.resources = s.resources.filter((r: any) => Math.hypot(r.x - a.x, r.z - a.z) > 8);
  s.player.position.x = a.x + 1.2;
  s.player.position.z = a.z;
  s.hotbar = ['axe', 'pick', null, null, null, null];
  s.hotbarIndex = 0;
  return a;
}
const freeze = (a: any) => {
  a.fear = 0;
};

describe('Rust-like animals (owner rule: axe/pick; Hardcore kills, Family only scares)', () => {
  it('Family: hitting an animal with an axe never hurts it', () => {
    const g = fresh();
    const a = besideLandAnimal(g);
    (g.state as any).familyMode = true;
    g.command({ type: 'action' } as never);
    expect(a.dead).toBeFalsy();
    expect(a.hp ?? undefined).toBeUndefined();
    expect(g.drainEvents().some((e: any) => e.type === 'toast' && e.key === 'toast.family_no_kill')).toBe(true);
  });

  it('Hardcore: axe hits bring the animal down, then axe/pick butchers it into meat, bone and hide', () => {
    const g = fresh();
    const s = g.state as any;
    s.familyMode = false;
    s.parental.hardcoreUnlocked = true;
    const a = besideLandAnimal(g);
    for (let i = 0; i < 40 && !a.dead; i++) {
      s.player.position.x = a.x + 1.2;
      s.player.position.z = a.z;
      freeze(a);
      g.command({ type: 'action' } as never);
      g.tick(0.8);
    }
    expect(a.dead).toBe(true);
    const node = s.resources.find((r: any) => r.id === `carcass_${a.id}`);
    expect(node).toBeTruthy();
    const meat0 = itemQty(s.inventory, 'meat');
    s.hotbarIndex = 1; // pick works too
    s.player.position.x = a.x + 1.0;
    s.player.position.z = a.z;
    for (let i = 0; i < 600 && s.resources.some((r: any) => r.id === node.id); i++) {
      g.command({ type: 'action' } as never);
      g.tick(0.05);
    }
    expect(itemQty(s.inventory, 'meat') - meat0).toBe(node.maxHp);
    expect(itemQty(s.inventory, 'bone')).toBeGreaterThan(0);
    expect(itemQty(s.inventory, 'hide')).toBeGreaterThan(0);
    expect(a.dead).toBe(false); // respawned far away
  });
});

describe('Swimming and air', () => {
  function inDeepWater(g: G) {
    const s = g.state as any;
    const L = s.lake;
    let best: { x: number; z: number; d: number } | null = null;
    for (let dx = -60; dx <= 60; dx += 3)
      for (let dz = -60; dz <= 60; dz += 3) {
        const x = L.x + dx;
        const z = L.z + dz;
        const depth = (g as any).state && 0;
        void depth;
        const h = g.heightAt(x, z);
        if (!best || h < g.heightAt(best.x, best.z)) best = { x, z, d: h };
      }
    s.player.position.x = best!.x;
    s.player.position.z = best!.z;
    s.player.position.y = best!.d + 1;
    return best!;
  }

  it('deep water: you float up to the surface and swim instead of walking on the bottom', () => {
    const g = fresh();
    const spot = inDeepWater(g);
    hold(g, 3, { type: 'move', x: 0, z: 0 });
    const s = g.state as any;
    expect(s.player.swimming).toBe(true);
    expect(s.player.position.y).toBeGreaterThan(spot.d + 2);
    expect(s.player.anim).toBe('swim');
  });

  it('diving uses air; with no air Family auto-surfaces instead of drowning', () => {
    const g = fresh();
    inDeepWater(g);
    const s = g.state as any;
    s.familyMode = true;
    hold(g, 1, { type: 'move', x: 0, z: 0 });
    s.player.crouching = true;
    for (let i = 0; i < 40 * 20; i++) {
      s.player.crouching = true;
      g.tick(0.05);
    }
    expect(s.vitals.breath).toBeLessThan(s.vitals.maxBreath);
    expect(s.vitals.hp).toBeGreaterThanOrEqual(1);
    expect(g.drainEvents().some((e: any) => e.type === 'toast' && e.key === 'toast.out_of_breath')).toBe(true);
  });

  it('air refills at the surface', () => {
    const g = fresh();
    inDeepWater(g);
    const s = g.state as any;
    hold(g, 14, { type: 'move', x: 0, z: 0 }); // float up from the deepest point to the surface first
    s.vitals.hp = s.vitals.maxHp;
    s.vitals.breath = 2;
    hold(g, 3, { type: 'move', x: 0, z: 0 });
    expect(s.vitals.breath).toBeGreaterThan(10);
  });
});
