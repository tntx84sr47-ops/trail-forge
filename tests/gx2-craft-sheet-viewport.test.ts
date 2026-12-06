/**
 * GX2: craft sheet must stay inside the viewport (no clipped ✕).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('GX2 craft sheet viewport', () => {
  it('caps craft panel width to the viewport and keeps head controls flex-safe', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    expect(css).toMatch(/\.panel\[data-craft="1"\]\s*\{[\s\S]*?max-width:\s*100vw/);
    expect(css).toMatch(/\.panel\[data-craft="1"\]\s*\{[\s\S]*?width:\s*min\([^)]*100%/);
    expect(css).toMatch(/@media \(max-height:\s*500px\)\s*\{[\s\S]*?\.panel\[data-craft="1"\]/);
    expect(css).toMatch(/\.craft-sheet \.cs-head\s*\{[^}]*min-width:\s*0/);
    expect(css).toMatch(/\.craft-sheet \.cs-map,\s*\.craft-sheet \.pn-x\s*\{[\s\S]*?flex:\s*0 0 auto/);
  });
});
