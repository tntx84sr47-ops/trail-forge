/* LIVEOPS WORLD-GUARD: every new world a family can get (room seeds, both maps, world v1 and v2) has wood, stone and fiber
   near the spawn, the spawn is not in the lake and no village centre is in the lake. W2-02 (#1446) found 26 % of v1 room
   seeds with < 20 trees and 7.5 % with none — nothing failed loudly then; this sweep would have. 50 seeds per map × version
   here (~5 s); the 600-world scan of 2026-12-12 found 0 after the fix. */
import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { roomSeed } from '../server/world/hub.ts';

const SEEDS = Array.from({ length: 50 }, (_, i) => Math.floor((i * 2654435761 + 7) % 100000));
// a few real room codes too (roomSeed = base-36 of the first 5 characters): the two W2-02 found empty, two ordinary ones
const CODES = ['RU6NDL', 'BQZ6R8', 'WT5VBT', '4ZQ2VK'].map(roomSeed);

describe('WORLD-GUARD: a new world always has the basics near camp', () => {
  for (const worldV of [1, 2] as const)
    for (const mapId of ['moontrail', 'florida'] as const)
      it(`${mapId} v${worldV}: wood / stone / fiber near the spawn, spawn and villages out of the lake`, () => {
        const bad: string[] = [];
        for (const seed of [...SEEDS, ...CODES]) {
          const g = createGame({ seed, mapId, worldV });
          const st = g.state;
          const p = st.player.position;
          const tc = createHeightContext(seed, mapId, worldV);
          const near = (kind: string, r: number) => st.resources.filter((x) => x.kind === kind && Math.hypot(x.x - p.x, x.z - p.z) < r).length;
          const inLake = (x: number, z: number) => Math.hypot(x - tc.lake.x, z - tc.lake.z) < tc.lakeRadius && tc.heightAt(x, z) < tc.waterLevel;
          if (near('tree', 60) < 5) bad.push(`${seed}: ${near('tree', 60)} trees within 60 m`);
          if (near('stone', 80) < 3) bad.push(`${seed}: ${near('stone', 80)} stones within 80 m`);
          if (near('fiber', 80) < 3) bad.push(`${seed}: ${near('fiber', 80)} fiber within 80 m`);
          if (inLake(p.x, p.z)) bad.push(`${seed}: spawn in the lake`);
          for (const v of st.villages ?? []) if (inLake(v.center.x, v.center.z)) bad.push(`${seed}: village ${v.id} in the lake`);
        }
        expect(bad).toEqual([]);
      }, 60_000);
});
