/* COMBAT K16 — party grace window: members who arrive in the first 5 s of a boss encounter still count for its bar. */
import { describe, expect, it } from 'vitest';
import { ARENAS } from '../shared/combat/arenas.ts';
import { BOSS_DEFS, PARTY_GRACE_SEC, bossesOf, partyBarMul, partyRescale } from '../shared/combat/bosses.ts';

const A = ARENAS.find((a) => a.id === 'boss_breakwood')!;

describe('K16 partyRescale (pure)', () => {
  it('grows max and bar by the same points (damage done stays done); never down', () => {
    expect(partyRescale(2280, 2280, 1, 2)).toEqual({ bar: 3420, barMax: 3420, party: 2 });
    expect(partyRescale(2000, 2280, 1, 2)).toEqual({ bar: 3140, barMax: 3420, party: 2 }); // 280 already done
    expect(partyRescale(3420, 3420, 2, 4)).toEqual({ bar: 5700, barMax: 5700, party: 4 });
    expect(partyRescale(3000, 3420, 2, 1)).toEqual({ bar: 3000, barMax: 3420, party: 2 });
    expect(partyRescale(3000, 3420, 2, 2)).toEqual({ bar: 3000, barMax: 3420, party: 2 });
    expect([1, 2, 3].map(partyBarMul)).toEqual([1, 1.5, 2]);
  });
});

async function room(mode: 'hardcore' | 'family', lateAt: number) {
  const { RoomSim } = await import('../server/world/room-sim.ts');
  const r = new RoomSim({ seed: 41, hardcore: mode === 'hardcore' });
  r.join('ann', { profile: 'adult', char: 'hero' });
  r.join('max', { profile: 'adult', char: 'hero' });
  const st = r.game.state;
  if (mode === 'hardcore') st.familyMode = false;
  r.place('max', A.x - 120, A.z, 0);
  r.place('ann', A.x + 3, A.z, 0);
  for (let i = 0; i < 200 && !bossesOf(st).some((b) => b.id === A.id); i++) r.advance(0.05);
  const b = bossesOf(st).find((x) => x.id === A.id)!;
  const max0 = b.barMax;
  for (let t = 0; t < lateAt; t += 0.05) r.advance(0.05);
  r.place('max', A.x - 3, A.z, 0);
  for (let i = 0; i < 20; i++) r.advance(0.05);
  return { b, max0 };
}

describe('K16 on the room server', () => {
  it('Hardcore: a member who walks in 2 s after the boss arrived raises the bar once (×1.5)', async () => {
    const { b, max0 } = await room('hardcore', 2);
    expect(max0).toBe(Math.max(BOSS_DEFS[A.id]!.hp, BOSS_DEFS[A.id]!.calm));
    expect(b.barMax).toBe(Math.round(max0 * 1.5));
    expect(b.pt).toBe(2);
  });
  it('Hardcore: after the grace window a late member changes nothing', async () => {
    const { b, max0 } = await room('hardcore', PARTY_GRACE_SEC + 2);
    expect(b.barMax).toBe(max0);
  });
  it('Family / Classic: never re-scaled', async () => {
    const { b, max0 } = await room('family', 2);
    expect(b.barMax).toBe(max0);
  });
});
