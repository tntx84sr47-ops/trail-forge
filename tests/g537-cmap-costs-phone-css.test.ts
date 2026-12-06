/**
 * G537: phone craftmap card costs denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G537 cmap-costs phone CSS', () => {
  it('ships a ≤420px rule for .cmap-costs', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.cmap-costs\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.cmap-costs\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
