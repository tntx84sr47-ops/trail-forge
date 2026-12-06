/**
 * G513: phone minimap tag readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G513 minimap-tag phone CSS', () => {
  it('ships a ≤420px rule for .minimap-tag', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.minimap-tag\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.minimap-tag\s*\{[^}]*font-size:\s*9px/,
    );
  });
});
