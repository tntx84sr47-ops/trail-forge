import { describe, it, expect } from 'vitest';
import quests from '../data/quests.json';
import { questSites } from '../shared/quest-sites';

describe('T-24 quest sites', () => {
  it('every poi/lantern/find signal in quests.json has a site (both world versions)', () => {
    const signals = new Set<string>();
    JSON.stringify(quests, (k, v) => { if (k === 'signal' && /^(poi|lantern|find):/.test(v)) signals.add(v); return v; });
    for (const wv of [1, 2] as const) {
      const have = new Set(questSites(wv).map((s) => s.signal));
      for (const s of signals) expect(have.has(s), `${s} v${wv}`).toBe(true);
    }
  });
  it('v1 sites stay on the small map', () => {
    for (const s of questSites(1)) expect(Math.hypot(s.x, s.z)).toBeLessThan(290);
  });
});
