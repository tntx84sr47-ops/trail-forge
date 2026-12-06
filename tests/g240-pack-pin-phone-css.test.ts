/**
 * G240: phone media query for the haul destination pin.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G240 pack pin phone CSS', () => {
  it('ships a ≤420px rule that replaces the desktop gutter width', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-pack-pin\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-pack-pin\s*\{[^}]*100vw - 24px/,
    );
  });
});
