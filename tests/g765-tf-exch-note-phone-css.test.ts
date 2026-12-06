/**
 * G765: phone exch note denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G765 tf-exch-note phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch-note', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch-note\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch-note\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
