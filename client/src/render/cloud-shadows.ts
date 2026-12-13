/**
 * GFX-5 cloud shadows (see cloud-shadows-model.ts): soft cloud shade drifting over the land with the wind.
 * Patches three's light chunks once at start-up and shares ONE uniform object with every built-in lit material
 * (standard / physical / lambert / phong / toon — the terrain is a MeshStandardMaterial, so the ground gets it too).
 * three's cloneUniforms copies plain-object values by reference, and the renderer re-uploads a material's uniforms on its
 * first draw of every frame, so moving this one object moves the clouds everywhere. 0 draw calls, no texture.
 * Custom ShaderMaterials never receive the uniform: it reads as 0 there = no shade.
 */
import * as THREE from 'three';
import {
  advance, cloudParsGlsl, cloudsOn, cloudTarget, DIR_ANCHOR, easeParams, MARK, SUN_ANCHOR, SUN_GLSL, WORLD_POS_GLSL,
  type CloudParams,
} from './cloud-shadows-model.ts';

/** x, y = noise offset (cells), z = cover, w = strength. A plain object on purpose (see above). */
export const cloudUniform = { value: { x: 17.3, y: 41.9, z: 0, w: 0 } };

let active = false;
let params: CloudParams = { cover: 0, strength: 0 };
/** Tests / screenshots only: pin the strength (null = follow the weather). */
let forced: number | null = null;
export const cloudShadowsActive = (): boolean => active;

/** Returns true when installed. Call once, before the first render. Leaves the chunks alone when three's text is unexpected. */
export function installCloudShadows(search: string): boolean {
  if (!cloudsOn(search) || active) return active;
  const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
  const begin = chunks.lights_fragment_begin ?? '';
  const at = begin.indexOf(DIR_ANCHOR);
  const sun = at >= 0 ? begin.indexOf(SUN_ANCHOR, at) : -1;
  if (!begin.includes(MARK)) {
    if (at < 0 || sun < 0) return false; // a future three changed the chunk: no clouds rather than broken shaders
    chunks.lights_fragment_begin =
      begin.slice(0, at + DIR_ANCHOR.length) + WORLD_POS_GLSL + begin.slice(at + DIR_ANCHOR.length, sun) + SUN_GLSL + begin.slice(sun);
    chunks.lights_pars_begin = (chunks.lights_pars_begin ?? '') + cloudParsGlsl();
  }
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, THREE.IUniform> }>;
  for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) if (lib[k]) lib[k].uniforms.tfCloud = cloudUniform;
  active = true;
  (window as unknown as { __tfClouds?: unknown }).__tfClouds = { u: cloudUniform.value, params: () => ({ ...params }), settle: settleCloudShadows, force: (w: number | null) => { forced = w; } };
  return true;
}

/** Once per frame: drift with the wind, roll cover/strength toward the weather and the sun height. */
export function updateCloudShadows(dt: number, weather: string, timeOfDay: number, wind: number): void {
  if (!active) return;
  const u = cloudUniform.value;
  const o = advance({ x: u.x, y: u.y }, wind, Math.min(dt, 0.25));
  params = easeParams(params, cloudTarget(weather, timeOfDay), dt);
  u.x = o.x;
  u.y = o.y;
  u.z = params.cover;
  u.w = forced ?? params.strength;
}

/** Tests / screenshots: jump straight to the target (no 10 s roll-in). */
export function settleCloudShadows(weather: string, timeOfDay: number): void {
  params = cloudTarget(weather, timeOfDay);
  cloudUniform.value.z = params.cover;
  cloudUniform.value.w = params.strength;
}
