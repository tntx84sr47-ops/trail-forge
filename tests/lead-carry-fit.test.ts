import { describe, expect, it } from 'vitest';
import { BACK_FRAC, CHILD_TO_CARRIER, LEGS_HANG, SHOULDER_FRAC, carryFit } from '../client/src/actors/carry-fit.ts'; // ==== LIVEOPS ==== LEGS_HANG: issue #1461

describe('Adam on Dad\'s shoulders', () => {
  it('the child is half the carrier, hips at the shoulders, never standing on the head', () => {
    const carrierH = 1.8;
    const perScale = 0.72; // glb Adam at scale 1
    const f = carryFit(carrierH, perScale)!;
    const childH = perScale * f.scale;
    expect(childH).toBeCloseTo(carrierH * CHILD_TO_CARRIER, 6);
    const hips = f.lift + childH * LEGS_HANG; // ==== LIVEOPS ==== hips are LEGS_HANG of his height above his feet (HERO tunes it: 0.4 → 0.37 in 5ab296be, issue #1461)
    expect(hips).toBeCloseTo(carrierH * SHOULDER_FRAC, 6);
    expect(f.lift, 'his feet are well below the carrier\'s head').toBeLessThan(carrierH * 0.75);
    expect(f.lift + childH, 'he sits above the head but is not a tower').toBeLessThan(carrierH * 1.3);
    expect(f.back).toBeGreaterThan(0);
    expect(f.back, 'BACK_FRAC lock').toBeCloseTo(carrierH * BACK_FRAC, 6);
    expect(BACK_FRAC).toBe(0.025);
  });
  it('a rig whose origin is not at its feet is compensated', () => {
    const a = carryFit(1.8, 0.72, 0)!;
    const b = carryFit(1.8, 0.72, 0.3)!; // feet 0.3 m (at scale 1) above the root origin
    expect(b.lift).toBeLessThan(a.lift);
    expect(a.lift - b.lift).toBeCloseTo(0.3 * (0.9 / 0.72), 6);
  });
  it('bad measurements give null (caller keeps the old placement)', () => {
    expect(carryFit(0, 0.7)).toBeNull();
    expect(carryFit(1.8, 0)).toBeNull();
    expect(carryFit(NaN, 0.7)).toBeNull();
    expect(carryFit(0.4, 0.7), 'a rig that is still loading').toBeNull();
    expect(carryFit(1.8, 9), 'a box that includes the whole scene').toBeNull();
  });
});
