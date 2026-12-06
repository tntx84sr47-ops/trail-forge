/** Pure math and shader-source transformation for opt-in vegetation cover fade. */
export function fadeAlpha(distance, start, end) {
  if (![distance, start, end].every(Number.isFinite) || start < 0 || end <= start) return 1;
  const t = Math.max(0, Math.min(1, (distance - start) / (end - start)));
  return 1 - t * t * (3 - 2 * t);
}

/**
 * Dither away opaque vegetation before its sector is culled. Keep wind, aim-tunnel,
 * height fog and existing material hooks intact. Return null if a shader changed:
 * an unrecognized anchor must never break the entire scene.
 */
export function patchVegetationFade(vertex, fragment, start, end) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > 1000) return null;
  if (typeof vertex !== 'string' || typeof fragment !== 'string') return null;
  const common = '#include <common>';
  const vertAnchor = '#include <fog_vertex>';
  const fragAnchor = '#include <color_fragment>';
  const once = (s, marker) => s.includes(marker) && s.indexOf(marker) === s.lastIndexOf(marker);
  if (![common, vertAnchor].every((m) => once(vertex, m)) || ![common, fragAnchor].every((m) => once(fragment, m))) return null;
  if (vertex.includes('vTfCoverDelta') || fragment.includes('vTfCoverDelta')) return null;

  const varying = '\nvarying vec2 vTfCoverDelta;\n';
  const v = vertex.replace(common, common + varying).replace(vertAnchor, `
    // World-horizontal distance, independent of camera pitch or terrain altitude.
    vec4 tfCoverPos = vec4(transformed, 1.0);
    #ifdef USE_BATCHING
      tfCoverPos = batchingMatrix * tfCoverPos;
    #endif
    #ifdef USE_INSTANCING
      tfCoverPos = instanceMatrix * tfCoverPos;
    #endif
    vTfCoverDelta = (modelMatrix * tfCoverPos).xz - cameraPosition.xz;
    ${vertAnchor}`);
  const f = fragment.replace(common, common + varying).replace(fragAnchor, `${fragAnchor}
    {
      float tfCoverD = length(vTfCoverDelta);
      if (tfCoverD >= ${end.toFixed(3)}) discard;
      if (tfCoverD > ${start.toFixed(3)}) {
        float tfCoverA = 1.0 - smoothstep(${start.toFixed(3)}, ${end.toFixed(3)}, tfCoverD);
        float tfCoverNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        if (tfCoverNoise >= tfCoverA) discard;
      }
    }`);
  return { vertexShader: v, fragmentShader: f };
}
