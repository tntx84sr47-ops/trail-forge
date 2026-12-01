import { describe, it, expect, beforeEach } from 'vitest';
import {
  buildReportCode,
  sanitizeTfState,
  getConsoleRing,
  installConsoleCapture,
} from '../client/src/bug-report.ts';

describe('P8 bug report', () => {
  beforeEach(() => {
    // node: install is a no-op without window; ring may be empty
  });

  it('sanitizeTfState strips inventory contents', () => {
    const clean = sanitizeTfState({
      mapId: 'moontrail',
      quality: 'high',
      inventory: [{ id: 'wood', qty: 9 }],
      player: { id: 'hero', position: { x: 1.23, y: 2, z: 4.56 }, anim: 'idle' },
      vitals: { hp: 90, stamina: 80, hunger: 70, thirst: 60, warmth: 50, fatigue: 1, level: 2 },
      builds: [1, 2, 3],
      animals: [1],
      farms: [],
    }) as Record<string, unknown>;
    expect(clean.mapId).toBe('moontrail');
    expect(clean.inventoryCount).toBe(1);
    expect(clean).not.toHaveProperty('inventory');
    expect((clean.player as { x: number }).x).toBe(1.2);
  });

  it('buildReportCode stays under ~6KB and includes sha/version', () => {
    const { code, bytes } = buildReportCode({
      buildSha: 'abcdef123456',
      version: '1.4.0',
      quality: 'medium',
      screen: { w: 844, h: 390, dpr: 2 },
      state: { mapId: 'moontrail', quality: 'medium', player: { position: { x: 0, z: 0 } }, vitals: {} },
      note: 'owner phone',
    });
    expect(code.startsWith('TFREPORT1.')).toBe(true);
    expect(bytes).toBeLessThanOrEqual(6200);
    expect(code.length).toBe(bytes);
    const b64 = code.slice('TFREPORT1.'.length);
    const json = Buffer.from(b64, 'base64').toString('utf8');
    expect(json).toContain('1.4.0');
    expect(json).toContain('abcdef123456'.slice(0, 12));
    expect(json).toContain('844x390');
  });

  it('installConsoleCapture is idempotent', () => {
    expect(() => installConsoleCapture()).not.toThrow();
    expect(() => installConsoleCapture()).not.toThrow();
    expect(Array.isArray(getConsoleRing())).toBe(true);
  });
});
