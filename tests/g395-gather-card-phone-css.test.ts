/**
 * G395: phone gather card clears look pad / orbs.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G395 gather-card phone CSS', () => {
  it('ships a ≤420px rule for .gather-bar / .gather-card', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.gather-bar\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.gather-card\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
