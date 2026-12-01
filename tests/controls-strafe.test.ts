import { describe, it, expect } from 'vitest';
import { createGame, rightOf, forwardOf } from '../shared/index.ts';

describe('strafe / forward mapping', () => {
  it('yaw 0: stick right (+x) moves along rightOf(0), forward (+z) along +Z', () => {
    const g = createGame({ seed: 9 });
    g.command({ type: 'look', yaw: 0, pitch: 0 });
    const x0 = g.state.player.position.x;
    const z0 = g.state.player.position.z;
    g.command({ type: 'move', x: 1, z: 0 });
    g.tick(0.5);
    const r = rightOf(0);
    const dx = g.state.player.position.x - x0;
    const dz = g.state.player.position.z - z0;
    expect(dx * r.x + dz * r.z).toBeGreaterThan(0.5);

    const g2 = createGame({ seed: 9 });
    g2.command({ type: 'look', yaw: 0, pitch: 0 });
    const x1 = g2.state.player.position.x;
    const z1 = g2.state.player.position.z;
    g2.command({ type: 'move', x: 0, z: 1 });
    g2.tick(0.5);
    const f = forwardOf(0);
    const dx2 = g2.state.player.position.x - x1;
    const dz2 = g2.state.player.position.z - z1;
    expect(dx2 * f.x + dz2 * f.z).toBeGreaterThan(0.5);
  });
});
