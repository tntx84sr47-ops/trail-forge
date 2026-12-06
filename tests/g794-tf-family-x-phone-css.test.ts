/**
 * G794: phone family close denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G794 tf-family-x phone CSS', () => {
  it('ships a ≤420px rule for .tf-family-x', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-family-x\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-family-x\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
