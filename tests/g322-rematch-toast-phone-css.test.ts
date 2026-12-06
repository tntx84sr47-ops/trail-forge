/**
 * G322: phone media query for rematch toast reward icon.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G322 rematch toast phone CSS', () => {
  it('ships a ≤420px rule for .tf-rematch-ico', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-rematch-ico\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-rematch-ico\s*\{[^}]*1\.8em/,
    );
  });
});
