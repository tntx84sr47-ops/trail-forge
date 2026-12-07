import * as THREE from 'three';

/** WORLD v2 distance limits; fade completes before sector-cull removes a cell.
 * Horizontal world distance matches sector-cull.ts rather than fog depth.
 */
export const COVER_FADE = {
  undergrowth: [130, 165],
  reeds: [150, 185],
} as const;
export type CoverKind = keyof typeof COVER_FADE;
export function coverOpacity(distance: number, start: number, end: number): number {
  const t = Math.max(0, Math.min(1, (distance - start) / (end - start)));
  return 1 - t * t * (3 - 2 * t);
}
const installed = new WeakMap<THREE.Material, CoverKind>();

/** Install AFTER applyWind. Preserve wind, fog, aim tunnel and the original cache key.
 * Only use for undergrowth/reeds materials that are not shared with unrelated meshes.
 */
export function applyCoverFade(material: THREE.Material, kind: CoverKind): void {
  const previous = installed.get(material);
  if (previous === kind) return;
  if (previous) throw new Error('Cover fade material shared across groups');
  const [start, end] = COVER_FADE[kind];
  const compile = material.onBeforeCompile;
  const cache = material.customProgramCacheKey();
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    // The wind hook supplies vTfWorld, including instancing and sway.
    // Refuse unsupported materials rather than producing a broken shader.
    if (!shader.fragmentShader.includes('varying vec3 vTfWorld;') ||
        !shader.fragmentShader.includes('#include <color_fragment>')) return;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float tfCoverDistance = length(vTfWorld.xz - cameraPosition.xz);
        float tfCoverAlpha = 1.0 - smoothstep(${start.toFixed(1)}, ${end.toFixed(1)}, tfCoverDistance);
        float tfCoverNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (tfCoverAlpha <= 0.0 || tfCoverNoise >= tfCoverAlpha) discard;
      }`,
    );
  };
  material.customProgramCacheKey = () => cache + ':tf-cover-' + kind;
  installed.set(material, kind);
  material.needsUpdate = true;
}
