/**
 * G614: phone market status denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G614 mk-status phone CSS', () => {
  it('ships a ≤420px rule for .mk-status', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-status\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-status\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
