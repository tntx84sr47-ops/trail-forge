/**
 * G587: phone solo net banner thumb-tall.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G587 net-banner.solo phone CSS', () => {
  it('ships a ≤420px rule for .net-banner.solo', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.net-banner\.solo\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.net-banner\.solo\s*\{[^}]*font-size:\s*13px/,
    );
  });
});
