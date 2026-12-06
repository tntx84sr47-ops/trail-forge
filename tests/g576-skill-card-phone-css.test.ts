/**
 * G576: phone skill cards / plus thumb-friendly.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G576 skill-card phone CSS', () => {
  it('ships a ≤420px rule for .skill-card', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.skill-card\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.skill-plus\s*\{[^}]*min-height:\s*48px/,
    );
  });
});
