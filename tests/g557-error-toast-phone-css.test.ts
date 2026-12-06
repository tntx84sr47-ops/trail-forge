/**
 * G557: phone error toast denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G557 error-toast phone CSS', () => {
  it('ships a ≤420px rule for .toast.error-toast', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.toast\.error-toast\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.toast\.error-toast\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
