/**
 * H16: production locks manifest stays in sync with named constants.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { RIDER_LIFT } from '../client/src/actors/fauna.ts';
import { BACK_FRAC } from '../client/src/actors/carry-fit.ts';
import { REIN_CLAMP_M, REIN_RADIUS, REIN_COLOR, REIN_WITHERS_Y, REIN_WITHERS_FWD } from '../client/src/render/world2/horse-rope.ts';

describe('H16 production locks manifest', () => {
  const locks = JSON.parse(readFileSync('docs/hero/qa/h12-h16-frames/H16-PRODUCTION-LOCKS.json', 'utf8')).locks;
  it('matches runtime exports', () => {
    expect(locks.RIDER_LIFT.value).toBe(RIDER_LIFT);
    expect(locks.BACK_FRAC.value).toBe(BACK_FRAC);
    expect(locks.REIN_CLAMP_M.value).toBe(REIN_CLAMP_M);
    expect(locks.REIN_RADIUS.value).toBe(REIN_RADIUS);
    expect(locks.REIN_WITHERS_Y.value).toBe(REIN_WITHERS_Y);
    expect(locks.REIN_WITHERS_FWD.value).toBe(REIN_WITHERS_FWD);
    expect(Number(locks.REIN_COLOR.value)).toBe(REIN_COLOR);
    expect(locks.CARRY_ADDUCT_DEG.value).toBe(139);
  });
});
