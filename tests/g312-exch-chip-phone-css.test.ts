/**
 * G312: phone media query for the P2P exchange chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G312 exch-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-chip\s*\{[^}]*min-height:\s*\d+px/,
    );
  });
});
