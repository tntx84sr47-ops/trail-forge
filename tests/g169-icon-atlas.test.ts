import { describe, it, expect, beforeAll } from 'vitest';
import { hasIcon } from '../client/src/ui/gicon.ts';
import {
  ATLAS_CORE,
  PANEL_SHELL,
  atlasMissing,
  panelShell,
  orbIconHtml,
  hotbarIconHtml,
} from '../client/src/ui/icon-atlas.ts';
import type { PanelId } from '../shared/types.ts';

beforeAll(() => {
  // gicon PNG path needs document.baseURI (no happy-dom in this package)
  (globalThis as { document?: { baseURI: string } }).document = { baseURI: 'http://localhost/' };
});

describe('G169 icon atlas + HUD shells', () => {
  it('every core hotbar/orb id resolves in the atlas', () => {
    expect(atlasMissing()).toEqual([]);
    for (const id of ATLAS_CORE) expect(hasIcon(id)).toBe(true);
  });

  it('maps PanelIds into Play/Bag/Map/Social/System shells', () => {
    expect(panelShell(null)).toBeNull();
    expect(panelShell('inventory')).toBe('bag');
    expect(panelShell('craft')).toBe('bag');
    expect(panelShell('craftmap')).toBe('map');
    expect(panelShell('journal')).toBe('map');
    expect(panelShell('chat')).toBe('social');
    expect(panelShell('dialog')).toBe('social');
    expect(panelShell('menu')).toBe('system');
    expect(panelShell('pause')).toBe('system');
    const ids = Object.keys(PANEL_SHELL) as PanelId[];
    expect(ids.length).toBeGreaterThan(15);
    for (const id of ids) {
      expect(['play', 'bag', 'map', 'social', 'system']).toContain(PANEL_SHELL[id]);
    }
  });

  it('orb and hotbar HTML use atlas img tags, not emoji', () => {
    expect(orbIconHtml('action')).toContain('data-gi="fist"');
    expect(orbIconHtml('fire')).toContain('data-gi="bolt"');
    const axe = hotbarIconHtml('axe');
    expect(axe).toContain('data-gi="axe"');
    expect(axe).not.toMatch(/🪓|🔨|⛏/);
    expect(hotbarIconHtml(null)).toContain('hb-empty');
  });
});
