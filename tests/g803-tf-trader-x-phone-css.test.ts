/**
 * G803: phone trader close denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G803 tf-trader-x phone CSS', () => {
  it('ships a ≤420px rule for .tf-trader-x', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-trader-x\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-trader-x\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
