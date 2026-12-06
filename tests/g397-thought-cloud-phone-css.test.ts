/**
 * G397: phone thought cloud compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G397 thought-cloud phone CSS', () => {
  it('ships a ≤420px rule for .thought-cloud', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.thought-cloud\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.thought-cloud\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
