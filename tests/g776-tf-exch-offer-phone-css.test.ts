/**
 * G776: phone exch offer denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G776 tf-exch-offer phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-offer', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-offer\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-offer\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
