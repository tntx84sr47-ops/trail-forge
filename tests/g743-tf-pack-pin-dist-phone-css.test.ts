/**
 * G743: phone pack pin distance denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G743 tf-pack-pin-dist phone CSS', () => {
  it('ships a ≤420px rule for .tf-pack-pin-dist', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-pack-pin-dist\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-pack-pin-dist\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
