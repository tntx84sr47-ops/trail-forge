/**
 * WORLD W5b — travellers' pack horses (shared/world/pack-horses.ts): some travellers lead one (never an elder); it walks
 * their own path a few metres behind, waits behind them while they drink or sit, never jumps over a whole cycle (the
 * wrap included), and during the village rest stands tied at that village's hitching rail, led there and back.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { createHeightContext } from '../shared/terrain.ts';
import { TRAVEL, travellerAt, travellerPlans, travellerWhen } from '../shared/world/travellers.ts';
import { PACK, hasPackHorse, packHorseAt, type TieSpot } from '../shared/world/pack-horses.ts';
import { HITCH, rails, railSlot } from '../shared/world/horse-hitch.ts';

describe('W5b pack horses', () => {
  const g = createGame({ seed: 7, worldV: 2, mapId: 'moontrail' } as never);
  g.tick(0.5);
  const c = createHeightContext(7, 'moontrail', 2);
  const plans = travellerPlans(c);
  const tieAt = (vid: string): TieSpot | null => {
    const r = rails(g.state).find((q) => q.id === `rail:${vid}`);
    return r ? railSlot(r, HITCH.slots - 1) : null;
  };
  const withHorse = plans.filter((p, i) => hasPackHorse(p, i));

  it('some travellers lead a pack horse, never an elder', () => {
    expect(withHorse.length).toBeGreaterThan(0);
    expect(withHorse.length).toBeLessThan(plans.length);
    for (const p of withHorse) expect(p.elder).toBe(false);
  });

  it('a few metres behind on the path; waits behind at stops; no jump over a whole cycle', () => {
    const dt = 0.5;
    const tieMax = (PACK.railR / PACK.tieWalk) * 1.5 * dt + 0.05;
    for (const p of withHorse) {
      let prev = packHorseAt(p, -dt, tieAt);
      let behindStops = 0;
      for (let t = 0; t <= p.cycle + dt; t += dt) {
        const h = packHorseAt(p, t, tieAt);
        const tr = travellerAt(p, t);
        const step = Math.hypot(h.x - prev.x, h.z - prev.z);
        expect(step).toBeLessThanOrEqual(Math.max(TRAVEL.speed * dt + 0.05, tieMax));
        if (!h.tied && !(tr.at && (tr.at === p.to || tr.at === p.from))) {
          // never farther than the lag (a straight line is never longer than the path), never on top of them
          expect(Math.hypot(h.x - tr.x, h.z - tr.z)).toBeLessThanOrEqual(PACK.lag + 0.05);
          if (tr.clip !== 'walk') {
            expect(h.clip).toBe('idle');
            behindStops++;
          }
        }
        prev = h;
      }
      expect(behindStops).toBeGreaterThan(0);
    }
  });

  it('tied at the village rail during the rest, led there and back', () => {
    let tiedSeen = 0;
    for (const p of withHorse) {
      for (const v of [p.to, p.from]) {
        const t = travellerWhen(p, 'idle', v);
        if (t === null) continue;
        const spot = tieAt(v);
        const h = packHorseAt(p, t, tieAt);
        if (!spot || !h.tied) continue;
        tiedSeen++;
        expect(h.x).toBeCloseTo(spot.x, 5);
        expect(h.z).toBeCloseTo(spot.z, 5);
        expect(h.clip).toBe('idle');
        // without rails it just waits behind
        const plain = packHorseAt(p, t);
        expect(plain.tied).toBe(false);
      }
    }
    expect(tiedSeen).toBeGreaterThan(0);
  });
});
