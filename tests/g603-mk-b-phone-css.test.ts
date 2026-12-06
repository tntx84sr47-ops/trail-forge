/**
 * G603: phone market action buttons denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G603 mk-b phone CSS', () => {
  it('ships a ≤420px rule for .mk-b', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.mk-b\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.mk-b\s*\{[^}]*min-width:\s*68px/,
    );
  });
});
