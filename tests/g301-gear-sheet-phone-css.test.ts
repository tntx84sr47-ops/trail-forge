/**
 * G301: phone media query for the gear wardrobe sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G301 gear-sheet phone CSS', () => {
  it('ships a ≤420px rule for .tf-gear-sheet', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-gear-sheet\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-gear-sheet\s*\{[^}]*100vw - 8px/,
    );
  });
});
