/**
 * G463: phone craft map sheet fills panel.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G463 craftmap-sheet phone CSS', () => {
  it('ships a ≤420px rule for .craftmap-sheet / .cmap-stage', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.craftmap-sheet\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.cmap-stage\s*\{[^}]*min-height:\s*160px/,
    );
  });
});
