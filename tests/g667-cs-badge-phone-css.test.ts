/**
 * G667: phone craft tile badge denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G667 cs-badge phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-tile .cs-badge', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-tile \.cs-badge\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-tile \.cs-badge\s*\{[^}]*font-size:\s*9px/,
    );
  });
});
