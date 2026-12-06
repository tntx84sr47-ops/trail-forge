/**
 * G286: phone media query for the parcel sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G286 parcel sheet phone CSS', () => {
  it('ships a ≤420px rule for .tf-parcel', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-parcel\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-parcel\s*\{[^}]*100vw - 8px/,
    );
  });
});
