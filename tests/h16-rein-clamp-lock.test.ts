/**
 * H16: rein clamp / withers target locks.
 */
import { describe, it, expect } from 'vitest';
import { srcConst } from './src-const.ts'; // ==== LIVEOPS ==== main red #1472: horse-rope.ts imports three (CI has root deps only)
const [REIN_CLAMP_M, REIN_COLOR, REIN_RADIUS, REIN_TUBE_SAG, REIN_TUBE_SEGS, REIN_WITHERS_Y, REIN_WITHERS_FWD] = [
  'REIN_CLAMP_M',
  'REIN_COLOR',
  'REIN_RADIUS',
  'REIN_TUBE_SAG',
  'REIN_TUBE_SEGS',
  'REIN_WITHERS_Y',
  'REIN_WITHERS_FWD',
].map((n) => srcConst('client/src/render/world2/horse-rope.ts', n)); // ==== LIVEOPS ====

describe('H16 rein locks', () => {
  it('holds clamp 0.40 and withers 1.78 / fwd 0.41', () => {
    expect(REIN_CLAMP_M).toBe(0.40);
    expect(REIN_WITHERS_Y).toBe(1.78);
    expect(REIN_WITHERS_FWD).toBe(0.41);
    expect(REIN_RADIUS).toBe(0.07);
    expect(REIN_COLOR).toBe(0x5c3a1e);
  });

  it('documents rein tube sag 0.16 (visual arc, not a contact freeze)', () => {
    expect(REIN_TUBE_SAG).toBe(0.16);
  });

  it('documents rein tube segs 3 for short-arc leather read', () => {
    expect(REIN_TUBE_SEGS).toBe(3);
  });
});
