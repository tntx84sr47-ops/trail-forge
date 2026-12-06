/**
 * G269: phone media query for the W1 build kit bar.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G269 kitbar phone CSS', () => {
  it('ships a ≤420px rule for .w1-kitbar', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.w1-kitbar\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.w1-kitbar\s*\{[^}]*100vw - 12px/,
    );
  });
});
