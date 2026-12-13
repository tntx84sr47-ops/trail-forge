import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { classify, variant, targetSize, stemCollisions, inlineManifest } from '../client/scripts/asset-rules.mjs';
import config from '../client/assets.config.mjs';

const PUBLIC = join(__dirname, '..', 'client', 'public');
const SRC = join(__dirname, '..', 'client', 'src');

function walk(dir: string, acc: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, acc);
    else acc.push(relative(PUBLIC, p).split(sep).join('/'));
  }
  return acc;
}
const files = walk(PUBLIC);

describe('P1 asset pipeline rules', () => {
  it('classifies textures, UI pictures, PWA icons and excluded files', () => {
    expect(classify('assets/ground/dirt_nor.jpg', config)).toMatchObject({ op: 'ktx2', rule: { mode: 'uastc', normal: true } });
    expect(classify('assets/ground/dirt_diff.jpg', config)).toMatchObject({ op: 'ktx2', rule: { mode: 'etc1s' } });
    expect(classify('assets/sky/cloud_01.png', config).op).toBe('ktx2');
    expect(classify('assets/ground/rock_diff.jpg', config)).toMatchObject({ keepOriginal: false });
    expect(classify('icons/axe.png', config)).toMatchObject({ op: 'web', rule: { maxPx: 132 } });
    expect(classify('assets/ui2/slot_empty.png', config).op).toBe('web');
    expect(classify('assets/screens/menu_background.jpg', config).op).toBe('web');
    expect(classify('icon-512.png', config).op).toBe('png');
    // G3 village materials: height maps are linear data, originals kept for render/models.ts
    expect(classify('assets/painted/materials/thatch_height.png', config)).toMatchObject({ op: 'ktx2', rule: { mode: 'uastc', data: true }, keepOriginal: false });
    expect(classify('assets/painted/materials/thatch.jpg', config)).toMatchObject({ op: 'ktx2', rule: { mode: 'etc1s' }, keepOriginal: false });
    expect(classify('assets/painted/crops/fiber_stage_0.png', config)).toMatchObject({ op: 'ktx2', keepOriginal: false });
    // G4 particle flipbooks: UASTC without mips; the old effect ribbons stay HTML-canvas pictures
    expect(classify('assets/fx/g4_smoke_8x8.png', config)).toMatchObject({ op: 'ktx2', rule: { mode: 'uastc', mips: false } });
    expect(classify('assets/textures/forest-atlas.png', config)).toMatchObject({ op: 'ktx2', rule: { mode: 'uastc' } });
    expect(classify('assets/textures/forest-atlas_nor.png', config)).toMatchObject({ op: 'ktx2', rule: { normal: true, mode: 'uastc' } });
    expect(classify('assets/fx/fx_dart_hit.png', config).op).toBe('web');
    expect(classify('assets/painted/sprites/oak.png', config).op).toBe('exclude');
    expect(classify('icons/axe.svg', config).op).toBe('copy');
    expect(classify('assets/painted/set9/dungeons/palette.png', config).op).toBe('copy');
    expect(classify('assets/painted/set9/icons/boss.png', config).op).toBe('web');
    // a picture dropped into a new folder under assets/ is still handled
    expect(classify('assets/new_set/banner.png', config).op).toBe('web');
  });

  it('names variants, sizes to the display and to multiples of 4 for KTX2', () => {
    expect(variant('assets/sky/cloud_01.png', 'ktx2')).toBe('assets/sky/cloud_01.ktx2');
    expect(targetSize(1536, 256, 768)).toEqual([768, 128]);
    expect(targetSize(100, 50, 768)).toEqual([100, 50]);
    expect(targetSize(430, 190, undefined, true)).toEqual([432, 192]);
    expect(targetSize(1024, 1024, 512, true)).toEqual([512, 512]);
  });

  it('finds name collisions and inlines the manifest before the module script', () => {
    expect(stemCollisions(['a/x.jpg', 'a/x.png', 'a/y.png'])).toEqual([['a/x.jpg', 'a/x.png']]);
    const html = '<head><script type="module" crossorigin src="./assets/index.js"></script></head>';
    const out = inlineManifest(html, { v: 1, a: { 'x.png': { s: [1, 1], w: 1 } } });
    expect(out.indexOf('window.__TF_ASSETS=')).toBeLessThan(out.indexOf('type="module"'));
    expect(inlineManifest(out, { v: 1, a: {} }).match(/__TF_ASSETS=/g)).toHaveLength(1);
    expect(inlineManifest('<head></head>', { v: 1, a: { '</script>': { s: [1, 1] } } })).not.toContain('"</script>');
  });

  it('never excludes a picture the code uses (UI2 skin list, painted buildings, icons, fx, sky, characters)', () => {
    const art = readFileSync(join(SRC, 'ui', 'art.ts'), 'utf8');
    const ui2 = [...art.matchAll(/^\s+'([a-z0-9_]+)',$/gm)].map((m) => `assets/ui2/${m[1]}.png`);
    expect(ui2.length).toBeGreaterThan(20);
    const used = [
      ...ui2,
      'assets/ui/minimap_frame.png',
      'assets/ui/button_green.png',
      ...files.filter((f) => /^(icons\/.+\.png|assets\/(painted\/(buildings|materials|crops)|fx|sky|characters|screens)\/.+\.(png|jpg))$/.test(f) && !/water_/.test(f)),
      'assets/ground/grass_meadow.jpg',
      'assets/ground/grass_meadow_nor.jpg',
      'assets/ground/dirt_diff.jpg',
      'assets/ground/dirt_nor.jpg',
      'assets/ground/rock_diff.jpg',
      'assets/ground/rock_nor.jpg',
      'assets/ground/sand_diff.jpg',
    ];
    for (const f of used) {
      expect(files, f).toContain(f);
      expect(classify(f, config).op, f).not.toBe('exclude');
    }
  });

  it('no two source pictures share a name (they would collide on .webp / .ktx2)', () => {
    expect(stemCollisions(files.filter((f) => /\.(jpe?g|png)$/i.test(f)))).toEqual([]);
  });
});
