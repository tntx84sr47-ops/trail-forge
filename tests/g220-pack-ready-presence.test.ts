/**
 * G220: haul chip pulse CSS + louder pack-near/pack-ready gains.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { soundGain } from '../client/src/audio/bank';

describe('G220 pack ready presence', () => {
  it('ships near/ready pulse keyframes and reduced-motion opt-out', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@keyframes\s+tf-pack-near-pulse/);
    expect(css).toMatch(/@keyframes\s+tf-pack-ready-pulse/);
    expect(css).toMatch(
      /\.tf-horse-aa-pack\.ready\s*\{[^}]*animation:\s*tf-pack-ready-pulse/,
    );
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce[\s\S]*\.tf-horse-aa-pack\.ready/);
  });

  it('boosts pack approach sting gains', () => {
    expect(soundGain('pack-near')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('pack-ready')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('pack-ready')).toBeGreaterThan(soundGain('ui-toast'));
  });
});
