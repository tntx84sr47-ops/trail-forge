/**
 * G389: phone craft sheet full-bleed stack.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G389 craft-sheet phone CSS', () => {
  it('ships a ≤420px rule stacking .cs-body to 1fr', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.panel\[data-craft="1"\]\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.craft-sheet\s+\.cs-body\s*\{[^}]*grid-template-columns:\s*1fr/,
    );
  });
});
