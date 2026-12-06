/**
 * G527: phone hint lines denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G527 hint-line phone CSS', () => {
  it('ships a ≤420px rule for .hint-line', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.hint-line\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hint-line\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
