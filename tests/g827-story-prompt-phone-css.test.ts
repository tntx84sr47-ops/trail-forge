/**
 * G827: phone story prompt denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G827 story-prompt phone CSS', () => {
  it('ships a ≤420px rule for .story-prompt', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.story-prompt\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.story-prompt\s*\{[^}]*min-height:\s*40px/,
    );
  });
});
