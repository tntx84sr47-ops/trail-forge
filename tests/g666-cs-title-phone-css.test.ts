/**
 * G666: phone craft detail title denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G666 cs-title phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-title', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-title\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-title\s*\{[^}]*font-size:\s*14px/,
    );
  });
});
