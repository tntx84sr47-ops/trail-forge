/**
 * G713: phone craft detail scroll denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G713 cs-dscroll phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-dscroll', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-dscroll\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-dscroll\s*\{[^}]*padding:\s*6px 8px/,
    );
  });
});
