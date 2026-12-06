/**
 * G613: phone market best deal banner compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G613 mk-best phone CSS', () => {
  it('ships a ≤420px rule for .mk-best', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-best\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-best\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
