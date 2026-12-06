import { describe, expect, it } from 'vitest';
import { PLAYER_BODY_R, pushOutOfSolids } from '../shared/world/player-solids.ts';
import { SOLID_R } from '../shared/world/village-solids.ts';

const village = (stage: 'done' | 'walls', type = 'house') =>
  ({
    id: 'v-test-' + stage + type,
    center: { x: 0, z: 0 },
    radius: 30,
    buildings: [{ type, x: 10, z: 0, stage }],
  }) as never;

describe('player solids', () => {
  it('pushes the player out of a finished house along the line from its centre', () => {
    const p = { x: 9, z: 0 };
    expect(pushOutOfSolids(p, [village('done')])).toBe(true);
    expect(Math.hypot(p.x - 10, p.z)).toBeCloseTo(SOLID_R.house! + PLAYER_BODY_R, 5);
    expect(p.x).toBeLessThan(10);
  });
  it('leaves a building under construction and open ground alone', () => {
    const p = { x: 10, z: 0 };
    expect(pushOutOfSolids(p, [village('walls')])).toBe(false);
    const q = { x: 20, z: 5 };
    expect(pushOutOfSolids(q, [village('done')])).toBe(false);
    expect(q).toEqual({ x: 20, z: 5 });
  });
  it('a hero standing exactly in the centre is moved out, not stuck or NaN', () => {
    const p = { x: 10, z: 0 };
    expect(pushOutOfSolids(p, [village('done')])).toBe(true);
    expect(Number.isFinite(p.x) && Number.isFinite(p.z)).toBe(true);
    expect(Math.hypot(p.x - 10, p.z)).toBeGreaterThanOrEqual(SOLID_R.house!);
  });
  it('walking into the wall slides along it and never ends up inside', () => {
    const p = { x: 4, z: 1.5 };
    for (let i = 0; i < 200; i++) {
      p.x += 0.05; // walk +x at about 3 m/s
      pushOutOfSolids(p, [village('done')]);
      expect(Math.hypot(p.x - 10, p.z - 0)).toBeGreaterThanOrEqual(SOLID_R.house! - 1e-6);
    }
  });
});

describe('player solids in the game loop', () => {
  it('a hero put inside a finished house is outside its footprint after a tick, and cannot walk back in', async () => {
    const { createGame } = await import('../shared/create-game.ts');
    const g = createGame({ seed: 7, worldV: 1 });
    for (let i = 0; i < 50; i++) g.tick(0.1);
    const v = g.state.villages.find((x) => x.buildings.some((b) => b.stage === 'done' && SOLID_R[b.type]))!;
    expect(v).toBeTruthy();
    const b = v.buildings.find((x) => x.stage === 'done' && SOLID_R[x.type])!;
    const r = SOLID_R[b.type]!;
    const p = g.state.player;
    p.position.x = b.x + 0.2;
    p.position.z = b.z;
    g.tick(0.05);
    expect(Math.hypot(p.position.x - b.x, p.position.z - b.z)).toBeGreaterThanOrEqual(r - 1e-6);
    // run straight at the building centre for 6 s
    p.position.x = b.x - r - 6;
    p.position.z = b.z;
    p.yaw = Math.PI / 2; // forward = (sin yaw, cos yaw) = +x
    g.command({ type: 'move', x: 0, z: 1, sprint: true });
    for (let i = 0; i < 60; i++) {
      g.tick(0.1);
      expect(Math.hypot(p.position.x - b.x, p.position.z - b.z)).toBeGreaterThanOrEqual(r - 1e-6);
    }
  });
});
