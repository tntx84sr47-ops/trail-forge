/**
 * G526: phone menu rows / framed title compact.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G526 menu-row phone CSS', () => {
  it('ships a ≤420px rule for .menu-card .row', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.menu-card\s+\.row\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.menu-card\.framed\s*\{[^}]*padding:\s*8px 12px/,
    );
  });
});
