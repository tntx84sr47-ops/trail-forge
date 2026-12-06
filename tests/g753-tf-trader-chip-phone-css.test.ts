/**
 * G753: phone trader chip denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G753 tf-trader-chip phone CSS', () => {
  it('ships a ≤420px rule for .tf-trader-chip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-trader-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-trader-chip\s*\{[^}]*min-height:\s*36px/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-trader-chip\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
