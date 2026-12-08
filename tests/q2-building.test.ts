import { describe, it, expect } from 'vitest';
import { createGame, buildCost, MAT_HP, type BuildId, type BuildMat } from '../shared/index.ts';
import { BUILDABLES } from '../shared/data.ts';

type G = ReturnType<typeof createGame>;

function rich(seed = 11): G {
  const g = createGame({ seed, mapId: 'moontrail' });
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

function spot(g: G): { x: number; z: number } {
  const c = g.state.camp;
  const x = Math.round(c.x) + 4;
  const z = Math.round(c.z) + 4;
  g.state.player.position.x = x;
  g.state.player.position.z = z;
  return { x, z };
}

describe('Q2 building', () => {
  it('three materials with growing durability and different prices', () => {
    expect(MAT_HP.wood).toBeLessThan(MAT_HP.stone);
    expect(MAT_HP.stone).toBeLessThan(MAT_HP.metal);
    const wall = BUILDABLES.find((b) => b.id === 'wall')!;
    expect(buildCost(wall, 'wood')).toEqual({ wood: 4 });
    expect(buildCost(wall, 'stone')).toEqual({ stone: 6 });
    expect(buildCost(wall, 'metal')).toEqual({ scrap: 4 });
    const g = rich();
    const { x, z } = spot(g);
    expect(place(g, 'foundation', x, z, 'stone')).toBe(true);
    const f = g.state.builds.find((b) => b.id === 'foundation' && b.owner)!;
    expect(f.mat).toBe('stone');
    expect(f.hp).toBe(MAT_HP.stone);
  });

  it('a wall needs support; next to a foundation it stands', () => {
    const g = rich();
    const { x, z } = spot(g);
    expect(place(g, 'wall', x, z)).toBe(false);
    expect(g.canPlace('wall', x, g.heightAt(x, z), z, 0).reason).toBe('no_support');
    expect(place(g, 'foundation', x, z)).toBe(true);
    expect(place(g, 'wall', x + 2, z)).toBe(true);
    expect(place(g, 'roof', x + 2, z + 2)).toBe(true);
  });

  it('removing the foundation collapses what hangs on it (Hardcore only — owner Q7, W18)', () => {
    const g = rich();
    g.state.parental.hardcoreUnlocked = true;
    const { x, z } = spot(g);
    place(g, 'foundation', x, z);
    place(g, 'wall', x + 2, z);
    place(g, 'door', x + 4, z);
    const mine = () => g.state.builds.filter((b) => b.owner).length;
    expect(mine()).toBe(3);
    const f = g.state.builds.find((b) => b.id === 'foundation' && b.owner)!;
    g.command({ type: 'buildDemolish', uid: f.uid });
    expect(mine()).toBe(0);
    expect(g.drainEvents().some((e) => e.type === 'fx' && e.name === 'collapse')).toBe(true);
  });

  it('demolishing returns half the materials', () => {
    const g = rich();
    const { x, z } = spot(g);
    place(g, 'foundation', x, z);
    const wood = () => g.state.inventory.find((i) => i.id === 'wood')!.qty;
    const w0 = wood();
    g.command({ type: 'buildDemolish', uid: g.state.builds.find((b) => b.owner)!.uid });
    expect(wood() - w0).toBe(3);
  });

  it('locks: only the owner opens a locked door', () => {
    const g = rich();
    g.addPlayer('p2', { profile: 'adult', char: 'hero' });
    const { x, z } = spot(g);
    place(g, 'foundation', x, z);
    place(g, 'door', x + 2, z);
    const d = g.state.builds.find((b) => b.id === 'door')!;
    g.command({ type: 'buildLock', uid: d.uid, on: true });
    expect(d.locked).toBe(true);
    const p2 = g.state.slices.p2!;
    p2.player.position.x = x + 2;
    p2.player.position.z = z;
    const ok = g.command({ type: 'buildToggle', uid: d.uid }, 'p2');
    expect(ok).toBe(true);
    expect(d.open).toBe(false);
    g.command({ type: 'buildToggle', uid: d.uid }, 'p1');
    expect(d.open).toBe(true);
    g.command({ type: 'buildToggle', uid: d.uid }, 'p1');
    g.command({ type: 'buildLock', uid: d.uid, on: false });
    g.command({ type: 'buildToggle', uid: d.uid }, 'p2');
    expect(d.open).toBe(true);
  });

  it('wood decays faster than stone, and a paid territory slows decay', () => {
    const g = rich();
    const { x, z } = spot(g);
    place(g, 'foundation', x, z, 'wood');
    place(g, 'foundation', x + 2, z, 'stone');
    const [w, s] = g.state.builds.filter((b) => b.owner);
    for (let i = 0; i < 120; i++) g.tick(1);
    const lostW = 1 - w!.hp! / MAT_HP.wood;
    const lostS = 1 - s!.hp! / MAT_HP.stone;
    expect(lostW).toBeGreaterThan(lostS * 2);

    const g2 = rich();
    const p = spot(g2);
    g2.command({ type: 'toggleWard' });
    place(g2, 'foundation', p.x, p.z, 'wood');
    for (let i = 0; i < 120; i++) g2.tick(1);
    const w2 = g2.state.builds.find((b) => b.owner)!;
    expect(1 - w2.hp! / MAT_HP.wood).toBeLessThan(lostW * 0.5);
  });

  it('upkeep: pay, lapse, repair, and worn wood eventually falls (Hardcore only — owner Q7, W18)', () => {
    const g = rich();
    g.state.parental.hardcoreUnlocked = true;
    const { x, z } = spot(g);
    g.command({ type: 'toggleWard' });
    const d0 = g.state.ward.upkeepDays;
    g.command({ type: 'payUpkeep' });
    expect(g.state.ward.upkeepDays).toBe(d0 + 3);
    place(g, 'foundation', x, z, 'wood');
    place(g, 'wall', x + 2, z, 'wood');
    const f = g.state.builds.find((b) => b.id === 'foundation' && b.owner)!;
    f.hp = 5;
    g.state.ward.upkeepDays = 0;
    for (let i = 0; i < 400; i++) g.tick(1);
    expect(g.state.builds.some((b) => b.owner)).toBe(false);

    const g2 = rich();
    const q = spot(g2);
    place(g2, 'foundation', q.x, q.z, 'wood');
    const f2 = g2.state.builds.find((b) => b.owner)!;
    f2.hp = 20;
    g2.command({ type: 'buildRepair', uid: f2.uid });
    expect(f2.hp).toBe(60);
  });

  it('family worlds never lose a building to decay', () => {
    const g = rich();
    g.command({ type: 'setFamily', on: true });
    const { x, z } = spot(g);
    place(g, 'foundation', x, z, 'wood');
    for (let i = 0; i < 300; i++) g.tick(5);
    const f = g.state.builds.find((b) => b.owner)!;
    expect(f).toBeTruthy();
    expect(f.hp!).toBeGreaterThanOrEqual(MAT_HP.wood * 0.25 - 1e-6);
  }, 30000);
});
