/**
 * G675: phone craft tile qty corner readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G675 cs-q phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-tile .cs-q', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-tile \.cs-q\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-tile \.cs-q\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
