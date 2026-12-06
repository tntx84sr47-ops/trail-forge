/**
 * G757: phone trader rec denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G757 tf-trader-rec phone CSS', () => {
  it('ships a ≤420px rule for .tf-trader-rec', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-trader-rec\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-trader-rec\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
