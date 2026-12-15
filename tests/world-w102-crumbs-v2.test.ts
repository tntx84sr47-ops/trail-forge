/**
 * WORLD W102 CRUMBS-V2 — the breadcrumbs on the small-scale v2 map: dots are thinned to at least CRUMBS.gapPx apart
 * on screen (no brown smear), the newest crumb is always drawn, on a large-scale map every crumb stays.
 */
import { describe, expect, it } from 'vitest';
import { CRUMBS, recordCrumb, spacedCrumbs, type CrumbTrail } from '../client/src/ui/panels/map-breadcrumbs.ts';

function walked(m: number): CrumbTrail {
  const t: CrumbTrail = { key: '', crumbs: [] };
  for (let z = 0; z <= m; z += 2) recordCrumb(t, 'w', 0, z, { x: 0, z: 0 });
  return t;
}

describe('W102 crumbs on the v2 map', () => {
  it('at 0.2 px/m the dots are thinned to gapPx apart, the newest kept', () => {
    const t = walked(600);
    const k = 0.2;
    const idx = spacedCrumbs(t.crumbs, (x) => x * k, (z) => z * k);
    expect(idx[idx.length - 1]).toBe(t.crumbs.length - 1);
    expect(idx.length).toBeLessThan(t.crumbs.length / 3);
    const every = Math.ceil(CRUMBS.gapPx / (CRUMBS.stepM * k)); // crumbs come 6 m apart: every n-th one is drawn
    expect(idx.length).toBeGreaterThanOrEqual(Math.floor((600 - CRUMBS.campR) / (CRUMBS.stepM * every)) - 1);
    for (let i = 1; i < idx.length; i++) expect((t.crumbs[idx[i]!]!.z - t.crumbs[idx[i - 1]!]!.z) * k).toBeGreaterThanOrEqual(CRUMBS.gapPx - 1e-9);
  });

  it('at 1 px/m (v1 zoomed) every crumb stays', () => {
    const t = walked(300);
    expect(spacedCrumbs(t.crumbs, (x) => x, (z) => z).length).toBe(t.crumbs.length);
  });
});
