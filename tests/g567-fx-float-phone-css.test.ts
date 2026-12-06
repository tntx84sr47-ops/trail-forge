/**
 * G567: phone floating FX readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G567 fx-float phone CSS', () => {
  it('ships a ≤420px rule for .fx-float', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.fx-float\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.fx-float\s*\{[^}]*font-size:\s*17px/,
    );
  });
});
