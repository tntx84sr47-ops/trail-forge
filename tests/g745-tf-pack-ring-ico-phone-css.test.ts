/**
 * G745: phone pack ring icon denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G745 tf-pack-ring-ico phone CSS', () => {
  it('ships a ≤420px rule for .tf-pack-ring-ico', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-pack-ring-ico\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-pack-ring-ico\s*\{[^}]*font-size:\s*18px/,
    );
  });
});
