/* COMBAT — room-sim builds the wire form of the world once per state change and shares it between viewers' frames
   (before: serialize + parse + round per viewer; v2 world, 4 players: 30 ms → ~9 ms per emission). The frames must be
   exactly what a fresh build would give, and no state change may be missed. */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';

const IDS = ['ann', 'bob', 'kid', 'max'];
function room(v: 1 | 2) {
  const r = new RoomSim({ seed: 13, worldV: v });
  IDS.forEach((id, i) => r.join(id, { profile: i === 2 ? 'child' : 'adult', char: i === 2 ? 'jacqueline' : 'hero' }));
  IDS.forEach((id) => r.addViewer(id));
  return r;
}

describe('shared frame state', () => {
  it.each([1, 2] as const)('v%s: frames with the shared state are identical to frames built fresh for every viewer', (v) => {
    const a = room(v);
    const b = room(v);
    for (let k = 0; k < 40; k++) {
      for (const r of [a, b]) {
        IDS.forEach((id, i) => r.command(id, { type: 'move', x: Math.sin(k * 0.4 + i), z: Math.cos(k * 0.3 + i) } as never));
        r.advance(0.25);
        r.takeEvents();
      }
      for (const id of IDS) {
        const fa = a.frame(id);
        b.invalidate(); // force a fresh build for every viewer (the old behaviour)
        const fb = b.frame(id);
        expect(JSON.stringify(fa), `frame ${k} ${id}`).toBe(JSON.stringify(fb));
      }
    }
  });

  it('the world is serialized once per emission, not once per viewer', () => {
    const r = room(2);
    r.advance(0.25);
    let n = 0;
    const g = r.game as unknown as { serialize: () => string };
    const orig = g.serialize.bind(g);
    g.serialize = () => (n++, orig());
    IDS.forEach((id) => r.frame(id));
    expect(n).toBe(1);
  });

  it('a command between two viewers\' frames in the same tick reaches the next frame', () => {
    const r = room(1);
    r.advance(0.25);
    IDS.forEach((id) => r.frame(id));
    r.frame('ann');
    r.command('bob', { type: 'setHotbarItem', slot: 4, itemId: 'lasso' } as never);
    const f = r.frame('kid');
    expect(JSON.stringify(f)).toContain('lasso');
  });

  it('a direct edit of game.state shows after invalidate()', () => {
    const r = room(1);
    r.advance(0.25);
    IDS.forEach((id) => r.frame(id));
    r.game.state.coins += 777;
    r.invalidate();
    expect(JSON.stringify(r.frame('ann'))).toContain(String(r.game.state.coins));
  });
});
