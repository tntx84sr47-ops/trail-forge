/**
 * G665: phone book quote denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G665 tf-book-quote phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-quote', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-book-quote\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-quote\s*\{[^}]*font-size:\s*\d+px/,
    );
  });
});
