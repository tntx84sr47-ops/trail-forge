/**
 * G533: phone hotbar qty badge readable.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G533 hb qty phone CSS', () => {
  it('ships a ≤420px rule for .hb i', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.hb\s+i\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.hb\s+i\s*\{[^}]*font-size:\s*11px/,
    );
  });
});
