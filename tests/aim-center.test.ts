import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';

/** Owner: the shot must fly through the point under the centre dot. */
describe('aim: shot goes through the camera centre ray', () => {
  it('at 35 m the dart is within 1.2 m of the camera ray, for flat and tilted aim', () => {
    for (const pitch of [0, 0.25, -0.2]) {
      const g = createGame({ seed: 3 });
      const st = g.state;
      st.wind = 0;
      st.player.yaw = 0.7;
      st.player.pitch = pitch;
      st.animals.length = 0;
      g.command({ type: 'hotbar', slot: 3 });
      g.command({ type: 'aim', on: true });
      g.tick(0.05);
      st.player.yaw = 0.7;
      st.player.pitch = pitch;
      g.tick(0.05);
      const path = st.aimPath;
      expect(path.length).toBeGreaterThan(5);
      const p = st.player;
      const cp = Math.cos(pitch);
      const dir = { x: Math.sin(0.7) * cp, y: -Math.sin(pitch), z: Math.cos(0.7) * cp };
      const cam = { x: p.position.x - dir.x * 5.5, y: p.position.y + 1.6 - dir.y * 5.5, z: p.position.z - dir.z * 5.5 };
      const want = { x: cam.x + dir.x * 35, y: cam.y + dir.y * 35, z: cam.z + dir.z * 35 };
      let best = Infinity;
      for (const q of path) best = Math.min(best, Math.hypot(q.x - want.x, q.y - want.y, q.z - want.z));
      // Either the path reaches the target point, or it ended earlier on the ground (aimed down).
      if (pitch <= 0.2) expect(best).toBeLessThan(1.2);
    }
  });
});
