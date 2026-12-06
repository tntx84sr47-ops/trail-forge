/**
 * G584: phone recipe miss/locked readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G584 recipe.miss phone CSS', () => {
  it('ships a ≤420px rule for .recipe.miss', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.recipe\.miss/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.recipe\.miss,\s*\.recipe\.locked\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
