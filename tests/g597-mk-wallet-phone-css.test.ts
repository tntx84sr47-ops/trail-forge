/**
 * G597: phone market wallet compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G597 mk-wallet phone CSS', () => {
  it('ships a ≤420px rule for .mk-wallet', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-wallet\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-wallet\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
