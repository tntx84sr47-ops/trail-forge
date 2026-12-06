/**
 * G635: phone skill icon glyph compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G635 skill-ico phone CSS', () => {
  it('ships a ≤420px rule for .skill-ico .gi', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.skill-ico \.gi\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.skill-ico \.gi\s*\{[^}]*width:\s*36px/,
    );
  });
});
