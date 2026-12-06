/**
 * G523: phone tiny chips thumb-tall.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G523 chip.tiny phone CSS', () => {
  it('ships a ≤420px rule for .chip.tiny', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.chip\.tiny\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.chip\.tiny\s*\{[^}]*min-height:\s*44px/,
    );
  });
});
