/**
 * G334: phone media query for the crate sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G334 crate sheet phone CSS', () => {
  it('ships a ≤420px rule for .w1-crate', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.w1-crate\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.w1-crate\s*\{[^}]*100vw - 8px/,
    );
  });
});
