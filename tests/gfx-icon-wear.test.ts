import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { iconWear, METAL_ICON } from '../client/src/ui/panels/items-icon-wear';
import { isDurable } from '../shared/repair';

/** GFX-45 «the icon shows wear»: the same rule as the 3D tool look (GFX-15): clean above half, worse below, cracked at 0. */
describe('GFX-45 icon wear model', () => {
  it('no wear without durability or at half and above', () => {
    expect(iconWear('axe', undefined, 100)).toBeNull();
    expect(iconWear('axe', 100, 100)).toBeNull();
    expect(iconWear('axe', 50, 100)).toBeNull();
    expect(iconWear('axe', 10, 0)).toBeNull();
  });

  it('bands: below half 1, below 20 % 2, broken 3 with a crack', () => {
    expect(iconWear('axe', 45, 100)!.band).toBe(1);
    expect(iconWear('axe', 15, 100)!.band).toBe(2);
    const b = iconWear('axe', 0, 100)!;
    expect(b.band).toBe(3);
    expect(b.crack).toBe(true);
    expect(iconWear('axe', 15, 100)!.crack).toBe(false);
  });

  it('metal rusts, soft goods fade; both get worse as the item wears', () => {
    const m1 = iconWear('sickle', 45, 100)!, m2 = iconWear('sickle', 10, 100)!, m3 = iconWear('sickle', 0, 100)!;
    expect(m1.kind).toBe('metal');
    expect(m1.fade).toBe(0);
    expect(m1.rust).toBeGreaterThan(0);
    expect(m2.rust).toBeGreaterThan(m1.rust);
    expect(m3.rust).toBe(1);
    const s1 = iconWear('work_gloves', 45, 100)!, s2 = iconWear('work_gloves', 5, 100)!;
    expect(s1.kind).toBe('soft');
    expect(s1.rust).toBe(0);
    expect(s2.fade).toBeGreaterThan(s1.fade);
    expect(s2.grime).toBeGreaterThan(s1.grime);
    for (const w of [m1, m2, m3, s1, s2]) for (const v of [w.rust, w.fade, w.grime]) expect(v >= 0 && v <= 1).toBe(true);
  });

  it('every metal id is a durable item', () => {
    for (const id of METAL_ICON) expect(isDurable(id), id).toBe(true);
  });

  it('items-art draws the overlay masked by the icon and dulls the picture; a worn T-34 item is drawn framed', () => {
    const src = readFileSync(join(__dirname, '..', 'client', 'src', 'ui', 'panels', 'items-art.ts'), 'utf8');
    expect(src).toMatch(/mask: var\(--src\)/);
    expect(src).toMatch(/feTurbulence/);
    expect(src).toMatch(/const pos = wear \? null : spritePos/);
    expect(src).toMatch(/style="filter:\$\{wearFilter\(wear\)\}"/);
  });
});
