import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { V1_SPACES, spaceProvider } from '../shared/combat/space-provider.ts';
import { AWAY_SEC, DOOR_AT, dungeonRecords } from '../shared/combat/dungeons.ts';
import { WORLD2_SPAWN_PROVIDER } from '../shared/world/spawn-provider-v2.ts';
import { WORLD2_SPACES, buildWorld2Spaces, spaceGroundOk, spaceSlot, world2Spaces } from '../shared/world/spaces.ts';
import { questSitesV2 } from '../shared/quest-sites.ts';
import { WORLD_MAP } from '../shared/world/map-data.ts';
import type { GameState } from '../shared/types.ts';

/** T-36 W8: dungeon and arena spaces of world v2 (docs/world/SPACES.md). */
const SEEDS = [7, 20260412, 99991, 1, 4242];

describe('world2 W8 — spaces', () => {
  it('deterministic by seed; differs between seeds only where the ground differs', () => {
    expect(JSON.stringify(buildWorld2Spaces(7, 'moontrail'))).toBe(JSON.stringify(buildWorld2Spaces(7, 'moontrail')));
    const s = world2Spaces(7, 'moontrail');
    expect(s.dungeons.map((d) => d.id).sort()).toEqual(WORLD_MAP.dungeonEntrances.map((d) => d.id).sort());
    expect(s.arenas.length).toBe(15);
    expect(new Set(s.dungeons.map((d) => d.seed)).size).toBe(8);
  });

  for (const seed of SEEDS) {
    it(`seed ${seed}: every dungeon footprint stands on dry ground, out of rivers and villages; footprints never overlap`, () => {
      const c = createHeightContext(seed, 'moontrail', 2);
      const { dungeons } = world2Spaces(seed, 'moontrail');
      for (const d of dungeons) {
        for (const f of d.footprint)
          for (const k of [0, 0.5, 0.8])
            for (let i = 0; i < (k ? 12 : 1); i++) {
              const a = (i / 12) * Math.PI * 2;
              expect(spaceGroundOk(c, f.x + Math.cos(a) * f.r * k, f.z + Math.sin(a) * f.r * k), `${d.id} @${f.x.toFixed(0)},${f.z.toFixed(0)}`).toBe(true);
            }
      }
      for (let i = 0; i < dungeons.length; i++)
        for (let j = i + 1; j < dungeons.length; j++)
          for (const a of dungeons[i]!.footprint) for (const b of dungeons[j]!.footprint) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r);
    });
  }

  it('the corridor is walkable from the door to the boss room and back (no step over 3 m per 5 m)', () => {
    for (const seed of SEEDS) {
      const c = createHeightContext(seed, 'moontrail', 2);
      for (const d of world2Spaces(seed, 'moontrail').dungeons) {
        let prev = c.heightAt(d.door.x, d.door.z);
        for (let a = DOOR_AT - 5; a >= 0; a -= 5) {
          const h = c.heightAt(d.x + d.fx * a, d.z + d.fz * a);
          expect(Math.abs(h - prev), `${seed} ${d.id} at ${a}`).toBeLessThan(3);
          prev = h;
        }
      }
    }
  });

  it('the boss room is the arena the spawn provider serves (dungeons.ts and arenas.ts agree)', () => {
    const st = { seed: 7, mapId: 'moontrail', worldV: 2 } as GameState;
    const arenas = WORLD2_SPAWN_PROVIDER.arenas(st);
    for (const d of world2Spaces(7, 'moontrail').dungeons) {
      const a = arenas.find((x) => x.id === d.boss)!;
      expect([d.x, d.z]).toEqual([a.x, a.z]);
      expect(spaceSlot(d, 'boss')).toMatchObject({ x: d.x, z: d.z });
      expect(Math.hypot(d.door.x - d.x, d.door.z - d.z)).toBeCloseTo(DOOR_AT, 6);
    }
  });

  it('named slots exist; lantern:lake is inside the flooded shrine and is the v2 quest site (on dry ground)', () => {
    const seed = 20260412;
    const c = createHeightContext(seed, 'moontrail', 2);
    const shrine = world2Spaces(seed, 'moontrail').dungeons.find((d) => d.id === 'flooded_shrine')!;
    for (const n of ['door', 'exit', 'boss', 'spawn_1', 'spawn_4', 'puzzle_1', 'puzzle_4']) expect(spaceSlot(shrine, n), n).toBeTruthy();
    const slot = spaceSlot(shrine, 'lantern:lake')!;
    expect(slot).toMatchObject({ kind: 'lantern', along: 65, side: 0 });
    const site = questSitesV2(seed, 'moontrail').find((s) => s.signal === 'lantern:lake')!;
    expect([site.x, site.z]).toEqual([slot.x, slot.z]);
    expect(c.heightAt(site.x, site.z)).toBeGreaterThan(c.waterLevel);
  });

  it('v1 worlds keep V1_SPACES exactly', () => {
    const g = createGame({ seed: 7 } as never);
    expect(JSON.stringify(WORLD2_SPACES.dungeons(g.state))).toBe(JSON.stringify(V1_SPACES.dungeons(g.state)));
  });

  it('round trip in a v2 game: step into the door -> the run starts; leave -> it pauses; come back -> it resumes', () => {
    const g = createGame({ seed: 7, worldV: 2 } as never);
    expect(spaceProvider().name).toBe('world2');
    const d = spaceProvider().dungeons(g.state).find((x) => x.id === 'root_caves')!;
    const door = (d as unknown as { door: { x: number; z: number } }).door;
    const at = (x: number, z: number) => {
      g.state.player.position.x = x;
      g.state.player.position.z = z;
    };
    at(door.x, door.z);
    for (let i = 0; i < 4; i++) g.tick(0.1);
    expect(dungeonRecords(g.state).root_caves?.run).toBe(true);
    at(door.x + d.fx * 400, door.z + d.fz * 400); // exit: far out through the door
    for (let i = 0; i < Math.ceil((AWAY_SEC + 1) / 0.1); i++) g.tick(0.1);
    expect(dungeonRecords(g.state).root_caves?.run).toBe(false);
    at(door.x, door.z);
    for (let i = 0; i < 4; i++) g.tick(0.1);
    expect(dungeonRecords(g.state).root_caves?.run).toBe(true);
  });
});
