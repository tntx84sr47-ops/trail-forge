/**
 * G606: phone aim centre dot larger.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G606 center-dot phone CSS', () => {
  it('ships a ≤420px rule for .center-dot', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.center-dot\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.center-dot\s*\{[^}]*width:\s*7px/,
    );
  });
});
