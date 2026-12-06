/**
 * G795: phone exch cols denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G795 tf-exch-cols phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-cols', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-cols\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-cols\s*\{[^}]*gap:\s*8px/,
    );
  });
});
