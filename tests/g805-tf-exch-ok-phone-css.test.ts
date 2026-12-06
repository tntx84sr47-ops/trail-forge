/**
 * G805: phone exch confirm denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G805 tf-exch-ok phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-ok', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-ok\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-ok\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
