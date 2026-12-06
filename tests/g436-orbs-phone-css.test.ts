/**
 * G436: phone combat orbs tappable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G436 orbs phone CSS', () => {
  it('ships a ≤420px rule for .orb.attack', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.orb\.attack\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.orb\.attack\s*\{[^}]*width:\s*78px/,
    );
  });
});
