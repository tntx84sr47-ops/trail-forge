/**
 * G188: worn-gear LOD for remote heroes / companions.
 * Full detail inside HERO_GEAR_FULL_DIST; peel gloves/bag then hat/boots farther out.
 */
import type * as THREE from 'three';
import { HERO_GEAR_FULL_DIST } from '../world/build-lod-budget.ts';

export type GearLod = 0 | 1 | 2;

export const HERO_GEAR_MID_DIST = HERO_GEAR_FULL_DIST * 2.4; // ~60 m

export function gearLodLevel(dist: number): GearLod {
  if (dist <= HERO_GEAR_FULL_DIST) return 0;
  if (dist <= HERO_GEAR_MID_DIST) return 1;
  return 2;
}

const FINE = new Set(['gear-glove-l', 'gear-glove-r', 'gear-bag']);
const MID = new Set(['gear-hat', 'gear-boot-l', 'gear-boot-r']);

/** Toggle named gear sockets on a character root (local hero stays at level 0). */
export function applyGearLodRoot(root: THREE.Object3D, level: GearLod): void {
  root.traverse((o) => {
    const n = o.name;
    if (FINE.has(n)) o.visible = level === 0;
    else if (MID.has(n)) o.visible = level <= 1;
  });
}
