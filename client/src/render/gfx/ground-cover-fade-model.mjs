/** Bounds leave a full snapped-cell buffer between generation edge and visible cover. */
export function nearCoverFadeBounds(radius) {
  if (!Number.isFinite(radius) || radius <= 0) return [0,1];
  const end = Math.max(1, radius - 8);
  return [Math.max(0, end - 12), end];
}
/** Layer radial per-pixel dither after the pre-existing grass wind/aim shader. */
export function injectNearCoverFade(fragment) {
  const marker = '#include <dithering_fragment>';
  if (!fragment.includes(marker) || !fragment.includes('varying vec3 vTfWorld;') || fragment.includes('uTfCoverEdge')) return fragment;
  return 'uniform vec2 uTfCoverEdge;\n' + fragment.replace(marker, `
    {
      float tfCoverDist = length(vTfWorld.xz - cameraPosition.xz);
      float tfCoverAlpha = 1.0 - smoothstep(uTfCoverEdge.x, uTfCoverEdge.y, tfCoverDist);
      float tfCoverNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (tfCoverNoise > tfCoverAlpha) discard;
    }
    ${marker}`);
}
