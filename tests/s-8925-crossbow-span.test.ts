// S-8925503: the crossbow spanning reload on the Fire ring — steel fill, a warm white flash when the string catches.
import { describe, it, expect } from 'vitest';
import { CrossbowSpan, FLASH_S, SPAN_COLOR, SPAN_READY } from '../client/src/combat/crossbow-span.ts';

describe('S-8925503 crossbow span ring', () => {
  it('fills in steel while spanning, flashes warm white once it catches, then nothing', () => {
    const s = new CrossbowSpan();
    expect(s.tick(true, 1, 0)).toBeNull(); // spanned, never shot
    expect(s.tick(true, 0, 0.1)).toEqual({ f: 0.02, color: SPAN_COLOR });
    expect(s.tick(true, 0.5, 1.4)).toEqual({ f: 0.5, color: SPAN_COLOR });
    expect(s.takeReady()).toBe(false);
    expect(s.tick(true, 1, 2.7)).toEqual({ f: 1, color: SPAN_READY });
    expect(s.takeReady()).toBe(true);
    expect(s.takeReady()).toBe(false);
    expect(s.tick(true, 1, 2.7 + FLASH_S / 2)?.color).toBe(SPAN_READY);
    expect(s.tick(true, 1, 2.7 + FLASH_S + 0.01)).toBeNull();
  });

  it('other tools get nothing from it, and switching away drops a pending flash', () => {
    const s = new CrossbowSpan();
    expect(s.tick(false, 0.3, 0)).toBeNull();
    s.tick(true, 0.4, 1);
    expect(s.tick(false, 1, 2)).toBeNull();
    expect(s.tick(true, 1, 2.1)).toBeNull(); // back to the crossbow already spanned: no flash, no click
    expect(s.takeReady()).toBe(false);
  });

  it('the steel is not the generic amber reload and the flash is the ready white', () => {
    expect(SPAN_COLOR).not.toBe('#ffb347');
    expect(SPAN_READY).toBe('#fff8ec');
  });
});

describe('S-29dc472 crossbow latch click', () => {
  it('reuses an existing sound, quiet, and is asked for once per spanning', async () => {
    const { LATCH_SOUND, LATCH_GAIN, LATCH_PITCH } = await import('../client/src/combat/crossbow-span.ts');
    const bank = (await import('node:fs')).readFileSync(new URL('../client/src/audio/bank.ts', import.meta.url), 'utf8');
    expect(bank).toContain(`'${LATCH_SOUND}':`); // already in the sound bank: no new sound
    expect(LATCH_GAIN).toBeLessThanOrEqual(0.3);
    expect(LATCH_PITCH).toBeGreaterThan(1);
    const s = new CrossbowSpan();
    s.tick(true, 0.2, 0);
    s.tick(true, 1, 3);
    s.tick(true, 1, 3.1);
    expect([s.takeReady(), s.takeReady()]).toEqual([true, false]);
  });
});
