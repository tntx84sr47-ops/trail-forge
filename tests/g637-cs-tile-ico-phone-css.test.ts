/**
 * G637: phone craft tile icon denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G637 cs-tile ico phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-tile .cs-ico', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-tile \.cs-ico\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-tile \.cs-ico\s*\{[^}]*font-size:\s*24px/,
    );
  });
});
