/**
 * GX1: release recovery — pin gain hierarchy after micro-era densify/raise loop.
 */
import { describe, it, expect } from 'vitest';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { readFileSync } from 'node:fs';

describe('GX1 release recovery', () => {
  it('keeps seasonal/pack celebration above craft/capture tier', () => {
    expect(SOUNDS['seasonal-chime']).toBeTruthy();
    expect(soundGain('seasonal-chime')).toBe(1);
    expect(soundGain('seasonal-chime')).toBeGreaterThan(soundGain('craft'));
    expect(soundGain('pack-near')).toBe(soundGain('seasonal-chime'));
    expect(soundGain('pack-ready')).toBe(soundGain('pack-near'));
    expect(soundGain('pack-load')).toBe(soundGain('pack-near'));
  });

  it('keeps horse living-mount cues equal and above hoof floor', () => {
    expect(soundGain('horse-mount')).toBe(0.94);
    expect(soundGain('horse-snort')).toBe(soundGain('horse-mount'));
    expect(soundGain('horse-feed')).toBe(soundGain('horse-mount'));
    expect(soundGain('horse-hurt')).toBe(soundGain('horse-mount'));
    expect(soundGain('horse-mount')).toBeGreaterThan(soundGain('hoof-grass'));
  });

  it('ships denser phone chip targets under ≤420px', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-pack-chip\s*\{[^}]*min-height:\s*36px/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-x\s*\{[^}]*min-height:\s*40px/,
    );
  });
});
