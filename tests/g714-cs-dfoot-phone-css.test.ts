/**
 * G714: phone craft detail foot denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G714 cs-dfoot phone CSS', () => {
  it('ships a ≤420px rule for .craft-sheet .cs-dfoot', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craft-sheet \.cs-dfoot\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet \.cs-dfoot\s*\{[^}]*gap:\s*4px/,
    );
  });
});
