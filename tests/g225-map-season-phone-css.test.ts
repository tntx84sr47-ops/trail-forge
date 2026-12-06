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
    // Non-greedy to the media block that mentions both chips
    const start = css.indexOf('#mapV2Season {');
    const media = css.slice(css.lastIndexOf('@media (max-width: 420px)', start));
    const block = media.slice(0, media.indexOf('}', media.indexOf('#mapV2Liveops')) + 1);
    expect(block).toMatch(/#mapV2Season/);
    expect(block).toMatch(/#mapV2Liveops/);
    expect(block).toMatch(/font-size:\s*10px/);
  });
});
