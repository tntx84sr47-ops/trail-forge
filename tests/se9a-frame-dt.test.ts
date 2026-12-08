// S-e9a221b: the frame loop never measures a negative dt (client/src/combat/frame-dt.ts; main.ts hook).
import { describe, it, expect } from 'vitest';
import { frameStart, frameDtStats } from '../client/src/combat/frame-dt.ts';

describe('S-e9a221b frame dt clamp', () => {
  it('a timestamp before `last` moves `last` back (dt 0) and is counted; a normal frame is untouched', () => {
    expect(frameStart(1000, 900)).toBe(900); // normal: dt = 100 ms
    expect(frameStart(1000, 1000)).toBe(1000);
    const before = frameDtStats.clamped;
    const last = frameStart(550, 1000); // the v1 first frame: 450 ms "in the past"
    expect(last).toBe(550);
    expect(550 - last).toBe(0);
    expect(frameDtStats.clamped).toBe(before + 1);
    expect(frameDtStats.worstMs).toBeLessThanOrEqual(-450);
  });
});
