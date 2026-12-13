/**
 * GX-LEAF: sun through leaves on the grass and tree materials the phone already draws.
 *
 * A few ALU in the existing MeshStandard fragment (the GFX-02 backlight term).
 * No render target, no extra pass, no extra triangles, no leaf-litter instances.
 * The litter batch in `gfx/runtime.ts` stays behind `?gfx=1`.
 *
 * The hook is the shared wind `onBeforeCompile` (it calls Material.prototype first).
 * Only grass (`tfwind-g`) and the forest crown / bush materials are patched.
 * Bark shares the tree material, so a green-vs-brown test keeps trunks dark.
 * `?leaf=0`, Low, software GL, and battery saver write gain 0.
 *
 * OSS: MeshPhysicalMaterial transmission re-renders the scene into a framebuffer;
 * three's SubsurfaceScatteringShader would replace wind and fog. See docs/oss/REGISTRY.md.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import {
  foliageWindKey,
  leafOptOut,
  leafSoftware,
  leafSunHeight,
  leafTransmission,
  type LeafQ,
} from './leaf-transmission-model.ts';

const U = {
  gain: { value: 0 },
  sun: { value: new THREE.Vector3(0, 1, 0) },
};

const LEAF_PRELUDE = `#define TF_LEAF_XMIT
uniform float tfLeafGain;
uniform vec3 tfLeafSun;
`;

/** Inside main(), after emissivemap, where totalEmissiveRadiance and diffuseColor exist. */
const LEAF_BODY = /* glsl */ `
{
  // Toward the sun in world space. Positive when this fragment sits between the camera and the sun.
  // GFX-02's tight pow-3 lobe, plus a wider one: on a phone the sun rarely sits
  // on a single view ray through a crown, and the cover clump was a close-up blade.
  vec3 tfToSun = normalize(vTfWorld - cameraPosition);
  float tfAlign = max(0.0, dot(tfToSun, normalize(tfLeafSun)));
  float tfBack = pow(tfAlign, 3.0) * 0.72 + pow(tfAlign, 1.45) * 0.62;
  float tfThin = smoothstep(0.05, 0.42, clamp(vTfH, 0.0, 1.0));
  float tfGreen = smoothstep(0.015, 0.12, diffuseColor.g - diffuseColor.r);
  totalEmissiveRadiance += diffuseColor.rgb * vec3(0.85, 1.0, 0.48) * (tfBack * tfThin * tfGreen * tfLeafGain);
}
`;

type ShaderArg = { uniforms: Record<string, unknown>; fragmentShader: string };

let installed = false;
let compiles = 0;
let force: 'auto' | 'off' = 'auto';
const seen = new Set<string>();
let glName: string | null = null;
const sunDir = new THREE.Vector3();

const isQ = (q: string): q is LeafQ => q === 'low' || q === 'medium' || q === 'high' || q === 'ultra';

export function installLeafTransmission(): void {
  if (installed) return;
  installed = true;
  const proto = THREE.Material.prototype as unknown as {
    onBeforeCompile: (this: THREE.Material, shader: ShaderArg, renderer?: unknown) => void;
  };
  const prev = proto.onBeforeCompile;
  proto.onBeforeCompile = function (this: THREE.Material, shader: ShaderArg, renderer?: unknown) {
    prev?.call(this, shader, renderer);
    const key = this.customProgramCacheKey?.() ?? '';
    if (!foliageWindKey(key)) return;
    seen.add(key);
    if (!shader.fragmentShader.includes('tfLeafGain')) {
      const next = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${LEAF_BODY}`,
      );
      if (next === shader.fragmentShader) {
        console.warn('leaf transmission: emissivemap hook missing on ' + key);
        return;
      }
      shader.fragmentShader = LEAF_PRELUDE + next;
    }
    shader.uniforms.tfLeafGain = U.gain;
    shader.uniforms.tfLeafSun = U.sun;
    compiles++;
  };
  if (typeof window !== 'undefined') {
    (window as unknown as { __tfLeaf?: unknown }).__tfLeaf = {
      read: () => ({
        gain: U.gain.value,
        compiles,
        foliage: seen.size,
        trees: [...seen].some((k) => k.startsWith('tfwind-f-7-')),
        bushes: [...seen].some((k) => k.startsWith('tfwind-f-1.6-')),
        grass: [...seen].some((k) => k.startsWith('tfwind-g')),
      }),
      force: (mode: 'auto' | 'off') => {
        force = mode;
      },
    };
  }
}

function rendererName(parent: HTMLElement): string {
  if (glName !== null) return glName;
  const canvas = parent.querySelector('canvas');
  const gl = (canvas?.getContext('webgl2') ?? canvas?.getContext('webgl')) as WebGLRenderingContext | null;
  glName = gl ? String(gl.getParameter(gl.RENDERER) || '') : '';
  return glName;
}

/** One call per frame, after the sun has moved. Shared uniforms, so every foliage material follows. */
export function syncLeafTransmission(
  scene: THREE.Object3D,
  state: { quality: string; batterySaver?: boolean; timeOfDay: number; weather: string },
  parent: HTMLElement,
  search: string,
): void {
  let sun: THREE.DirectionalLight | undefined;
  for (const o of scene.children) {
    const light = o as THREE.DirectionalLight;
    if (light.isDirectionalLight && light.castShadow) {
      sun = light;
      break;
    }
  }
  if (sun) sunDir.copy(sun.position).sub(sun.target.position);
  if (sunDir.lengthSq() < 1e-8) sunDir.set(0, 1, 0);
  else sunDir.normalize();
  U.sun.value.copy(sunDir);
  const q = isQ(state.quality) ? state.quality : 'low';
  const soft = leafSoftware(search, rendererName(parent), typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const enabled = force !== 'off' && !leafOptOut(search);
  const rain = state.weather === 'storm' ? 1 : state.weather === 'rain' ? Math.max(fx.rain.value, 0.65) : fx.rain.value;
  const L = leafTransmission(q, {
    soft,
    saver: !!state.batterySaver,
    day: leafSunHeight(state.timeOfDay),
    rain,
    enabled,
  });
  U.gain.value = L.gain;
}
