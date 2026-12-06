/**
 * G165: material presets from ChatGPT T-27 `data/graphics-direction.json`.
 * Tools/clothes/hide/iron read as weight (Rust) without new textures yet.
 */
import * as THREE from 'three';
import { art } from './model.ts';
import { MAT_KINDS, matSpec, type MatKind } from './mat-spec.ts';
import { SURFACE_KINDS, surfaceRoughnessPixels, SURFACE_PATTERN_SIZE, type SurfaceKind } from './surface-pattern.ts';

export type { MatKind };
export { MAT_KINDS, matSpec };

const CACHE = new Map<string, THREE.MeshStandardMaterial>();
const DETAIL = new Map<SurfaceKind, THREE.DataTexture>();
function detailTexture(kind: SurfaceKind): THREE.DataTexture {
  let t=DETAIL.get(kind);
  if(t)return t;
  const data=surfaceRoughnessPixels(kind);
  t=new THREE.DataTexture(data,SURFACE_PATTERN_SIZE,SURFACE_PATTERN_SIZE,THREE.RGBAFormat);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.magFilter=THREE.LinearFilter;
  t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;
  t.needsUpdate=true;
  DETAIL.set(kind,t);
  return t;
}

/** Shared MeshStandardMaterial keyed by kind+color (+ optional wet). */
export function matFor(kind: MatKind, color: string, wet = false): THREE.MeshStandardMaterial {
  const s = art.materials[kind] as { roughness?: number; metalness?: number; wetRoughness?: number };
  const rough = wet && typeof s.wetRoughness === 'number' ? s.wetRoughness : (s.roughness ?? 0.8);
  const metal = s.metalness ?? 0;
  const key = `${kind}:${color}:${rough}:${metal}`;
  let m = CACHE.get(key);
  if (!m) {
    // Small shared microstructure makes existing UV-mapped props read as wood/stone/etc.
    // Wet surfaces use the specified wet roughness without a dry microtexture.
    const detail = !wet && (SURFACE_KINDS as readonly string[]).includes(kind)
      ? detailTexture(kind as SurfaceKind):undefined;
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal,
      ...(detail ? {roughnessMap:detail}: {}) });
    CACHE.set(key, m);
  }
  return m;
}
