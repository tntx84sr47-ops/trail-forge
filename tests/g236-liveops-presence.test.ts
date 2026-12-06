/**
 * G236: seasonal-chime gain + minimap liveops pulse CSS.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SOUNDS, soundGain } from '../client/src/audio/bank';
import { eventSound } from '../client/src/audio/events';

describe('G236 liveops presence', () => {
  it('boosts seasonal-chime gain for toast.seasonal', () => {
    expect('seasonal-chime' in SOUNDS).toBe(true);
    expect(eventSound({ type: 'toast', key: 'toast.seasonal' })).toBe('seasonal-chime');
    expect(soundGain('seasonal-chime')).toBeGreaterThanOrEqual(0.88);
    expect(soundGain('seasonal-chime')).toBeGreaterThan(soundGain('ui-toast'));
  });

  it('ships minimap liveops pulse with reduced-motion opt-out', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@keyframes\s+tf-liveops-pulse/);
    expect(css).toMatch(/\.tf-liveops\.harvest[\s\S]*tf-liveops-pulse/);
    expect(css).toMatch(
      /prefers-reduced-motion:\s*reduce[\s\S]*\.tf-liveops\.event/,
    );
  });
});
