import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { camLineBlocked, viewBlockers } from '../shared/world/spawn-view.ts';

/** W32 (S-883adec): every v2 guest slot starts seeing itself (no camp tree / tent on the camera line); the host's framed opening view stays. */
const blocked = (st: any, p: any) => camLineBlocked(viewBlockers(st, p.position.x, p.position.z), p.position.x, p.position.z, p.yaw);

describe('W32 spawn view', () => {
  for (const seed of [1, 7, 42, 2026]) {
    it(`v2 seed ${seed}: 5 guests start with a clear camera line, facing near the planned way`, () => {
      const g = createGame({ seed, worldV: 2 } as any);
      const st: any = g.state;
      st.familyMode = true; // a child guest may join
      const planned = Math.atan2(st.lake.x, st.lake.z - 4);
      for (let n = 1; n <= 5; n++) expect((g as any).addPlayer('g' + n, { profile: n === 3 ? 'child' : 'adult', char: n % 2 ? 'hero' : 'jacqueline' })).toBe(true);
      expect(st.player.yaw).toBe(planned); // the host's opening view (tent + fire) is unchanged
      const all = Object.values(st.slices).map((s: any) => s.player);
      expect(all.length).toBe(5);
      for (const p of all) {
        expect(blocked(st, p)).toBe(0);
        const d = Math.abs(Math.atan2(Math.sin(p.yaw - planned), Math.cos(p.yaw - planned)));
        expect(d).toBeLessThanOrEqual(Math.PI / 2 + 1e-9); // still roughly toward the lake, not turned round
      }
    });
  }
  it('v1 keeps the planned spawn yaw (family worlds untouched)', () => {
    const g = createGame({ seed: 7, worldV: 1 } as any);
    const st: any = g.state;
    expect(st.player.yaw).toBe(Math.atan2(st.lake.x, st.lake.z - 4));
    (g as any).addPlayer('g1', { profile: 'adult', char: 'jacqueline' });
    expect(st.slices.g1.player.yaw).toBe(st.player.yaw);
  });
});
