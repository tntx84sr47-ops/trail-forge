/**
 * G388: phone away list compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G388 away-list phone CSS', () => {
  it('ships a ≤420px rule for .away-row / .away-ico', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.away-row\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.away-ico\s*\{[^}]*font-size:\s*22px/,
    );
  });
});
