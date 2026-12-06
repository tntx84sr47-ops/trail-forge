/**
 * GX2: shared mobile UX tokens + PanelId shell coverage.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { PANEL_SHELL, panelShell } from '../client/src/ui/icon-atlas';
import type { PanelId } from '../shared/types';

const PANEL_IDS: PanelId[] = [
  'inventory',
  'craft',
  'blueprints',
  'build',
  'journal',
  'album',
  'pause',
  'menu',
  'report',
  'whatsnew',
  'chat',
  'parental',
  'photo',
  'science',
  'controls',
  'minigames',
  'village',
  'craftmap',
  'travel',
  'away',
  'skills',
  'together',
  'cart',
  'market',
  'exchange',
  'hero',
  'dialog',
];

describe('GX2 mobile UX tokens', () => {
  it('defines shared touch/safe/chip tokens in style.css', () => {
    const css = readFileSync('client/src/style.css', 'utf8');
    for (const token of [
      '--tf-touch:',
      '--tf-touch-phone:',
      '--tf-safe-bottom:',
      '--tf-sheet-top:',
      '--tf-sheet-bottom:',
      '--tf-chip-r1:',
      '--tf-chip-r2:',
      '--tf-chip-r3:',
      '--tf-chip-r4:',
    ]) {
      expect(css).toContain(token);
    }
    expect(css).toMatch(/\.pn-x\s*\{[^}]*min-width:\s*var\(--tf-touch\)/);
    expect(css).toMatch(/\.dlg-x\s*\{[^}]*min-width:\s*var\(--tf-touch\)/);
  });

  it('wires full-bleed economy sheets to --tf-sheet-* insets', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    for (const sel of ['.tf-site', '.tf-board', '.tf-book', '.tf-pack', '.w1-crate']) {
      expect(css).toMatch(new RegExp(`${sel.replace('.', '\\.')}\\s*\\{[\\s\\S]*?top:\\s*var\\(--tf-sheet-top\\)`));
      expect(css).toMatch(new RegExp(`${sel.replace('.', '\\.')}\\s*\\{[\\s\\S]*?bottom:\\s*var\\(--tf-sheet-bottom\\)`));
    }
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-family\s*\{[\s\S]*?top:\s*var\(--tf-sheet-top\)/);
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-trader\s*\{[\s\S]*?top:\s*var\(--tf-sheet-top\)/);
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-exch\s*\{[\s\S]*?top:\s*var\(--tf-sheet-top\)/);
    expect(css).toMatch(/@media \(max-width:\s*420px\)[\s\S]*\.tf-steal\s*\{[\s\S]*?top:\s*var\(--tf-sheet-top\)/);
  });

  it('wires edge chips to shared chip stack tokens', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/\.tf-book-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-r0\)/);
    expect(css).toMatch(/\.tf-pack-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-r1\)/);
    expect(css).toMatch(/\.tf-trader-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-r2\)/);
    expect(css).toMatch(/\.tf-exch-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-r3\)/);
    expect(css).toMatch(/\.tf-steal-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-r4\)/);
    expect(css).toMatch(/\.tf-site-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-l1\)/);
    expect(css).toMatch(/\.tf-board-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-l2\)/);
    expect(css).toMatch(/\.tf-parcel-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-l3\)/);
    expect(css).toMatch(/\.tf-family-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-l4\)/);
    expect(css).toMatch(/\.w1-crate-chip\s*\{[^}]*bottom:\s*var\(--tf-chip-crate\)/);
  });

  it('wires docks and center overlays to shared tokens', () => {
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(css).toMatch(/\.tf-chat-dock\s*\{[\s\S]*?bottom:\s*var\(--tf-dock-chat\)/);
    expect(css).toMatch(/\.tf-near-dock\s*\{[\s\S]*?top:\s*var\(--tf-dock-near-top\)/);
    expect(css).toMatch(/\.tf-horse-aa\s*\{[\s\S]*?bottom:\s*var\(--tf-center-aa\)/);
    expect(css).toMatch(/\.tf-horse-bag\s*\{[\s\S]*?bottom:\s*var\(--tf-center-bag\)/);
    expect(css).toMatch(/\.tf-spawn-tip\s*\{[\s\S]*?bottom:\s*var\(--tf-center-spawn\)/);
    expect(css).toMatch(/\.w1-kitbar\s*\{[\s\S]*?bottom:\s*var\(--tf-center-kit\)/);
    expect(css).toMatch(/\.pn-toast\s*\{[\s\S]*?bottom:\s*var\(--tf-center-toast\)/);
    expect(css).toMatch(/\.tf-mount\s*\{[\s\S]*?bottom:\s*var\(--tf-mount-bottom\)/);
  });

  it('maps every PanelId to a HUD shell', () => {
    for (const id of PANEL_IDS) {
      expect(PANEL_SHELL[id]).toBeTruthy();
      expect(panelShell(id)).toMatch(/^(bag|map|social|system)$/);
    }
  });

  it('ships the GX2 inventory doc', () => {
    const doc = readFileSync('docs/qa/GX2-MOBILE-UX-INVENTORY.md', 'utf8');
    expect(doc).toMatch(/PanelId → shell/);
    expect(doc).toMatch(/--tf-touch/);
  });

  it('wires Q1 pin/scene/reading and pack-pin to shared bottoms', () => {
    const root = readFileSync('client/src/style.css', 'utf8');
    const css = readFileSync('client/src/ui/panels/panels.css', 'utf8');
    expect(root).toMatch(/--tf-q1-pin:/);
    expect(root).toMatch(/--tf-q1-scene:/);
    expect(css).toMatch(/\.q1-pin\s*\{[^}]*bottom:\s*var\(--tf-q1-pin\)/);
    expect(css).toMatch(/\.q1-scene\s*\{[^}]*bottom:\s*var\(--tf-q1-scene\)/);
    expect(css).toMatch(/\.q1-reading\s*\{[^}]*bottom:\s*var\(--tf-q1-reading\)/);
    expect(css).toMatch(/\.tf-pack-pin\s*\{[^}]*bottom:\s*var\(--tf-pack-pin\)/);
  });
});
