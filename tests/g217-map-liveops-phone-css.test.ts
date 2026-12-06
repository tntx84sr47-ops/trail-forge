/**
 * G217: phone media query for the map-v2 liveops chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G217 map liveops phone CSS', () => {
  it('ships a ≤420px rule for #mapV2Liveops', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*#mapV2Liveops\s*\{/);
  });

  it('lifts the chip when Florida season is hidden', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(
      /#mapV2:not\(:has\(#mapV2Season:not\(\[hidden\]\)\)\)\s+#mapV2Liveops/,
    );
  });
});
