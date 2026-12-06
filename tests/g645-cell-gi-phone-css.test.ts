/**
 * G645: phone inventory cell glyph denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G645 cell .gi phone CSS', () => {
  it('ships a ≤420px rule for .cell .gi', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.cell \.gi\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.cell \.gi\s*\{[^}]*width:\s*26px/,
    );
  });
});
