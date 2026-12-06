/**
 * G687: phone book open-order row denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G687 tf-book-ord phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-ord', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-book-ord\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-ord\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
