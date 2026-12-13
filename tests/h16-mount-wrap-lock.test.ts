/**
 * H16: mount thigh/calf wrap locks at riderLift 1.90.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('H16 mount wrap locks', () => {
  it('authors thigh X62/Y66 and calf X-40 constants', () => {
    const src = readFileSync('scripts/hero/h12_author_mount.py', 'utf8');
    expect(src).toMatch(/MOUNT_THIGH_X\s*=\s*62(?:\.0)?/);
    expect(src).toMatch(/MOUNT_THIGH_Y\s*=\s*66(?:\.0)?/);
    expect(src).toMatch(/MOUNT_CALF_X\s*=\s*-40(?:\.0)?/);
    expect(src).toMatch(/MOUNT_THIGH_X,\s*MOUNT_THIGH_Y/);
    expect(src).toMatch(/MOUNT_CALF_X,\s*MOUNT_CALF_Y/);
  });
});
