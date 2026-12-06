/**
 * G237: map-v2 liveops chip pulse (same keyframes as minimap).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G237 map liveops pulse', () => {
  it('ships #mapV2Liveops kind pulses with reduced-motion opt-out', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/#mapV2Liveops\.harvest[\s\S]*tf-liveops-pulse/);
    expect(css).toMatch(/#mapV2Liveops\.storm/);
    expect(css).toMatch(/#mapV2Liveops\.lantern/);
    expect(css).toMatch(/#mapV2Liveops\.event/);
    expect(css).toMatch(
      /prefers-reduced-motion:\s*reduce[\s\S]*#mapV2Liveops\.event/,
    );
  });
});
