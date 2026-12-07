/**
 * G165: material presets from ChatGPT T-27 `data/graphics-direction.json`.
 * Tools/clothes/hide/iron read as weight (Rust) without new textures yet.
 */
import * as THREE from 'three';
import { MAT_KINDS, matSpec, type MatKind } from './mat-spec.ts';

export type { MatKind };
export { MAT_KINDS, matSpec };

const CACHE = new Map<string, THREE.MeshStandardMaterial>();

/** Shared MeshStandardMaterial keyed by kind+color (+ optional wet). */
export function matFor(kind: MatKind, color: string, wet = false): THREE.MeshStandardMaterial {
  const { roughness: rough, metalness: metal } = matSpec(kind, wet);
  const key = `${kind}:${color}:${rough}:${metal}`;
  let m = CACHE.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    CACHE.set(key, m);
  }
  return m;
}
