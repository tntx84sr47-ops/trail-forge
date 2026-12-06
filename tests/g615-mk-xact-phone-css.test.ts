/**
 * G615: phone market exchange actions.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G615 mk-xact phone CSS', () => {
  it('ships a ≤420px rule for .mk-xact', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-xact\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-xact\s*\{[^}]*gap:\s*6px/,
    );
  });
});
