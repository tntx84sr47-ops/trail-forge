import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

describe('strafe / forward mapping', () => {
  it('yaw 0: stick right (+x) moves +X, stick forward (+z) moves +Z', () => {
    const g = createGame({ seed: 9 });
    g.command({ type: 'look', yaw: 0, pitch: 0 });
    const x0 = g.state.player.position.x;
    const z0 = g.state.player.position.z;
    g.command({ type: 'move', x: 1, z: 0 });
    g.tick(0.5);
    expect(g.state.player.position.x - x0).toBeGreaterThan(0.5);
    expect(Math.abs(g.state.player.position.z - z0)).toBeLessThan(0.35);

    const g2 = createGame({ seed: 9 });
    g2.command({ type: 'look', yaw: 0, pitch: 0 });
    const x1 = g2.state.player.position.x;
    const z1 = g2.state.player.position.z;
    g2.command({ type: 'move', x: 0, z: 1 });
    g2.tick(0.5);
    expect(g2.state.player.position.z - z1).toBeGreaterThan(0.5);
    expect(Math.abs(g2.state.player.position.x - x1)).toBeLessThan(0.35);
  });
});
