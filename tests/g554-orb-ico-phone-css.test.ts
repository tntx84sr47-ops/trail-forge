/**
 * G554: phone orb icons fit combat orbs.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G554 orb-ico phone CSS', () => {
  it('ships a ≤420px rule for .orb-ico', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.orb-ico\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.orb-ico\s*\{[^}]*font-size:\s*20px/,
    );
  });
});
