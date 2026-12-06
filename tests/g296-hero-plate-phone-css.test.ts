/**
 * G296: phone media query for the hero nameplate.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G296 hero-plate phone CSS', () => {
  it('ships a ≤420px rule for #tf-hero-plate.cplate.self', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*#tf-hero-plate\.cplate\.self\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?#tf-hero-plate\.cplate\.self\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
