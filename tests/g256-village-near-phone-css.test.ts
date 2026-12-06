/**
 * G256: phone media query for minimap season + village-near chips.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G256 village-near phone CSS', () => {
  it('ships ≤420px rules for .tf-season and .tf-village-near', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-season\s*\{/);
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-village-near\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-village-near\s*\{[^}]*font-size:\s*9px/,
    );
  });
});
