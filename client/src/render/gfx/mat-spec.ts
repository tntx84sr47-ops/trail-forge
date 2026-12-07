/**
 * G212: three-free material specs from graphics-direction.json (CI-safe).
 */
import direction from '../../../../data/graphics-direction.json';

export type MatKind = keyof typeof direction.materials;

export function matSpec(kind: MatKind, wet = false): { roughness: number; metalness: number } {
  const s = direction.materials[kind] as { roughness?: number; metalness?: number; wetRoughness?: number };
  return {
    roughness: wet ? (s.wetRoughness ?? s.roughness ?? 0.8) : (s.roughness ?? 0.8),
    metalness: s.metalness ?? 0,
  };
}

export const MAT_KINDS = Object.keys(direction.materials) as MatKind[];
