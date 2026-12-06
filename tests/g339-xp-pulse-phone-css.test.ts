/**
 * G339: phone media query for XP pulse outline.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('G339 XP pulse phone CSS', () => {
  it('ships a ≤420px rule for #hud .bar.xp.xp-pulse', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*#hud \.bar\.xp\.xp-pulse\s*\{/);
    expect(css).toMatch(
      /@media \(max-width:\s*420px\)\s*\{[\s\S]*?#hud \.bar\.xp\.xp-pulse\s*\{[^}]*outline-offset:\s*0/,
    );
  });
});
