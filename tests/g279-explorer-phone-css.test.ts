/**
 * G279: phone media query for G6 explorer tiles.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G279 explorer phone CSS', () => {
  it('ships a ≤420px rule for .g6-explorer button', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.g6-explorer button\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.g6-explorer button\s*\{[^}]*72px/,
    );
  });
});
