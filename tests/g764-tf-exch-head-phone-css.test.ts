/**
 * G764: phone exch head denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G764 tf-exch-head phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-head', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-head\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-head\s*\{[^}]*gap:\s*8px/,
    );
  });
});
