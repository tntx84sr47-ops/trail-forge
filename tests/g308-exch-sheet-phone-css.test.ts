/**
 * G308: phone media query for the P2P exchange sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G308 exch sheet phone CSS', () => {
  it('ships a ≤420px rule for .tf-exch', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-exch\s*\{[^}]*100vw - 8px/,
    );
  });
});
