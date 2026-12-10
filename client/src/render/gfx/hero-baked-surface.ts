import * as THREE from 'three';

/** Preserve the original surface factors through the existing live hero's color
 * bake. Each source triangle has one material; vertices retain that material's
 * factors. No new mesh, texture, draw group or animation pivot is introduced. */
export function bakeHeroSurfaceFactors(geometry: THREE.BufferGeometry, source: THREE.MeshStandardMaterial): void {
  const count = geometry.getAttribute('position').count;
  // UNORM16: 4 bytes/vertex, preserving arbitrary factors with <= 1/131070 error.
  const values = new Uint16Array(count * 2);
  const rough = Number.isFinite(source.roughness) ? Math.min(1, Math.max(0, source.roughness)) : 0.75;
  const metal = Number.isFinite(source.metalness) ? Math.min(1, Math.max(0, source.metalness)) : 0.02;
  for (let i = 0; i < count; i++) {
    values[i * 2] = Math.round(rough * 65535);
    values[i * 2 + 1] = Math.round(metal * 65535);
  }
  geometry.setAttribute('tfHeroSurface', new THREE.BufferAttribute(values, 2, true));
}

export function createHeroBakedMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.02 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 tfHeroSurface;\nvarying vec2 vTfHeroSurface;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTfHeroSurface = tfHeroSurface;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vTfHeroSurface;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vTfHeroSurface.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vTfHeroSurface.y;');
  };
  material.customProgramCacheKey = () => 'tf-hero-baked-surface-v2-unorm16';
  material.userData.bakeable = true;
  return material;
}
