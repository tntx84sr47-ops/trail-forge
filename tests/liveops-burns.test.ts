/**
 * GFX-BURNS B1–B2 (client/src/render/burns-model.ts + burns-env.ts, no three import): old fire scars lie in the woods, off
 * gentle ground, away from the camp and every keep circle, in an opening of the standing trees with the wood still round
 * them; their snags, fireweed and birch saplings stand inside the ragged edge; deterministic per world.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { BURN, EDGE_N, burns, burnsOn, cellBurn, edgeAt, inBurn, solidDist } from '../client/src/render/burns-model.ts';
import { burnEnv } from '../client/src/render/burns-env.ts';
import { TreeIndex } from '../client/src/render/windthrow-model.ts';

function env(seed: number) {
  const g = createGame({ seed, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.25);
  return { e: burnEnv(g.state)!, seed: g.state.seed };
}

describe('GFX-BURNS B1: old fire scars', () => {
  for (const seed of [1, 42]) {
    it(`seed ${seed}: burns in the woods, clear of the camp and the keep circles, items inside`, () => {
      const { e, seed: s } = env(seed);
      const list = burns(e, s);
      expect(list.length).toBeGreaterThan(10);
      expect(list.length).toBeLessThan(120);
      let bad = 0, outside = 0, snags = 0, fw = 0, sap = 0;
      for (const b of list) {
        if (e.density(b.x, b.z) < BURN.minDensity) bad++;
        if (Math.hypot(b.x - e.camp.x, b.z - e.camp.z) < BURN.campClear) bad++;
        if ((e.keep ?? []).some((k) => Math.hypot(k.x - b.x, k.z - b.z) < k.r + b.r)) bad++;
        if (!BURN.regions.includes(e.region(b.x, b.z))) bad++;
        if (b.r < BURN.rMin || b.r > BURN.rMax || b.edge.length !== EDGE_N) bad++;
        for (const it of b.items) if (!inBurn(b, it.x, it.z)) outside++;
        snags += b.items.filter((i) => i.kind === 'snag').length;
        fw += b.items.filter((i) => i.kind === 'fireweed').length;
        sap += b.items.filter((i) => i.kind === 'sapling').length;
      }
      expect(bad).toBe(0);
      expect(outside).toBe(0);
      expect(snags).toBeGreaterThan(list.length * 3);
      expect(sap).toBeGreaterThan(list.length * 3);
      expect(fw).toBeGreaterThan(snags * 5);
      // the ragged edge stays near the radius
      const b = list[0]!;
      for (let a = 0; a < 6.3; a += 0.2) {
        expect(edgeAt(b, a)).toBeGreaterThan(b.r * (1 - BURN.ragged) * 0.99);
        expect(edgeAt(b, a)).toBeLessThan(b.r * (1 + BURN.ragged) * 1.01);
      }
    });
  }

  it('deterministic per world, different between worlds', () => {
    const a = env(7), b = env(7), c = env(8);
    expect(JSON.stringify(burns(a.e, a.seed))).toBe(JSON.stringify(burns(b.e, b.seed)));
    expect(JSON.stringify(burns(a.e, a.seed))).not.toBe(JSON.stringify(burns(c.e, c.seed)));
  });

  it('only in an opening, with the wood still standing round it', () => {
    const { e, seed } = env(1);
    const list = burns(e, seed);
    const b = list[0]!;
    // a wood ring round the first burn's centre keeps it; a tree in its middle drops it; no wood round it drops it
    const ring = Array.from({ length: 8 }, (_, i) => ({ x: b.x + Math.sin(i) * (b.r + 10), z: b.z + Math.cos(i) * (b.r + 10) }));
    const cx = Math.floor(b.x / BURN.cell), cz = Math.floor(b.z / BURN.cell);
    expect(cellBurn(e, seed, cx, cz, new TreeIndex(ring))).not.toBeNull();
    expect(cellBurn(e, seed, cx, cz, new TreeIndex([...ring, { x: b.x, z: b.z }, { x: b.x + 2, z: b.z }]))?.x).not.toBe(b.x);
    expect(cellBurn(e, seed, cx, cz, new TreeIndex([]))).toBeNull();
  });

  it('B2: fire-felled logs lie inside the scar, near one way, clear of the snags; stumps stand', () => {
    const { e, seed } = env(42);
    const list = burns(e, seed);
    let logs = 0, stumps = 0, bad = 0;
    for (const b of list) {
      const ls = b.items.filter((i) => i.kind === 'log');
      logs += ls.length;
      stumps += b.items.filter((i) => i.kind === 'stump').length;
      for (const l of ls) {
        const dx = Math.sin(l.yaw) * l.s * 0.5, dz = Math.cos(l.yaw) * l.s * 0.5;
        if (!inBurn(b, l.x + dx, l.z + dz) || !inBurn(b, l.x - dx, l.z - dz)) bad++;
        if (l.s < BURN.logLen[0] || l.s > BURN.logLen[1]) bad++;
        for (const o of b.items) if ((o.kind === 'snag' || o.kind === 'sapling' || o.kind === 'stump') && solidDist(l, o.x, o.z) < 1.2) bad++;
        // near one way: the yaws of one burn spread at most 0.9 rad
        const d = Math.abs(Math.atan2(Math.sin(l.yaw - ls[0]!.yaw), Math.cos(l.yaw - ls[0]!.yaw)));
        if (d > 0.95) bad++;
      }
    }
    expect(bad).toBe(0);
    expect(logs).toBeGreaterThan(list.length * 1.5);
    expect(stumps).toBeGreaterThan(list.length * 2.5);
  });

  it('?burns=0 turns it off', () => {
    expect(burnsOn('')).toBe(true);
    expect(burnsOn('?burns=0')).toBe(false);
  });
});
