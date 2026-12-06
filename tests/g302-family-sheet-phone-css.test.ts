/**
 * G302: phone media query for the family store sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G302 family sheet phone CSS', () => {
  it('ships a ≤420px rule for .tf-family', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-family\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-family\s*\{[^}]*100vw - 8px/,
    );
  });
});
