/**
 * Dither a crown that sits on the line from the camera to the hero.
 * One shared material, one program: fragments on the line are discarded in a
 * screen-door pattern. The forest batch stays one draw. ?cam=0 leaves the uniform off.
 */
import * as THREE from 'three';

export const veilU = {
  cam: { value: new THREE.Vector4(0, 0, 0, 0) },
  hero: { value: new THREE.Vector3() },
};

export function setVeil(on: boolean, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): void {
  veilU.cam.value.set(cx, cy, cz, on ? 1 : 0);
  veilU.hero.value.set(hx, hy, hz);
}

const VEIL_GLSL = /* glsl */ `
  if (tfVeil.w > 0.5) {
    vec3 ab = tfVeilHero - tfVeil.xyz;
    float ab2 = dot(ab, ab);
    float vt = ab2 > 0.04 ? clamp(dot(vTfWorld - tfVeil.xyz, ab) / ab2, 0.0, 1.0) : 0.0;
    vec3 q = tfVeil.xyz + ab * vt;
    float d = length(vTfWorld - q);
    if (vt > 0.06 && vt < 0.94 && d < 1.25) {
      float keep = smoothstep(0.12, 1.2, d);
      float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (ign > keep) discard;
    }
  }
`;

/** MeshBasic / standard crowns that are not already on the wind shader. */
export function installBasicVeil(mat: THREE.Material): void {
  const m = mat as THREE.Material & { userData: { tfVeil?: number; tfWind?: number } };
  if (m.userData.tfVeil || m.userData.tfWind) return;
  m.userData.tfVeil = 1;
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey?.bind(m);
  m.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}-veil`;
  m.onBeforeCompile = (shader, renderer) => {
    prev?.call(m, shader, renderer);
    shader.uniforms.tfVeil = veilU.cam;
    shader.uniforms.tfVeilHero = veilU.hero;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTfWorld;\n')
      .replace(
        '#include <project_vertex>',
        `
        vec4 tfLocal = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          tfLocal = instanceMatrix * tfLocal;
        #endif
        vTfWorld = (modelMatrix * tfLocal).xyz;
        #include <project_vertex>
        `,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 tfVeil;\nuniform vec3 tfVeilHero;\nvarying vec3 vTfWorld;\n')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${VEIL_GLSL}`);
  };
  m.needsUpdate = true;
}

export const VEIL_SNIPPET = VEIL_GLSL;
