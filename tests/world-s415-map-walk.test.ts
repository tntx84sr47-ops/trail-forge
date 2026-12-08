/**
 * S-415d853: the child-mode world map turns a tap into the same `walkTo` command as a tap on the ground. This pins that
 * a far target (a village ~330 m away, much farther than a ground tap) is reached on the planned route (the e2e
 * tests/e2e/world-s415-map-walk.spec.ts covers the real taps).
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';

describe('S-415d853 child map tap → walk', () => {
  it('a child walks to the nearest village (~330 m) on the planned route and arrives', () => {
    const g = createGame({ seed: 1, worldV: 2 } as never);
    const p = g.state.player.position;
    const vs = (g.state as unknown as { villages: { center: { x: number; z: number } }[] }).villages;
    const v = [...vs].sort((a, b) => Math.hypot(a.center.x - p.x, a.center.z - p.z) - Math.hypot(b.center.x - p.x, b.center.z - p.z))[0]!;
    const d0 = Math.hypot(v.center.x - p.x, v.center.z - p.z);
    expect(d0).toBeGreaterThan(150);
    g.command({ type: 'setChildMode', on: true });
    for (let i = 0; i < 3; i++) g.tick(0.05);
    g.command({ type: 'walkTo', x: v.center.x, z: v.center.z });
    expect(g.state.walkTarget).toBeTruthy();
    let ticks = 0;
    for (; ticks < 3000 && g.state.walkTarget; ticks++) g.tick(0.05);
    const d1 = Math.hypot(v.center.x - p.x, v.center.z - p.z);
    expect(g.state.walkTarget, 'the walk ended').toBeNull();
    expect(d1, 'arrived at the village (village centres can be inside a fence: within 12 m)').toBeLessThan(12);
  });

  it('an adult walkTo does nothing (the map tap is child-only)', () => {
    const g = createGame({ seed: 1, worldV: 2 } as never);
    g.command({ type: 'setChildMode', on: false });
    g.command({ type: 'walkTo', x: 50, z: 50 });
    expect(g.state.walkTarget).toBeNull();
  });

});
