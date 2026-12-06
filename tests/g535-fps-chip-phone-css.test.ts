/**
 * G535: phone FPS chip compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G535 fps-chip phone CSS', () => {
  it('ships a ≤420px rule for .fps-chip', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.fps-chip\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.fps-chip\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
