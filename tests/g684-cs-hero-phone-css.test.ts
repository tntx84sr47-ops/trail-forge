/**
 * G684: phone craft hero disc compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G684 cs-hero phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-hero', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-hero\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-hero\s*\{[^}]*width:\s*48px/,
    );
  });
});
