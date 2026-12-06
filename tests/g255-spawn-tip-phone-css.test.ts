/**
 * G255: phone media query for the sleeping-mat spawn tip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G255 spawn-tip phone CSS', () => {
  it('ships a ≤420px rule for .tf-spawn-tip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-spawn-tip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-spawn-tip\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
