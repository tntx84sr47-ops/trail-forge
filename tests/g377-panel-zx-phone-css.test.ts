/**
 * G377: panel sits above top-actions so pn-x stays tappable over the bag.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G377 panel z-index phone CSS', () => {
  it('raises #panel above top chrome on phone/short landscape', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)\s*\{[\s\S]*?#hud\.panel-open #panel\s*\{[^}]*z-index:\s*10/,
    );
    expect(css).toMatch(
      /\.panel\[data-gen="1"\] \.pn-x\s*\{[^}]*min-height:\s*48px/,
    );
  });
});
