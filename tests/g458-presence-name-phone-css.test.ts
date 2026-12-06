/**
 * G458: phone presence name readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G458 presence-name phone CSS', () => {
  it('ships a ≤420px rule for .presence-name', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.presence-name\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.presence-name\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
