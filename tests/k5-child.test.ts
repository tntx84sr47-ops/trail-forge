import { describe, it, expect } from 'vitest';
import { createGame, serializeState } from '../shared/index.ts';

function game() {
  const g = createGame({ seed: 7, mapId: 'moontrail' });
  for (let i = 0; i < 5; i++) g.tick(0.1);
  return g;
}
const dist = (g: ReturnType<typeof game>, x: number, z: number) =>
  Math.hypot(g.state.player.position.x - x, g.state.player.position.z - z);

describe('K5 child profile mode', () => {
  it('walkTo is ignored outside child mode', () => {
    const g = game();
    g.command({ type: 'walkTo', x: 10, z: 10 });
    expect(g.state.walkTarget).toBeNull();
  });

  it('tap-to-walk brings the child to the point, no stamina drain, stops by itself', () => {
    const g = game();
    g.command({ type: 'setChildMode', on: true });
    const p = g.state.player.position;
    const tx = p.x + 9;
    const tz = p.z + 6;
    const sta = g.state.vitals.stamina;
    g.command({ type: 'walkTo', x: tx, z: tz });
    expect(g.state.walkTarget).not.toBeNull();
    for (let i = 0; i < 120 && g.state.walkTarget; i++) g.tick(0.1);
    expect(g.state.walkTarget).toBeNull();
    expect(dist(g, tx, tz)).toBeLessThan(2);
    expect(g.state.vitals.stamina).toBeGreaterThanOrEqual(sta - 0.5);
  });

  it('child auto-run is faster than walking and sprint-free', () => {
    const run = (kid: boolean) => {
      const g = game();
      g.command({ type: 'setChildMode', on: kid });
      const x0 = g.state.player.position.x;
      const z0 = g.state.player.position.z;
      for (let i = 0; i < 10; i++) {
        g.command({ type: 'move', x: 0, z: 1 });
        g.tick(0.1);
      }
      return Math.hypot(g.state.player.position.x - x0, g.state.player.position.z - z0);
    };
    expect(run(true)).toBeGreaterThan(run(false) * 1.2);
  });

  it('a real stick push cancels the tap walk', () => {
    const g = game();
    g.command({ type: 'setChildMode', on: true });
    g.command({ type: 'walkTo', x: g.state.player.position.x + 30, z: g.state.player.position.z });
    g.tick(0.1);
    g.command({ type: 'move', x: 0.8, z: 0 });
    g.tick(0.1);
    expect(g.state.walkTarget).toBeNull();
  });

  it('child mode survives save and load; turning it off clears the target', () => {
    const g = game();
    g.command({ type: 'setChildMode', on: true });
    const code = serializeState(g.state);
    const g2 = createGame({ seed: 7, mapId: 'moontrail' });
    g2.command({ type: 'importSave', code });
    expect(g2.state.childMode).toBe(true);
    g.command({ type: 'walkTo', x: g.state.player.position.x + 20, z: g.state.player.position.z });
    g.command({ type: 'setChildMode', on: false });
    expect(g.state.walkTarget).toBeNull();
  });
});
