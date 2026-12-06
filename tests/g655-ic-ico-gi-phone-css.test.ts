/**
 * G655: phone inv-card glyph denser (shared with craft hero).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G655 ic-ico .gi phone CSS', () => {
  it('ships a ≤420px rule for .ic-ico .gi', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)[\s\S]*\.cs-hero \.gi,\s*\.ic-ico \.gi\s*\{/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.cs-hero \.gi,\s*\.ic-ico \.gi\s*\{[^}]*width:\s*32px/,
    );
  });
});
