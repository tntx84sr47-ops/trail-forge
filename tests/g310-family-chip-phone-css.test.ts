/**
 * G310: phone media query for the family store chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G310 family-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-family-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-family-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-family-chip\s*\{[^}]*min-height:\s*\d+px/,
    );
  });
});
