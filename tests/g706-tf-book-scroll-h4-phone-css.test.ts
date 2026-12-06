/**
 * G706: phone book section headings denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G706 tf-book-scroll h4 phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-scroll h4', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-book-scroll h4\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-scroll h4\s*\{[^}]*font-size:\s*14px/,
    );
  });
});
