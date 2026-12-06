/**
 * G268: phone media query for the sawmill/site open chip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G268 site-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-site-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-site-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-site-chip\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
