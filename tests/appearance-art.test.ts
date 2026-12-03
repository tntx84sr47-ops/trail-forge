import { describe, expect, it } from 'vitest';
import data from '../data/appearance.json';
import { APPEARANCE_KEYS, APPEARANCE_LIMITS, defaultAppearance, encodeAppearance, decodeAppearance, sanitizeAppearance } from '../shared/appearance.ts';

describe('T-13 catalogue compatibility', () => {
  it('keeps the v1 wire keys and option counts', () => {
    const counts=[3,8,6,6,10,10,4,2,6,8,6,4,4,10,2];
    expect(APPEARANCE_KEYS.map(k=>APPEARANCE_LIMITS[k])).toEqual(counts);
    for(const k of ['face','hairStyle','hat','top','pants','shoes','backpack','cast'] as const)
      expect(data.names[k]).toHaveLength(APPEARANCE_LIMITS[k]);
  });
  it('round trips every existing index without changing the 16-character format', () => {
    for(const k of APPEARANCE_KEYS) for(let i=0;i<APPEARANCE_LIMITS[k];i++){
      const a=sanitizeAppearance({...defaultAppearance(),[k]:i});
      const code=encodeAppearance(a);
      expect(code).toHaveLength(16);
      expect(decodeAppearance(code)).toEqual(a);
    }
  });
  it('keeps locked hats after the three starter slots', () => {
    expect(data.unlocks.hat.slice(0,3)).toEqual([null,null,null]);
    expect(data.unlocks.hat.slice(3).every(Boolean)).toBe(true);
  });
});
