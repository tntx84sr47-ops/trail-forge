/**
 * GX-FIRE: warm campfire fill inside three's existing standard-material
 * lighting chunk. No extra PointLight, no pass, no triangles. Uniforms are
 * shared, so one sync updates every MeshStandardMaterial. `?fire=0` and
 * Low / software / battery saver leave the fill at 0.
 *
 * OSS: a second PointLight / RectAreaLight is the usual hearth, but the
 * iPhone already caps lights (lantern pool is High 2 / Ultra 4) and the
 * camp already has one PointLight. This stays ALU-only. See docs/oss/REGISTRY.md.
 */
import * as THREE from 'three';
import { nightFireFlick } from './phone-night.ts';
import { phoneFire } from './phone-fire-model.ts';

const U = {
  fire: { value: 0 },
  pos: { value: new THREE.Vector3() },
};

/**
 * Appended to ShaderChunk.lights_fragment_end (after GX-LIGHT). Uniforms are
 * NOT declared here — GLSL forbids uniforms inside a function.
 */
export const PHONE_FIRE_GLSL = /* glsl */ `
#ifdef TF_PHONE_FIRE
  {
    float tfFk = tfFire;
    if (tfFk > 0.001) {
      vec3 tfFireView = (viewMatrix * vec4(tfFirePos, 1.0)).xyz;
      vec3 tfFragView = -vViewPosition;
      vec3 tfToFire = tfFireView - tfFragView;
      float tfFireD = length(tfToFire);
      float tfAtten = tfFk * pow(1.0 - smoothstep(1.15, 9.5, tfFireD), 1.45);
      vec3 tfFireN = tfToFire / max(tfFireD, 0.08);
      float tfNdl = saturate(dot(geometryNormal, tfFireN));
      vec3 tfFireCol = vec3(1.0, 0.46, 0.14);
      reflectedLight.directDiffuse += material.diffuseColor * tfFireCol * (0.22 + 0.72 * tfNdl) * tfAtten;
      reflectedLight.indirectDiffuse += material.diffuseColor * tfFireCol * 0.12 * tfAtten * (1.0 - tfNdl);
    }
  }
#endif
`;

const PHONE_FIRE_PRELUDE = `#define TF_PHONE_FIRE
uniform float tfFire;
uniform vec3 tfFirePos;
`;

let installed = false;
let compiles = 0;
let force: 'auto' | 'off' = 'auto';
let frozen = false;

type ShaderArg = { uniforms: Record<string, unknown>; fragmentShader: string };

export function installPhoneFire(): void {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk.lights_fragment_end;
  if (chunk && !chunk.includes('TF_PHONE_FIRE')) {
    THREE.ShaderChunk.lights_fragment_end = chunk + PHONE_FIRE_GLSL;
  }
  const proto = THREE.Material.prototype as unknown as {
    onBeforeCompile: (shader: ShaderArg, renderer?: unknown) => void;
  };
  const prev = proto.onBeforeCompile;
  proto.onBeforeCompile = function (this: THREE.Material, shader: ShaderArg, renderer?: unknown) {
    prev?.call(this, shader, renderer);
    const m = this as THREE.MeshStandardMaterial;
    if (!m.isMeshStandardMaterial) return;
    if (!shader.fragmentShader.includes('#define TF_PHONE_FIRE')) {
      shader.fragmentShader = PHONE_FIRE_PRELUDE + shader.fragmentShader;
    }
    shader.uniforms.tfFire = U.fire;
    shader.uniforms.tfFirePos = U.pos;
    compiles++;
  };
  if (typeof window !== 'undefined') {
    (window as unknown as { __tfPhoneFire?: unknown }).__tfPhoneFire = {
      read: () => ({ fire: U.fire.value, compiles, x: U.pos.value.x, y: U.pos.value.y, z: U.pos.value.z }),
      force: (mode: 'auto' | 'off') => {
        force = mode;
        if (mode === 'off') U.fire.value = 0;
      },
      freeze: () => {
        frozen = true;
      },
    };
  }
}

export function syncPhoneFire(
  q: 'low' | 'medium' | 'high' | 'ultra',
  soft: boolean,
  night: number,
  pos: THREE.Vector3,
  cam: THREE.Vector3,
  flick: number,
  search: string,
): void {
  U.pos.value.copy(pos);
  if (frozen) return;
  const enabled = force !== 'off' && !/[?&]fire=0(?:&|$)/.test(search);
  const dist = pos.distanceTo(cam);
  U.fire.value = phoneFire(q, soft, night, dist, enabled) * nightFireFlick(0.88 + 0.12 * flick);
}
