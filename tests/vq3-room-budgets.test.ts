/**
 * LIVEOPS VQ3 (COMBAT, server part) — room-server performance and regression budgets (server/world/room-budgets.json).
 * Deterministic numbers (bytes per member per second, save size) are hard budgets. Time is checked as a ratio to a CPU
 * calibration loop (machine-independent) and fails only when two measurements in a row are over (parallel test workers
 * add noise); absolute ms are loose hard ceilings that catch a catastrophe on any machine.
 * The measured table is printed: `npx vitest run tests/vq3-room-budgets.test.ts`.
 */
import { describe, expect, it } from 'vitest';
import budgets from '../server/world/room-budgets.json';
import { ROOM_SCENARIOS, calibrate, measureHub, measureRoom, type HubMeasure, type RoomMeasure } from '../scripts/room-budgets-core.ts';

type B = Record<string, number>;
const budget = (name: string) => (budgets as unknown as Record<string, B>)[name]!;
const line = (m: RoomMeasure | HubMeasure) =>
  `${m.name.padEnd(15)} ${Object.entries(m).filter(([k]) => k !== 'name').map(([k, v]) => `${k} ${typeof v === 'number' ? +v.toFixed(3) : v}`).join(' · ')}`;

describe('VQ3 room-server budgets', () => {
  for (const sc of ROOM_SCENARIOS) {
    it(`${sc.name}: bytes/s per member, save size, step time within budget`, () => {
      const b = budget(sc.name);
      let m = measureRoom(sc, calibrate());
      console.log('VQ3', line(m));
      expect(m.bytesPerSec).toBeLessThanOrEqual(b.bytesPerSec!);
      expect(m.saveBytes).toBeLessThanOrEqual(b.saveBytes!);
      if (sc.fight) expect(m.mobs).toBeGreaterThan(0); // the fight was really on
      if (m.advRatio > b.advRatio!) m = measureRoom(sc, calibrate()); // one retry: a busy worker is not a regression
      expect(m.advRatio).toBeLessThanOrEqual(b.advRatio!);
      expect(m.advMs).toBeLessThanOrEqual(b.advMs!);
    }, 120_000);
  }
  it('hub with 4 Family rooms x 2 sockets: pump time, autosave, bytes per socket within budget', async () => {
    const b = budget('hub-4x2');
    let m = await measureHub(4, 30, calibrate());
    console.log('VQ3', line(m));
    expect(m.bytesPerSec).toBeLessThanOrEqual(b.bytesPerSec!);
    if (m.pumpRatio > b.pumpRatio!) m = await measureHub(4, 30, calibrate());
    expect(m.pumpRatio).toBeLessThanOrEqual(b.pumpRatio!);
    expect(m.pumpMs).toBeLessThanOrEqual(b.pumpMs!);
    expect(m.autosaveMs).toBeLessThanOrEqual(b.autosaveMs!);
  }, 120_000);
});
