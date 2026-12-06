/**
 * G270: phone media query for panel toasts.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G270 pn-toast phone CSS', () => {
  it('ships a ≤420px rule for .pn-toast', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.pn-toast\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.pn-toast\s*\{[^}]*font-size:\s*14px/,
    );
  });
});
