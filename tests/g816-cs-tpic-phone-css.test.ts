/**
 * G816: phone craft tile pic denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G816 cs-tpic phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-tile .cs-tpic', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-tile \.cs-tpic\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-tile \.cs-tpic\s*\{[^}]*width:\s*42px/,
    );
  });
});
