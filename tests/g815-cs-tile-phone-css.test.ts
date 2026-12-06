/**
 * G815: phone craft tile denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G815 cs-tile phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-tile', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-tile\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-tile\s*\{[^}]*min-height:\s*74px/,
    );
  });
});
