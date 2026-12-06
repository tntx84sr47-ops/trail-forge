/**
 * G575: phone relationship bar thicker.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G575 rel-bar phone CSS', () => {
  it('ships a ≤420px rule for .dialog-sheet .rel-bar', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.dialog-sheet\s+\.rel-bar\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.dialog-sheet\s+\.rel-bar\s*\{[^}]*height:\s*10px/,
    );
  });
});
