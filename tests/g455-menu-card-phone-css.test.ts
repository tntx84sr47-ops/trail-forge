/**
 * G455: phone menu card fills safe viewport.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G455 menu-card phone CSS', () => {
  it('ships a ≤420px rule for .menu-card', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.menu-card\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.menu-card\s*\{[^}]*100dvh/,
    );
  });
});
