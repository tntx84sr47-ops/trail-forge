import { describe, expect, it } from 'vitest';
import { DUNGEON_DEFS, DOOR_AT } from '../shared/combat/dungeons.ts';
import { toWorld, type DungeonSpace } from '../shared/combat/space-provider.ts';
import { dungeonArtLayout, RING_N, RING_R, yawAlong } from '../shared/dungeon-art-layout.ts';

const space = (x: number, z: number): DungeonSpace => {
  const l = Math.hypot(x, z) || 1;
  return { id: 't', entrance: 'e', chapter: null, region: 'r', mapId: 'm', boss: null, holds: [], x, z, fx: -x / l, fz: -z / l } as DungeonSpace;
};

describe('ART-INT-2 dungeon art layout', () => {
  const spots = [space(400, 200), space(-300, 500), space(10, -700), space(-650, -80)];
  it('is deterministic and finite for every dungeon at several places', () => {
    for (const def of Object.values(DUNGEON_DEFS)) for (const d of spots) {
      const a = dungeonArtLayout(d, def), b = dungeonArtLayout(d, def);
      expect(a).toEqual(b);
      for (const m of a) { expect(Number.isFinite(m.x + m.z + m.yaw)).toBe(true); expect(['floor', 'wall', 'doorway']).toContain(m.id); }
    }
  });
  it('one doorway at the door, four wall stubs beside it, 9 floor tiles and a broken ring per room', () => {
    for (const def of Object.values(DUNGEON_DEFS)) {
      const d = spots[0]!;
      const mods = dungeonArtLayout(d, def);
      const door = toWorld(d, DOOR_AT);
      const doorways = mods.filter((m) => m.id === 'doorway');
      expect(doorways).toHaveLength(1);
      expect(Math.hypot(doorways[0]!.x - door.x, doorways[0]!.z - door.z)).toBeLessThan(1e-9);
      expect(mods.filter((m) => m.id === 'floor')).toHaveLength(9 * def.rooms.length);
      const walls = mods.filter((m) => m.id === 'wall').length - 4;
      expect(walls).toBeLessThan(RING_N * def.rooms.length); // gaps exist
      expect(walls).toBeGreaterThan(RING_N * def.rooms.length * 0.5); // but it is still a ring
    }
  });
  it('leaves the way in and the way on open: no ring wall on the path axis', () => {
    const d = spots[1]!;
    for (const def of Object.values(DUNGEON_DEFS)) for (const r of def.rooms) {
      const c = toWorld(d, r.at, r.side ?? 0);
      for (const sgn of [1, -1]) {
        const gx = c.x + d.fx * RING_R * sgn, gz = c.z + d.fz * RING_R * sgn;
        const hit = dungeonArtLayout(d, def).some((m) => m.id === 'wall' && Math.hypot(m.x - gx, m.z - gz) < 1.2);
        expect(hit).toBe(false);
      }
    }
  });
  it('ring walls are tangent to the ring (yaw turns the wall width along the tangent)', () => {
    const d = spots[2]!;
    const def = Object.values(DUNGEON_DEFS)[0]!;
    const r = def.rooms[0]!;
    const c = toWorld(d, r.at, r.side ?? 0);
    for (const m of dungeonArtLayout(d, def)) {
      if (m.id !== 'wall' || Math.abs(Math.hypot(m.x - c.x, m.z - c.z) - RING_R) > 1e-6) continue;
      const wx = Math.cos(m.yaw), wz = -Math.sin(m.yaw); // local x in the world
      const rx = (m.x - c.x) / RING_R, rz = (m.z - c.z) / RING_R;
      expect(Math.abs(wx * rx + wz * rz)).toBeLessThan(1e-9); // perpendicular to the radius
    }
    expect(yawAlong(1, 0)).toBeCloseTo(0);
  });
});
