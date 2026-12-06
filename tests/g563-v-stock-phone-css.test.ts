/**
 * G563: phone village stock rows denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G563 v-stock phone CSS', () => {
  it('ships a ≤420px rule for .v-stock', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.v-stock\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.v-stock\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
