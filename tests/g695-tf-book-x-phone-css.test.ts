/**
 * G695: phone book close stays thumb-safe.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G695 tf-book-x phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-x', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-book-x\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-x\s*\{[^}]*min-height:\s*\d+px/,
    );
  });
});
