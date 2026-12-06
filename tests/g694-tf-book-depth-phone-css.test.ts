/**
 * G694: phone book depth list denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G694 tf-book-depth phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-depth ul', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-book-depth ul\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-depth ul\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
