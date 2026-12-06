/**
 * G686: phone craft queue label denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G686 cs-qlabel phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-qlabel', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-qlabel\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-qlabel\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
