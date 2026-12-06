/**
 * G804: phone exch close denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G804 tf-exch-x phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-x', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-x\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-x\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
