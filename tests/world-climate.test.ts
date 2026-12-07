import { describe, expect, it } from 'vitest';
import { advanceSkyClock, DAYLIGHT_SECONDS, NIGHT_SECONDS, SKY_CYCLE_SECONDS, nextWorldWeather, type WorldWeather } from '../shared/world-climate.ts';

describe('owner sky clock and climate policy', () => {
  it('three hours of daylight, one hour of night, no discontinuity at midnight', () => {
    expect(advanceSkyClock(.25, DAYLIGHT_SECONDS / 2)).toBeCloseTo(.5);
    expect(advanceSkyClock(.25, DAYLIGHT_SECONDS)).toBeCloseTo(.75);
    expect(advanceSkyClock(.75, NIGHT_SECONDS / 2)).toBeCloseTo(0);
    expect(advanceSkyClock(.75, NIGHT_SECONDS)).toBeCloseTo(.25);
    expect(advanceSkyClock(.38, SKY_CYCLE_SECONDS)).toBeCloseTo(.38);
  });
  it('preserves saved phase and splits steps consistently across boundaries', () => {
    for (const p of [0,.13,.25,.38,.74,.75,.99]) {
      expect(advanceSkyClock(p,0)).toBeCloseTo(p);
      expect(advanceSkyClock(advanceSkyClock(p,1000),4000)).toBeCloseTo(advanceSkyClock(p,5000));
    }
  });
  it('clear weather dominates, storms rare, all bad weather clears on next interval', () => {
    for (const wet of [true,false]) {
      const count: Record<WorldWeather,number> = {clear:0,rain:0,storm:0,fog:0};
      for(let i=0;i<1000;i++) count[nextWorldWeather('clear',(i+.5)/1000,true,wet,.55)]++;
      expect(count.clear).toBeGreaterThanOrEqual(845);
      expect(count.storm).toBeLessThanOrEqual(20);
    }
    for(const w of ['rain','storm','fog'] as const)
      expect(nextWorldWeather(w,0,true,true,.55)).toBe('clear');
  });
});
