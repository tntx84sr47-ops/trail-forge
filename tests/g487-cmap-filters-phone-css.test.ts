/**
 * G487: phone craftmap filters wrap.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G487 cmap-filters phone CSS', () => {
  it('ships a ≤420px rule for .panel[data-cmap="1"] .cmap-filters', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)[\s\S]*\.panel\[data-cmap="1"\]\s+\.cmap-filters\s*\{/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.cmap-filters\s*\{[^}]*flex-wrap:\s*wrap/,
    );
  });
});
