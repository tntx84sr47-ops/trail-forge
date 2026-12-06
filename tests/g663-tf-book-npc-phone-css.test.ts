/**
 * G663: phone book NPC chip denser.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G663 tf-book-npc phone CSS', () => {
  it('ships a ≤420px rule for .tf-book-npc', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-book-npc\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?\.tf-book-npc\s*\{[^}]*font-size:\s*10px/,
    );
  });
});
