/**
 * G737: phone pack pin text denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G737 tf-pack-pin-text phone CSS', () => {
  it('ships a ≤420px rule for .tf-pack-pin-text', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-pack-pin-text\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-pack-pin-text\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
