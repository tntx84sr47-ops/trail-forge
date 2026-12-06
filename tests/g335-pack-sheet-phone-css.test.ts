/**
 * G335: phone media query for the pack haul sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G335 pack sheet phone CSS', () => {
  it('ships a ≤420px rule for .tf-pack', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-pack\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-pack\s*\{[^}]*100vw - 8px/,
    );
  });
});
