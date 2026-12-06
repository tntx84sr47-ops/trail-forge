import { describe, it, expect } from 'vitest';
import { spotPlan, SPOT_RANGE } from '../shared/audio-plan.ts';
import { SOUNDS, soundGain } from '../client/src/audio/bank.ts';

describe('G164 diegetic audio spots', () => {
  it('fire is loud at camp and silent past 12 m', () => {
    const at = spotPlan({
      x: 0, z: 0, campX: 0, campZ: 0, fires: [], villages: [], nearWater: false,
    });
    expect(at.fire).toBe(1);
    const far = spotPlan({
      x: SPOT_RANGE.fire + 1, z: 0, campX: 0, campZ: 0, fires: [], villages: [], nearWater: false,
    });
    expect(far.fire).toBe(0);
  });

  it('nearest campfire wins over distant camp', () => {
    const g = spotPlan({
      x: 10, z: 0, campX: 100, campZ: 0, fires: [{ x: 10, z: 0 }], villages: [], nearWater: false,
    });
    expect(g.fire).toBe(1);
  });

  it('village falls off by 40 m', () => {
    const near = spotPlan({
      x: 5, z: 0, campX: 999, campZ: 999, fires: [], villages: [{ x: 0, z: 0 }], nearWater: false,
    });
    expect(near.village).toBeGreaterThan(0.5);
    const far = spotPlan({
      x: 50, z: 0, campX: 999, campZ: 999, fires: [], villages: [{ x: 0, z: 0 }], nearWater: false,
    });
    expect(far.village).toBe(0);
  });

  it('shore only when nearWater', () => {
    const dry = spotPlan({
      x: 0, z: 0, campX: 0, campZ: 0, fires: [], villages: [], nearWater: false, shoreDist: 0,
    });
    expect(dry.shore).toBe(0);
    const wet = spotPlan({
      x: 0, z: 0, campX: 0, campZ: 0, fires: [], villages: [], nearWater: true, shoreDist: 0,
    });
    expect(wet.shore).toBe(1);
  });

  it('spot sounds exist in the bank', () => {
    expect('spot-fire' in SOUNDS).toBe(true);
    expect('spot-village' in SOUNDS).toBe(true);
    expect('spot-shore' in SOUNDS).toBe(true);
    expect(soundGain('spot-fire')).toBeGreaterThanOrEqual(0.4);
  });
});
