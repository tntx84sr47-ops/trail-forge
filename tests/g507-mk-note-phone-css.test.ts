/**
 * G507: phone market note compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G507 mk-note phone CSS', () => {
  it('ships a ≤420px rule for .mk-note', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-note\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-note\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
