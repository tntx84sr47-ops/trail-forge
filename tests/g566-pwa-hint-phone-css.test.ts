/**
 * G566: phone PWA install hint compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G566 pwa-hint phone CSS', () => {
  it('ships a ≤420px rule for .pwa-hint', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.pwa-hint\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.pwa-hint\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
