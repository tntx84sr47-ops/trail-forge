/**
 * G282: phone media query for the coin chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G282 coins phone CSS', () => {
  it('ships a ≤420px rule for .tf-coins', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-coins\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-coins\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
