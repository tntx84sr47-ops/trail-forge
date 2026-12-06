/**
 * G313: phone media query for the pack-steal chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G313 steal-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-steal-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-steal-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-steal-chip\s*\{[^}]*min-height:\s*\d+px/,
    );
  });
});
