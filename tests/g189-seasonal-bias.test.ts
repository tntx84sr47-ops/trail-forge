import { describe, it, expect } from 'vitest';
import { seasonalBias, seasonalHeadlineText } from '../shared/liveops/seasonal-bias.ts';
import { shouldHoldOffhandLantern } from '../client/src/actors/offhand-lantern.ts';

describe('G189 seasonal liveops bias + Phase C closeout hooks', () => {
  it('storm_watch lifts florida stormBias', () => {
    const mid = seasonalBias(Date.UTC(2026, 6, 15), 'florida');
    expect(mid.stormBias).toBeGreaterThan(0.4);
    expect(mid.headline?.id).toBe('florida_storm_watch');
    expect(seasonalBias(Date.UTC(2026, 6, 15), 'moontrail').stormBias).toBe(0);
  });

  it('lantern_week extends dusk lantern window', () => {
    const dusk = 0.72;
    expect(shouldHoldOffhandLantern({ timeOfDay: dusk, rightTool: 'axe' })).toBe(false);
    expect(shouldHoldOffhandLantern({ timeOfDay: dusk, rightTool: 'axe', lanternWeek: true })).toBe(true);
    const bias = seasonalBias(Date.UTC(2026, 11, 25), 'moontrail');
    expect(bias.lanternWeek).toBe(true);
    expect(seasonalHeadlineText(bias.headline!, 'en')).toMatch(/Lantern/i);
  });
});
