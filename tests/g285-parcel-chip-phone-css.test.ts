/**
 * G285: phone media query for the parcel chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G285 parcel-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-parcel-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-parcel-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-parcel-chip\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
