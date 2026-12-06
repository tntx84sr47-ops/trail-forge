/**
 * G383: phone trade columns stack to one column.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G383 trade-cols phone CSS', () => {
  it('ships a ≤420px rule for .trade-cols', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.trade-cols\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.trade-cols\s*\{[^}]*grid-template-columns:\s*1fr/,
    );
  });
});
