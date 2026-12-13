/**
 * GX-LIGHT: silhouette rim + ground bounce inside three's existing standard-material
 * lighting chunk (three 0.187: geometryNormal / geometryViewDir). No render target,
 * no extra pass, no extra triangles. Uniforms are shared, so one sync updates every
 * material. `?light=0` and Low / software / battery saver leave the uniforms at 0.
 *
 * OSS: a PMREM environment (three's own PMREMGenerator) is the usual outdoor fill,
 * but fromScene hitches and then every standard fragment samples a cube. The phone
 * camp is already far over the triangle budget, so this stays ALU-only. See
 * docs/oss/REGISTRY.md.
 */
import * as THREE from 'three';
import { phoneLight } from './phone-light-model.ts';

const U = {
  wrap: { value: 0 },
  rim: { value: 0 },
  warm: { value: 0 },
  sky: { value: new THREE.Color(0xb8d8ff) },
  sun: { value: new THREE.Color(0xfff0c8) },
  ground: { value: new THREE.Color(0x6e8a48) },
};

/**
 * Appended to ShaderChunk.lights_fragment_end, which three includes inside main().
 * Uniforms are NOT declared here (GLSL forbids uniforms inside a function). The
 * onBeforeCompile hook prepends them at global scope, next to the TF_PHONE_LIGHT define.
 */
export const PHONE_LIGHT_GLSL = /* glsl */ `
#ifdef TF_PHONE_LIGHT
  {
    float tfNdV = saturate(dot(geometryNormal, geometryViewDir));
    float tfEdge = pow(1.0 - tfNdV, 2.5);
    vec3 tfRimCol = mix(tfSky, tfSun, clamp(tfWarm, 0.0, 1.0));
    reflectedLight.indirectSpecular += tfRimCol * tfEdge * tfRim;
    float tfLit = saturate(dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114)) * 6.0);
    reflectedLight.indirectDiffuse += material.diffuseColor * tfGround * tfWrap * (1.0 - tfLit);
  }
#endif
`;

const PHONE_LIGHT_PRELUDE = `#define TF_PHONE_LIGHT
uniform float tfWrap;
uniform float tfRim;
uniform float tfWarm;
uniform vec3 tfSky;
uniform vec3 tfSun;
uniform vec3 tfGround;
`;

let installed = false;
let compiles = 0;
let force: 'auto' | 'off' = 'auto';

type ShaderArg = { uniforms: Record<string, unknown>; fragmentShader: string };

export function installPhoneLight(): void {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk.lights_fragment_end;
  if (chunk && !chunk.includes('TF_PHONE_LIGHT')) {
    THREE.ShaderChunk.lights_fragment_end = chunk + PHONE_LIGHT_GLSL;
  }
  const proto = THREE.Material.prototype as unknown as {
    onBeforeCompile: (shader: ShaderArg, renderer?: unknown) => void;
  };
  const prev = proto.onBeforeCompile;
  proto.onBeforeCompile = function (this: THREE.Material, shader: ShaderArg, renderer?: unknown) {
    prev?.call(this, shader, renderer);
    const m = this as THREE.MeshStandardMaterial;
    if (!m.isMeshStandardMaterial) return;
    if (!shader.fragmentShader.includes('#define TF_PHONE_LIGHT')) {
      shader.fragmentShader = PHONE_LIGHT_PRELUDE + shader.fragmentShader;
    }
    shader.uniforms.tfWrap = U.wrap;
    shader.uniforms.tfRim = U.rim;
    shader.uniforms.tfWarm = U.warm;
    shader.uniforms.tfSky = U.sky;
    shader.uniforms.tfSun = U.sun;
    shader.uniforms.tfGround = U.ground;
    compiles++;
  };
  if (typeof window !== 'undefined') {
    (window as unknown as { __tfPhoneLight?: unknown }).__tfPhoneLight = {
      read: () => ({ wrap: U.wrap.value, rim: U.rim.value, warm: U.warm.value, compiles }),
      force: (mode: 'auto' | 'off') => {
        force = mode;
      },
    };
  }
}

export function peekPhoneLightU(): {
  wrap: { value: number };
  rim: { value: number };
  warm: { value: number };
  sky: { value: THREE.Color };
} {
  return { wrap: U.wrap, rim: U.rim, warm: U.warm, sky: U.sky };
}

export function syncPhoneLight(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  grade: { night: number; gold: number; gloom: number },
  hemi: { color: THREE.Color; groundColor: THREE.Color },
  sun: THREE.Color,
  search: string,
): void {
  const enabled = force !== 'off' && !/[?&]light=0(?:&|$)/.test(search);
  const L = phoneLight(q, soft, grade, enabled);
  U.wrap.value = L.wrap;
  U.rim.value = L.rim;
  U.warm.value = L.warm;
  U.sky.value.copy(hemi.color);
  U.ground.value.copy(hemi.groundColor);
  U.sun.value.copy(sun);
}
