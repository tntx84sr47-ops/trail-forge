/**
 * G267: phone media query for the W1 crate open chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G267 crate-chip phone CSS', () => {
  it('ships a ≤420px rule for .w1-crate-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.w1-crate-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.w1-crate-chip\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
