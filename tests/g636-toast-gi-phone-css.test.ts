/**
 * G636: phone toast glyph glanceable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G636 toast-item .gi phone CSS', () => {
  it('ships a ≤420px rule for .toast-item .gi', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.toast-item \.gi\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.toast-item \.gi\s*\{[^}]*width:\s*1\.45em/,
    );
  });
});
