/**
 * G261: phone media query for the wardrobe clothing strip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G261 gear phone CSS', () => {
  it('ships a ≤420px rule for .tf-gear', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-gear\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-gear-slot\s*\{[^}]*min-height:\s*46px/,
    );
  });
});
