import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/index.ts';
import { aimCamera } from '../shared/aim.ts';

/** Owner: the shot must fly through the point under the centre dot. */
describe('aim (PUBG/Rust style): shot goes through the over-the-shoulder camera centre ray', () => {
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
      const cam = aimCamera({ yaw: 0.7, pitch, x: p.position.x, y: p.position.y, z: p.position.z }, true);
      const want = { x: cam.x + cam.dir.x * 35, y: cam.y + cam.dir.y * 35, z: cam.z + cam.dir.z * 35 };
      let best = Infinity;
      for (const q of path) best = Math.min(best, Math.hypot(q.x - want.x, q.y - want.y, q.z - want.z));
      // Either the path reaches the target point, or it ended earlier on the ground (aimed down).
      if (pitch <= 0.2) expect(best).toBeLessThan(1.2);
    }
  });
});

describe('aim: pointing the centre dot at an animal captures it (hip and aimed, near and far)', () => {
  for (const aim of [false, true])
    for (const d of [6, 12, 20, 30]) {
      it(`${aim ? 'aimed' : 'hip'} at ${d} m`, () => {
        const g = createGame({ seed: 5 });
        const st = g.state;
        st.wind = 0;
        const prey = st.animals.find((a) => a.kind === 'deer') ?? st.animals[0]!;
        st.animals.length = 0;
        st.animals.push(prey);
        const p = st.player;
        p.position.x = 0;
        p.position.z = 0;
        p.position.y = g.heightAt(0, 0);
        prey.x = 0.01 + Math.sin(0.4) * d;
        prey.z = Math.cos(0.4) * d;
        prey.y = g.heightAt(prey.x, prey.z);
        g.command({ type: 'hotbar', slot: 3 });
        if (aim) g.command({ type: 'aim', on: true });
        // solve yaw/pitch so the camera ray passes through the body centre
        let yaw = 0.4;
        let pitch = 0;
        for (let k = 0; k < 12; k++) {
          const c = aimCamera({ yaw, pitch, x: p.position.x, y: p.position.y, z: p.position.z }, true);
          const tx = prey.x - c.x;
          const ty = prey.y + 0.9 - c.y;
          const tz = prey.z - c.z;
          yaw = Math.atan2(tx, tz);
          pitch = -Math.atan2(ty, Math.hypot(tx, tz));
        }
        p.yaw = yaw;
        p.pitch = pitch;
        g.tick(0.02);
        p.yaw = yaw;
        p.pitch = pitch;
        const before = st.captureScore;
        g.command({ type: 'fire' });
        for (let i = 0; i < 80; i++) g.tick(0.02);
        expect(st.captureScore).toBeGreaterThan(before);
      });
    }
});
