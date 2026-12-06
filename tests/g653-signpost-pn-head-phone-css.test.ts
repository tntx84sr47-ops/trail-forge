/**
 * G653: phone signpost/generic panel title clears HUD + pn-x.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G653 signpost pn-head phone CSS', () => {
  it('ships a ≤420px/≤500px rule that truncates .pn-head h3', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(
      /@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)[\s\S]*\.panel\[data-gen="1"\] \.pn-head h3\s*\{/,
    );
    expect(css).toMatch(
      /@media \(max-width:\s*420px\),\s*\(max-height:\s*500px\)\s*\{[\s\S]*?\.panel\[data-gen="1"\] \.pn-head h3\s*\{[^}]*text-overflow:\s*ellipsis/,
    );
  });
});
