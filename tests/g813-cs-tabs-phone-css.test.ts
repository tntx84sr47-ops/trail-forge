/**
 * G813: phone craft tabs denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G813 cs-tabs phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-tabs', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-tabs\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-tabs\s*\{[^}]*gap:\s*4px/,
    );
  });
});
