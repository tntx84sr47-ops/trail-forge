/**
 * G585: phone picked inventory cell clearer.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G585 cell.picked phone CSS', () => {
  it('ships a ≤420px rule for .panel .cell.picked', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.panel\s+\.cell\.picked\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.panel\s+\.cell\.picked\s*\{[^}]*outline-width:\s*3px/,
    );
  });
});
