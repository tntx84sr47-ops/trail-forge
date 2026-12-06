/**
 * G524: phone rotate gate card compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G524 rotate-card phone CSS', () => {
  it('ships a phone/short rule for .rotate-card', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)[\s\S]*\.rotate-card\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)\s*\{[\s\S]*?\.rotate-card\s*\{[^}]*padding:\s*16px/,
    );
  });
});
