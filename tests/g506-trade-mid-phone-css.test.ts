/**
 * G506: phone trade mid column readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G506 trade-mid phone CSS', () => {
  it('ships a ≤420px rule for .trade-mid', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.trade-mid\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.trade-mid\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
