/**
 * G646: phone world-prompt glyph compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G646 wp-ico .gi phone CSS', () => {
  it('ships a ≤420px rule for .wp-ico .gi', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.wp-ico \.gi\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.wp-ico \.gi\s*\{[^}]*width:\s*26px/,
    );
  });
});
