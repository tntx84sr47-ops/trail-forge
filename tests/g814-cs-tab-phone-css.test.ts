/**
 * G814: phone craft tab chip denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G814 cs-tab phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-tab', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-tab\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-tab\s*\{[^}]*min-height:\s*34px/,
    );
  });
});
