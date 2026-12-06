/**
 * G517: phone toast stack clears notch.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G517 toast-stack phone CSS', () => {
  it('ships a ≤420px rule for .toast-stack', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.toast-stack\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.toast-stack\s*\{[^}]*safe-area-inset-top/,
    );
  });
});
