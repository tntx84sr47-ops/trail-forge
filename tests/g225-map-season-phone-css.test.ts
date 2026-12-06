/**
 * G225: phone media query for the map-v2 Florida season chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G225 map season phone CSS', () => {
  it('ships a ≤420px rule for #mapV2Season', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*#mapV2Season\s*\{/);
  });

  it('keeps liveops and season compact together on phone', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    const block = css.match(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?#mapV2Season[\s\S]*?#mapV2Liveops[\s\S]*?\}/,
    );
    expect(block).toBeTruthy();
    expect(block![0]).toMatch(/font-size:\s*10px/);
  });
});
