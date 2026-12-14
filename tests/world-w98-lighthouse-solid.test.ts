/* WORLD W98 LIGHTHOUSE-SOLID (S-57fb35b): the lighthouse tower is solid for the player, at the very site LIVEOPS draws it. */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { PLAYER_BODY_R } from '../shared/world/player-solids.ts';
import { LIGHTHOUSE, TOWER_SOLID_R, landmarkSolids, lighthouseAt, pushOutOfLandmarks } from '../shared/world/landmark-solids.ts';
import { LANTERN_SIGNAL, MAP_ID, OFFSET_M, towerSite } from '../client/src/render/lighthouse-model.ts';
import { questSites, questSitesV2 } from '../shared/quest-sites.ts';

describe('W98 lighthouse solid', () => {
  it('the shared rule matches the drawn tower (lighthouse-model towerSite) on Florida v1 and v2, several seeds', () => {
    expect(LIGHTHOUSE.mapId).toBe(MAP_ID);
    expect(LIGHTHOUSE.signal).toBe(LANTERN_SIGNAL);
    expect(LIGHTHOUSE.offsetM).toBe(OFFSET_M);
    for (const worldV of [1, 2] as const) {
      for (const seed of [1, 42, 777]) {
        const g = createGame({ seed, mapId: 'florida', worldV } as never);
        const sites = worldV === 2 ? questSitesV2(seed, 'florida') : questSites(1);
        const lantern = sites.find((s) => s.signal === LANTERN_SIGNAL)!;
        const drawn = towerSite(lantern, g.heightAt);
        const solid = landmarkSolids(g.state, g.heightAt);
        expect(solid).toHaveLength(1);
        expect(solid[0]!.x).toBeCloseTo(drawn.x, 6);
        expect(solid[0]!.z).toBeCloseTo(drawn.z, 6);
        expect(lighthouseAt(lantern, g.heightAt).x).toBeCloseTo(drawn.x, 6);
      }
    }
  });

  it('no landmark on the other map', () => {
    const g = createGame({ seed: 42, mapId: 'moontrail', worldV: 2 } as never);
    expect(landmarkSolids(g.state, g.heightAt)).toHaveLength(0);
  });

  it('pushes the player out to the tower edge + body radius, sliding along it; outside stays put', () => {
    const t = [{ x: 10, z: 10, r: TOWER_SOLID_R }];
    const p = { x: 11, z: 10 };
    expect(pushOutOfLandmarks(p, t)).toBe(true);
    expect(Math.hypot(p.x - 10, p.z - 10)).toBeCloseTo(TOWER_SOLID_R + PLAYER_BODY_R);
    expect(p.z).toBeCloseTo(10); // straight out along the centre line
    const q = { x: 10 + TOWER_SOLID_R + 1, z: 10 };
    expect(pushOutOfLandmarks(q, t)).toBe(false);
    expect(q.x).toBe(10 + TOWER_SOLID_R + 1);
  });

  it('in the game, walking straight at the tower stops at its wall (Florida v2)', () => {
    const g = createGame({ seed: 42, mapId: 'florida', worldV: 2 } as never);
    const [c] = landmarkSolids(g.state, g.heightAt);
    const p = g.state.player.position;
    p.x = c!.x - 12;
    p.z = c!.z;
    p.y = g.heightAt(p.x, p.z) + 1;
    let closest = Infinity;
    for (let i = 0; i < 80; i++) {
      // a stick pushed straight at the tower, whatever the camera does: steer the move toward it every tick
      const dx = c!.x - p.x, dz = c!.z - p.z, d = Math.hypot(dx, dz) || 1;
      g.state.player.yaw = Math.atan2(dx, dz);
      g.command({ type: 'move', x: 0, z: 1 });
      g.tick(0.1);
      closest = Math.min(closest, Math.hypot(p.x - c!.x, p.z - c!.z));
      void d;
    }
    expect(closest).toBeLessThan(TOWER_SOLID_R + PLAYER_BODY_R + 0.5); // it really walked up to the wall
    expect(closest).toBeGreaterThanOrEqual(TOWER_SOLID_R + PLAYER_BODY_R - 0.05); // and not into it
  });
});
