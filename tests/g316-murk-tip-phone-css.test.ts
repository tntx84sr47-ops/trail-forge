/**
 * G316: phone media query for the murk tip.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G316 murk-tip phone CSS', () => {
  it('ships a ≤420px rule for .tf-murk-tip', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-murk-tip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-murk-tip\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
