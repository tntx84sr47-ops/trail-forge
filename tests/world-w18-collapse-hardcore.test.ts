/**
 * W18 (P0 S-d2c2b7c, owner Q7): Rust-like collapse only in Hardcore; never in Family / Classic; a collapse never deletes
 * items (shared/world/collapse-rules.ts).
 */
import { describe, expect, it } from 'vitest';
import { createGame, type BuildId, type BuildMat } from '../shared/index.ts';
import { collapseAllowed } from '../shared/world/collapse-rules.ts';

type G = ReturnType<typeof createGame>;
function rich(): G {
  const g = createGame({ seed: 11, mapId: 'moontrail' });
  for (const id of ['wood', 'stone', 'scrap', 'fiber'] as const) {
    const row = g.state.inventory.find((i) => i.id === id);
    if (row) row.qty = 200;
    else g.state.inventory.push({ id, qty: 200 });
  }
  return g;
}
function place(g: G, id: BuildId, x: number, z: number, mat: BuildMat = 'wood'): boolean {
  g.command({ type: 'setMat', mat });
  g.command({ type: 'buildSelect', id });
  const y = g.heightAt(x, z);
  g.state.build.ghostX = x;
  g.state.build.ghostY = y;
  g.state.build.ghostZ = z;
  g.state.build.canPlace = g.canPlace(id, x, y, z, 0).ok;
  const before = g.state.builds.length;
  g.command({ type: 'buildPlace' });
  return g.state.builds.length === before + 1;
}
function house(g: G) {
  const c = g.state.camp;
  const x = Math.round(c.x) + 4, z = Math.round(c.z) + 4;
  g.state.player.position.x = x;
  g.state.player.position.z = z;
  place(g, 'foundation', x, z);
  place(g, 'wall', x + 2, z);
  const wall = g.state.builds.find((b) => b.id === 'wall' && b.owner)!;
  wall.store = { slots: [{ id: 'stone' as never, qty: 7 }, { id: 'axe' as never, qty: 1, g: 3, dur: 40 }] };
  return { x, z, foundation: g.state.builds.find((b) => b.id === 'foundation' && b.owner)!, wall };
}
const mine = (g: G) => g.state.builds.filter((b) => b.owner).length;
const collapsed = (g: G) => g.drainEvents().some((e) => e.type === 'fx' && (e as { name: string }).name === 'collapse' && true);

describe('W18 collapse only in Hardcore, items never deleted', () => {
  it('Classic: removing the foundation leaves the wall standing (nothing falls)', () => {
    const g = rich();
    expect(collapseAllowed(g.state)).toBe(false);
    const h = house(g);
    g.drainEvents();
    g.command({ type: 'buildDemolish', uid: h.foundation.uid });
    expect(mine(g)).toBe(1);
    expect(g.state.builds.some((b) => b.uid === h.wall.uid)).toBe(true);
    expect(h.wall.store!.slots.length).toBe(2); // its contents untouched
  });

  it('Family: the same, even with Hardcore unlocked on the device', () => {
    const g = rich();
    g.command({ type: 'setFamily', on: true });
    g.state.parental.hardcoreUnlocked = true;
    expect(collapseAllowed(g.state)).toBe(false);
    const h = house(g);
    g.command({ type: 'buildDemolish', uid: h.foundation.uid });
    expect(g.state.builds.some((b) => b.uid === h.wall.uid)).toBe(true);
  });

  it('Classic: worn wood never breaks from decay (stops at 25 %)', () => {
    const g = rich();
    const h = house(g);
    h.foundation.hp = 5;
    g.state.ward.upkeepDays = 0;
    for (let i = 0; i < 400; i++) g.tick(1);
    expect(mine(g)).toBe(2);
    expect(h.foundation.hp).toBeGreaterThan(0);
  });

  it('Hardcore: the wall falls, its contents land as piles that never expire and keep grade and durability', () => {
    const g = rich();
    g.state.parental.hardcoreUnlocked = true;
    expect(collapseAllowed(g.state)).toBe(true);
    const h = house(g);
    g.drainEvents();
    g.command({ type: 'buildDemolish', uid: h.foundation.uid });
    expect(mine(g)).toBe(0);
    expect(collapsed(g)).toBe(true);
    const piles = (g.state.drops ?? []).filter((d) => d.id.startsWith('cp'));
    expect(piles.map((d) => d.item).sort()).toEqual(['axe', 'stone']);
    expect(piles.find((d) => d.item === 'stone')!.qty).toBe(7);
    const axe = piles.find((d) => d.item === 'axe')!;
    expect(axe.row).toMatchObject({ id: 'axe', g: 3, dur: 40 });
    expect(typeof axe.row!.uid).toBe('string');
    // walk away for 10 minutes: the piles are still there (plain drops expire at 180 s)
    g.state.player.position.x += 40;
    for (let i = 0; i < 600; i++) g.tick(1);
    expect((g.state.drops ?? []).filter((d) => d.id.startsWith('cp')).length).toBe(2);
    // walk onto them: everything is back in the bag, the axe with its grade
    for (const d of (g.state.drops ?? []).filter((x) => x.id.startsWith('cp'))) {
      g.state.player.position.x = d.x;
      g.state.player.position.z = d.z;
      g.tick(0.1);
    }
    expect((g.state.drops ?? []).filter((d) => d.id.startsWith('cp')).length).toBe(0);
    expect(g.state.inventory.some((r) => r.id === 'axe' && r.g === 3 && r.dur === 40)).toBe(true);
  });

  it('Hardcore: a piece that weathers to nothing breaks, its contents spill instead of vanishing', () => {
    const g = rich();
    g.state.parental.hardcoreUnlocked = true;
    const h = house(g);
    h.wall.hp = 1;
    g.state.ward.upkeepDays = 0;
    for (let i = 0; i < 400 && g.state.builds.some((b) => b.uid === h.wall.uid); i++) g.tick(1);
    expect(g.state.builds.some((b) => b.uid === h.wall.uid)).toBe(false);
    expect((g.state.drops ?? []).filter((d) => d.id.startsWith('cp')).length).toBe(2);
  });
});
