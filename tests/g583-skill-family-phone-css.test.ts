/**
 * G583: phone skill points / family / reset compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G583 skill-family phone CSS', () => {
  it('ships a ≤420px rule for .skill-family', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.skill-family\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.skill-points\s*\{[^}]*margin:\s*2px 0 6px/,
    );
  });
});
