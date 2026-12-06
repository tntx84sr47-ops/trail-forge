/**
 * G271: phone media query for the build kit tip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G271 kitbar-tip phone CSS', () => {
  it('ships a ≤420px rule for .tf-kitbar-tip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-kitbar-tip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-kitbar-tip\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
