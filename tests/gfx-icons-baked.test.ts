import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BAKED, addBaked } from '../client/src/ui/panels/items-icons-baked';

/** GFX-44 «painted icons»: every flat-SVG item has its baked painted-style PNG, and a painted PNG still wins. */
const root = join(__dirname, '..');
const icons = join(root, 'client', 'public', 'icons');

describe('GFX-44 baked item icons', () => {
  it('the game list equals the bake script list', () => {
    const src = readFileSync(join(root, 'scripts', 'items-bake-icons.mjs'), 'utf8');
    const m = /export const BAKE = \(\s*([\s\S]*?)\)\.split/.exec(src);
    expect(m).toBeTruthy();
    const list = m![1]!.replace(/['+\s]+/g, ' ').trim().split(' ');
    expect([...BAKED].sort()).toEqual([...list].sort());
  });

  it('each baked icon is a 128 px RGBA PNG baked from an existing SVG, and has no painted PNG of its own', () => {
    for (const id of BAKED) {
      expect(existsSync(join(icons, `${id}.svg`)), `${id}.svg`).toBe(true);
      expect(existsSync(join(icons, `${id}.png`)), `${id}.png would make the bake useless`).toBe(false);
      const f = join(icons, 'baked', `${id}.png`);
      expect(existsSync(f), `baked/${id}.png`).toBe(true);
      const b = readFileSync(f);
      expect(b.readUInt32BE(16), id).toBe(128);
      expect(b.readUInt32BE(20), id).toBe(128);
      expect(b[25], `${id} colour type RGBA`).toBe(6);
      expect(b.length, `${id} size`).toBeLessThan(40_000);
    }
  });

  it('addBaked: a painted PNG or an existing alias wins; others point at baked/<id>', () => {
    const png = new Set(['bow']);
    const alias: Record<string, string> = { saddle: 'leather' };
    png.add('leather');
    addBaked(png, alias);
    expect(alias.bow).toBeUndefined(); // painted bow.png would win
    expect(alias.saddle).toBe('leather'); // aliased to a painted picture: kept
    expect(alias.horseshoe).toBe('baked/horseshoe');
    expect(png.has('baked/horseshoe')).toBe(true);
  });

  it('gicon.ts carries the marked ITEMS hook after the alias table', () => {
    const src = readFileSync(join(root, 'client', 'src', 'ui', 'gicon.ts'), 'utf8');
    expect(src).toMatch(/import \{ addBaked \} from '\.\/panels\/items-icons-baked'; \/\/ ==== ITEMS ====/);
    expect(src.indexOf('addBaked(PNG, ALIAS);')).toBeGreaterThan(src.indexOf('const ALIAS'));
  });
});
