/**
 * G736: phone pack pin arrow denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G736 tf-pack-pin-arrow phone CSS', () => {
  it('ships a ≤420px rule for .tf-pack-pin-arrow', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-pack-pin-arrow\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-pack-pin-arrow\s*\{[^}]*font-size:\s*14px/,
    );
  });
});
