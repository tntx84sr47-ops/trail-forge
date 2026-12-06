/**
 * G309: phone media query for the pack-steal sheet.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G309 steal sheet phone CSS', () => {
  it('ships a ≤420px rule for .tf-steal', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-steal\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-steal\s*\{[^}]*100vw - 8px/,
    );
  });
});
