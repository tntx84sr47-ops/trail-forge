/**
 * G247: phone media query for the horse saddlebag sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G247 horse-bag phone CSS', () => {
  it('ships a ≤420px rule for .tf-horse-bag', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-horse-bag\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-horse-bag\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
