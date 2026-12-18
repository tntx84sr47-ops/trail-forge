import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ED, dripPeriod, dripRate, dropAt, eavedripsOff, fallTime, outline, pickEaves } from '../client/src/render/eavedrips-model';

const read = (p: string) => readFileSync(new URL(`../client/src/${p}`, import.meta.url), 'utf8');

describe('LIVEOPS GFX-EAVEDRIPS', () => {
  it('E1 dry roofs do not drip; a storm drips fast; after the rain single slow drips while the ground is soaked', () => {
    expect(dripPeriod(dripRate(0, 0))).toBe(Infinity);
    expect(dripPeriod(dripRate(1, 1))).toBeCloseTo(ED.periodFast, 9);
    const after = dripPeriod(dripRate(0, 1));
    expect(after).toBeGreaterThan(1);
    expect(after).toBeLessThan(ED.periodSlow);
    expect(dripPeriod(dripRate(0, 0.4))).toBe(Infinity); // drained
    expect(dripPeriod(0.8)).toBeLessThan(dripPeriod(0.4));
    expect(eavedripsOff('?eavedrips=0')).toBe(true);
    expect(eavedripsOff('?eavedrips=1')).toBe(false);
  });

  it('E2 a drop falls freely (g) from the eave to the ground, then splashes, then waits for the next', () => {
    expect(fallTime(ED.g / 2)).toBeCloseTo(1, 9);
    const h = 2.5, P = 2, tf = fallTime(h);
    const f = dropAt(tf / 2, P, 0, h);
    expect(f.phase).toBe('fall');
    expect(f.y).toBeCloseTo(0.5 * ED.g * (tf / 2) ** 2, 9);
    expect(f.v).toBeCloseTo(ED.g * tf / 2, 9);
    const s = dropAt(tf + ED.splashS / 2, P, 0, h);
    expect(s.phase).toBe('splash');
    expect(s.k).toBeCloseTo(0.5, 6);
    expect(dropAt(tf + ED.splashS + 0.1, P, 0, h).phase).toBe('none');
    expect(dropAt(1, Infinity, 0, h).phase).toBe('none');
    // the seed shifts each drip point's timing: neighbours do not fall in step
    expect(dropAt(0.3, P, 0, h).y).not.toBeCloseTo(dropAt(0.3, P, 0.37, h).y, 3);
  });

  it('E3 drip rays go round the footprint, inset from its edge, every `spacing` m', () => {
    const pts = outline(0, 4, 0, 2);
    const per = 2 * (4 - 2 * ED.inset) + 2 * (2 - 2 * ED.inset);
    expect(pts.length).toBeGreaterThan(per / ED.spacing - 4);
    expect(pts.length).toBeLessThan(per / ED.spacing + 5);
    for (const [x, z] of pts) {
      expect(x).toBeGreaterThanOrEqual(ED.inset - 1e-9);
      expect(x).toBeLessThanOrEqual(4 - ED.inset + 1e-9);
      expect(z).toBeGreaterThanOrEqual(ED.inset - 1e-9);
      expect(z).toBeLessThanOrEqual(2 - ED.inset + 1e-9);
      const onEdge = Math.min(Math.abs(x - ED.inset), Math.abs(x - 4 + ED.inset), Math.abs(z - ED.inset), Math.abs(z - 2 + ED.inset));
      expect(onEdge).toBeLessThan(1e-6);
    }
    expect(outline(0, 0.1, 0, 2)).toEqual([]);
  });

  it('E4 only the lowest roof edge drips: gable ends rising to the ridge and low porch / barrel hits are left out', () => {
    const hits = [
      { y: 2.4, id: 'eave-a' }, { y: 2.5, id: 'eave-b' }, { y: 2.45, id: 'eave-c' },
      { y: 3.6, id: 'gable' }, { y: 4.4, id: 'ridge' },
      { y: 0.8, id: 'barrel' }, { y: 1.0, id: 'porch' },
    ];
    expect(pickEaves(hits).map((h) => h.id)).toEqual(['eave-a', 'eave-b', 'eave-c']);
    expect(pickEaves([{ y: 0.5 }])).toEqual([]);
  });

  it('E5 wired: 3 marked lines after GFX-RAINSOAK; one instanced draw; other lanes\' files untouched; off on Low / battery saver', () => {
    const main = read('main.ts');
    const lines = main.split('\n').filter((l) => /GFX-EAVEDRIPS/.test(l));
    expect(lines).toHaveLength(3);
    for (const l of lines) expect(l).toMatch(/\/\/ ==== LIVEOPS ====/);
    expect(main.indexOf('eaveDrips.update(')).toBeGreaterThan(main.indexOf('rainSoak.update('));
    const src = read('render/eavedrips.ts');
    expect(src.match(/new THREE\.Mesh\(/g)).toHaveLength(1);
    expect(src).toMatch(/InstancedBufferGeometry/);
    expect(src).toMatch(/quality === 'low'/);
    expect(src).toMatch(/batterySaver/);
    expect(src).toMatch(/fx\.wet\.value/);
    expect(src).not.toMatch(/from '\.\/builds|village-meshes/);
    // GLSL: no reserved / clashing names, no derivatives
    expect(src).not.toMatch(/\bdFdx\b|\bhalf\s*=|\binput\b|\boutput\b/);
  });
});
