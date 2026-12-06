/**
 * G165: material presets from ChatGPT T-27 `data/graphics-direction.json`.
 * Tools/clothes/hide/iron read as weight (Rust) without new textures yet.
 */
import * as THREE from 'three';
import { art } from './model.ts';

export type MatKind = keyof typeof art.materials;

const CACHE = new Map<string, THREE.MeshStandardMaterial>();

export function matSpec(kind: MatKind): { roughness: number; metalness: number } {
  const s = art.materials[kind] as { roughness?: number; metalness?: number; wetRoughness?: number };
  return {
    roughness: s.roughness ?? 0.8,
    metalness: s.metalness ?? 0,
  };
}

/** Shared MeshStandardMaterial keyed by kind+color (+ optional wet). */
export function matFor(kind: MatKind, color: string, wet = false): THREE.MeshStandardMaterial {
  const s = art.materials[kind] as { roughness?: number; metalness?: number; wetRoughness?: number };
  const rough = wet && typeof s.wetRoughness === 'number' ? s.wetRoughness : (s.roughness ?? 0.8);
  const metal = s.metalness ?? 0;
  const key = `${kind}:${color}:${rough}:${metal}`;
  let m = CACHE.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    CACHE.set(key, m);
  }
  return m;
}

export const MAT_KINDS = Object.keys(art.materials) as MatKind[];
