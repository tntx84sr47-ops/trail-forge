/**
 * G785: phone family chip denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G785 tf-family-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-family-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-family-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-family-chip\s*\{[^}]*min-height:\s*36px/,
    );
  });
});
