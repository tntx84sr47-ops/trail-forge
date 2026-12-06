/**
 * G317: phone media query for the mount orb.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G317 mount orb phone CSS', () => {
  it('ships a ≤420px rule for .tf-mount', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-mount\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-mount\s*\{[^}]*min-height:\s*48px/,
    );
  });
});
