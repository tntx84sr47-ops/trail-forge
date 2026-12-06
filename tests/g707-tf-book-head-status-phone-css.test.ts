/**
 * G707: phone book head status denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G707 tf-book-head status phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-head .ok/.bad', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)[\s\S]*\.tf-book-head \.ok,\s*\.tf-book-head \.bad\s*\{/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-head \.ok,\s*\.tf-book-head \.bad\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
