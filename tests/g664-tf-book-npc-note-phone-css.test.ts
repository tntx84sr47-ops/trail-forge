/**
 * G664: phone book NPC note denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G664 tf-book-npc-note phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-npc-note', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-book-npc-note\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-npc-note\s*\{[^}]*font-size:\s*12px/,
    );
  });
});
