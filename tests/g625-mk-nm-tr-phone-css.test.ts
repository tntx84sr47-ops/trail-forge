/**
 * G625: phone market name / trend denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G625 mk-nm/tr phone CSS', () => {
  it('ships a ≤420px rule for .mk-nm and .mk-tr', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-nm\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-nm\s*\{[^}]*font-size:\s*13px/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-tr\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
