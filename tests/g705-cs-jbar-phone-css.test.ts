/**
 * G705: phone craft job progress bar denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G705 cs-jbar phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-jbar', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-jbar\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-jbar\s*\{[^}]*height:\s*4px/,
    );
  });
});
