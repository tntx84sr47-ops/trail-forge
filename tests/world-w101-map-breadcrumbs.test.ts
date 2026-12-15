/**
 * WORLD W101 MAP-BREADCRUMBS (S-2b31e8d) — the trail of the way walked since leaving camp (client/src/ui/panels/
 * map-breadcrumbs.ts, pure): a crumb every stepM, cleared at camp and for a new world, broken at a jump, capped.
 */
import { describe, expect, it } from 'vitest';
import { CRUMBS, crumbAlpha, crumbPieces, recordCrumb, type CrumbTrail } from '../client/src/ui/panels/map-breadcrumbs.ts';

const camp = { x: 0, z: 0 };
const fresh = (): CrumbTrail => ({ key: '', crumbs: [] });

describe('W101 map breadcrumbs', () => {
  it('a crumb every stepM metres once out of camp; none inside camp', () => {
    const t = fresh();
    for (let z = 0; z <= 100; z += 1) recordCrumb(t, 'w', 0, z, camp);
    expect(t.crumbs[0]!.z).toBeGreaterThanOrEqual(CRUMBS.campR);
    const n = t.crumbs.length;
    expect(n).toBeGreaterThanOrEqual(Math.floor((100 - CRUMBS.campR) / CRUMBS.stepM));
    expect(n).toBeLessThanOrEqual(Math.ceil((100 - CRUMBS.campR) / CRUMBS.stepM) + 1);
    for (let i = 1; i < n; i++) expect(Math.hypot(t.crumbs[i]!.x - t.crumbs[i - 1]!.x, t.crumbs[i]!.z - t.crumbs[i - 1]!.z)).toBeGreaterThanOrEqual(CRUMBS.stepM);
  });

  it('back at camp the trail is cleared; a new world clears it too', () => {
    const t = fresh();
    for (let z = 20; z <= 80; z += 2) recordCrumb(t, 'w', 0, z, camp);
    expect(t.crumbs.length).toBeGreaterThan(5);
    recordCrumb(t, 'w', 0, 3, camp);
    expect(t.crumbs.length).toBe(0);
    for (let z = 20; z <= 80; z += 2) recordCrumb(t, 'w', 0, z, camp);
    recordCrumb(t, 'other', 300, 300, camp);
    expect(t.crumbs).toEqual([{ x: 300, z: 300 }]);
  });

  it('a jump (ferry, teleport) breaks the line into pieces', () => {
    const t = fresh();
    for (let z = 20; z <= 60; z += 2) recordCrumb(t, 'w', 0, z, camp);
    recordCrumb(t, 'w', 400, 60, camp);
    for (let x = 400; x <= 440; x += 2) recordCrumb(t, 'w', x, 60, camp);
    const pieces = crumbPieces(t.crumbs);
    expect(pieces.length).toBe(2);
    expect(pieces[1]![0]!.x).toBe(400);
  });

  it('the oldest crumbs drop past max; older crumbs are fainter', () => {
    const t = fresh();
    for (let z = 20; z < 20 + CRUMBS.stepM * (CRUMBS.max + 50); z += CRUMBS.stepM) recordCrumb(t, 'w', 0, z, camp);
    expect(t.crumbs.length).toBe(CRUMBS.max);
    expect(t.crumbs[0]!.z).toBeGreaterThan(20);
    expect(crumbAlpha(0, 10)).toBeLessThan(crumbAlpha(9, 10));
    expect(crumbAlpha(9, 10)).toBeCloseTo(CRUMBS.alpha[1]);
  });

  it('non-finite positions are ignored', () => {
    const t = fresh();
    recordCrumb(t, 'w', Number.NaN, 30, camp);
    expect(t.crumbs.length).toBe(0);
  });
});
