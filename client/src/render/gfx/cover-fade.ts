import type * as THREE from 'three';
import { patchVegetationFade } from './cover-fade-model.mjs';

/** Fade ends 20m before the conservative horizontal sector culling threshold. */
export const COVER_FADE = {
  undergrowth: { start: 125, end: 150 },
  reeds: { start: 145, end: 170 },
} as const;
export type CoverKind = keyof typeof COVER_FADE;
const installed = new WeakSet<THREE.Material>();

/**
 * Opt-in: call on a freshly constructed group before first render, while it
 * contains ONLY locally owned direct InstancedMeshes (before async GLB rocks).
 * Preserve wind, aim and fog hooks. Do not change cast-shadow, collisions,
 * positions, or the vegetation sector culler.
 */
export function installCoverFade(group: THREE.Group, kind: CoverKind): number {
  const { start, end } = COVER_FADE[kind];
  let count = 0;
  for (const object of group.children) {
    const mesh = object as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh || Array.isArray(mesh.material)) continue;
    const material = mesh.material;
    if (installed.has(material) || material.transparent || material.alphaTest > 0 || material.opacity !== 1) continue;
    const previous = material.onBeforeCompile;
    const previousKey = material.customProgramCacheKey();
    material.onBeforeCompile = function (shader, renderer) {
      previous.call(this, shader, renderer);
      const changed = patchVegetationFade(shader.vertexShader, shader.fragmentShader, start, end);
      if (!changed) return; // Fail closed if upstream Three/GLSL chunks change.
      shader.vertexShader = changed.vertexShader;
      shader.fragmentShader = changed.fragmentShader;
    };
    material.customProgramCacheKey = () => `${previousKey}|tf-cover-v2-${kind}-${start}-${end}`;
    material.needsUpdate = true;
    installed.add(material);
    count++;
  }
  return count;
}
