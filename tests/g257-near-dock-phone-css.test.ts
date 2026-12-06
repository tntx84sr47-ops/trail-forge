/**
 * G257: phone media query for the near-action dock.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G257 near-dock phone CSS', () => {
  it('ships a ≤420px rule for .tf-near-dock', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-near-dock\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-near-dock\s*\{[^}]*36vw/,
    );
  });
});
