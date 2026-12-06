/**
 * G516: phone inventory hint compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G516 inv-hint phone CSS', () => {
  it('ships a ≤420px rule for .inv-hint', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.inv-hint\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.inv-hint\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
