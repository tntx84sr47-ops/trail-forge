import { describe, it, expect } from 'vitest';
import { createGame, forwardOf, rightOf } from '../shared/index.ts';

const YAWS = [0, Math.PI / 2, Math.PI, -Math.PI / 2, 1.1];

function dot(ax: number, az: number, bx: number, bz: number) {
  return ax * bx + az * bz;
}

describe('controls-direction (wish vs rightOf/forwardOf)', () => {
  for (const yaw of YAWS) {
    it(`yaw ${yaw.toFixed(2)}: +x moves along rightOf`, () => {
      const g = createGame({ seed: 11 });
      g.command({ type: 'look', yaw, pitch: 0 });
      const x0 = g.state.player.position.x;
      const z0 = g.state.player.position.z;
      g.command({ type: 'move', x: 1, z: 0 });
      g.tick(0.5);
      const dx = g.state.player.position.x - x0;
      const dz = g.state.player.position.z - z0;
      const r = rightOf(yaw);
      expect(dot(dx, dz, r.x, r.z)).toBeGreaterThan(0.5);
    });

    it(`yaw ${yaw.toFixed(2)}: +z moves along forwardOf`, () => {
      const g = createGame({ seed: 11 });
      g.command({ type: 'look', yaw, pitch: 0 });
      const x0 = g.state.player.position.x;
      const z0 = g.state.player.position.z;
      g.command({ type: 'move', x: 0, z: 1 });
      g.tick(0.5);
      const dx = g.state.player.position.x - x0;
      const dz = g.state.player.position.z - z0;
      const f = forwardOf(yaw);
      expect(dot(dx, dz, f.x, f.z)).toBeGreaterThan(0.5);
    });

    it(`yaw ${yaw.toFixed(2)}: −x moves along −rightOf`, () => {
      const g = createGame({ seed: 11 });
      g.command({ type: 'look', yaw, pitch: 0 });
      const x0 = g.state.player.position.x;
      const z0 = g.state.player.position.z;
      g.command({ type: 'move', x: -1, z: 0 });
      g.tick(0.5);
      const dx = g.state.player.position.x - x0;
      const dz = g.state.player.position.z - z0;
      const r = rightOf(yaw);
      expect(dot(dx, dz, -r.x, -r.z)).toBeGreaterThan(0.5);
    });
  }

  it('A/D keyboard equivalent: KeyD maps to +moveX / KeyA to −moveX via same wish', () => {
    // DesktopInput writes moveX ±1; shared wish must treat that as ±right
    const g = createGame({ seed: 12 });
    g.command({ type: 'look', yaw: 0, pitch: 0 });
    const x0 = g.state.player.position.x;
    g.command({ type: 'move', x: 1, z: 0 }); // KeyD
    g.tick(0.5);
    expect(dot(g.state.player.position.x - x0, 0, rightOf(0).x, rightOf(0).z)).toBeGreaterThan(0.5);

    const g2 = createGame({ seed: 12 });
    g2.command({ type: 'look', yaw: 0, pitch: 0 });
    const x1 = g2.state.player.position.x;
    g2.command({ type: 'move', x: -1, z: 0 }); // KeyA
    g2.tick(0.5);
    expect(dot(g2.state.player.position.x - x1, 0, -rightOf(0).x, -rightOf(0).z)).toBeGreaterThan(0.5);
  });
});
