/**
 * G777: phone exch status denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G777 tf-exch-status phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-status', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-status\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-status\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
