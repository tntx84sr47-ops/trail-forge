/**
 * G225: phone media query for the map-v2 Florida season chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G225 map season phone CSS', () => {
  it('ships a ≤420px rule for #mapV2Season with compact type', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?#mapV2Season\s*\{[^}]*font-size:\s*10px/,
    );
  });

  it('keeps liveops compact in the same phone map stack', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?#mapV2Season[\s\S]*?#mapV2Liveops\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
