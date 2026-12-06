/* COMBAT K2 fix: quiet hours (parental, 21:00–07:00 by default) read the hour through `new Date()`, which the
   recorded-room clock stub (Date.now) did not cover. A fight recorded just before 21:00 and replayed after it got a
   different audio volume → a different world hash (CI red on 844051a at 21:00 UTC). Now the hour comes from Date.now,
   so the recorded virtual clock decides, in the record and in every replay. */
import { describe, expect, it } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { inQuietHours, defaultParental } from '../shared/parental.ts';

const at = (h: number, m: number, s: number, ms = 0) => {
  const d = new Date();
  d.setHours(h, m, s, ms);
  return d.getTime();
};

describe('K2: quiet hours follow the room clock', () => {
  it('inQuietHours reads Date.now (so a stubbed clock decides)', () => {
    const real = Date.now;
    const p = defaultParental();
    try {
      Date.now = () => at(22, 0, 0);
      expect(inQuietHours(p)).toBe(true);
      Date.now = () => at(12, 0, 0);
      expect(inQuietHours(p)).toBe(false);
    } finally {
      Date.now = real;
    }
  });

  it('a room recorded across 21:00 replays bit-identically, and the volume cap lands on the virtual 21:00', () => {
    // the room clock is clock0 + tick × 50 ms: start 0.5 s before 21:00
    const sim = new RoomSim({ seed: 7, record: true, clock0: at(20, 59, 59, 500) });
    sim.join('a', { profile: 'adult', char: 'hero' });
    while (sim.game.state.tickNo < 5) sim.advance(0.05);
    expect(sim.game.state.audio.master).toBe(0.7); // 20:59:59.75 on the room clock: not quiet yet
    while (sim.game.state.tickNo < 20) sim.advance(0.05);
    expect(sim.game.state.audio.master).toBe(0.45); // 21:00:00.5: quiet hours cap the volume
    const out = RoomSim.replay(sim.log!);
    expect(out.firstBad).toBe(null);
    expect(out.ok).toBe(true);
  });
});
