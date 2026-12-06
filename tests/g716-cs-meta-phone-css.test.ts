/**
 * G716: phone craft meta row denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G716 cs-meta phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-meta', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-meta\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-meta\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
