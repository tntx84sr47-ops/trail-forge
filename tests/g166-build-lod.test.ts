import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  BUILD_LOD_NEAR,
  BUILD_LOD_MID,
  HERO_GEAR_FULL_DIST,
  buildLodLevel,
  createMidBuilding,
  createFarImpostor,
  triangleBudget,
} from '../client/src/world/build-lod.ts';
import { BUILD_DRAW_DIST, BUILD_DRAW_MAX } from '../client/src/world/lod.ts';
import type { PlacedBuild } from '../shared/index.ts';

const sample = (over: Partial<PlacedBuild> = {}): PlacedBuild =>
  ({
    uid: 'v-house-1',
    id: 'cabin',
    x: 0,
    y: 0,
    z: 0,
    rot: 0,
    mat: 'wood',
    stage: 'done',
    native: true,
    villageBuildingType: 'house',
    ...over,
  }) as PlacedBuild;

describe('G166 village/camp building LODs', () => {
  it('bands: full ≤40, mid ≤80, far beyond', () => {
    expect(BUILD_LOD_NEAR).toBe(40);
    expect(BUILD_LOD_MID).toBe(80);
    expect(HERO_GEAR_FULL_DIST).toBe(25);
    expect(buildLodLevel(0)).toBe(0);
    expect(buildLodLevel(40)).toBe(0);
    expect(buildLodLevel(41)).toBe(1);
    expect(buildLodLevel(80)).toBe(1);
    expect(buildLodLevel(81)).toBe(2);
  });

  it('draw budget reaches horizon with more slots for cheap LODs', () => {
    expect(BUILD_DRAW_DIST).toBeGreaterThanOrEqual(160);
    expect(BUILD_DRAW_MAX).toBeGreaterThanOrEqual(28);
  });

  it('mid/far meshes are cheaper than full budget', () => {
    expect(triangleBudget(1)).toBeLessThan(triangleBudget(0));
    expect(triangleBudget(2)).toBeLessThan(triangleBudget(1));
    const mid = createMidBuilding(sample());
    const far = createFarImpostor(sample({ villageBuildingType: 'tower' }));
    expect(mid.userData.lod).toBe(1);
    expect(far.userData.lod).toBe(2);
    let midMeshes = 0;
    mid.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) midMeshes++;
    });
    expect(midMeshes).toBeGreaterThanOrEqual(1);
    expect(midMeshes).toBeLessThanOrEqual(3);
  });
});
