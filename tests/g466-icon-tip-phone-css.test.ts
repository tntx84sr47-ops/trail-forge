/**
 * G466: phone icon tip clears brand.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G466 icon-tip phone CSS', () => {
  it('ships a ≤420px rule for .icon-tip', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.icon-tip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.icon-tip\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
