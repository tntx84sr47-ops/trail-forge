/**
 * GFX-SNOWLINE (see snowline-model.ts): snow on the high ridge above a line that drops after rain and melts back in the sun.
 * LIVEOPS. Same pattern as the cloud shadows (render/cloud-shadows.ts): patches three's light chunks once at start-up and shares ONE uniform object with every
 * built-in lit material (standard / physical / lambert / phong / toon), so ground, rocks, tree crowns and roofs all take it.
 * 0 draw calls, no texture, one branch per fragment below the line. Custom ShaderMaterials never get the uniform: it reads 0 = off.
 * ?snow=0 leaves three's chunks untouched.
 */
import * as THREE from 'three';
import { easeFrost, fieldsOk, frostTarget, LINE_START, MARK, snowFragGlsl, snowOn, snowParsGlsl, stepLine } from './snowline-model.ts';

/** x = line (world m), y = frost 0..1, z unused, w = on. A plain object on purpose (three's cloneUniforms keeps the reference). */
export const snowUniform = { value: { x: LINE_START, y: 0, z: 0, w: 1 } };

let active = false;
/** Tests / screenshots only: pin the line (null = follow the weather). */
let forcedLine: number | null = null;
export const snowlineActive = (): boolean => active;

/** Returns true when installed. Call once, before the first render. Leaves the chunks alone when three's text is unexpected. */
export function installSnowline(search: string): boolean {
  if (!snowOn(search) || active) return active;
  const chunks = THREE.ShaderChunk as unknown as Record<string, string>;
  const begin = chunks.lights_fragment_begin ?? '';
  if (!begin.includes(MARK)) {
    // a future three changed the chunks or the material fields this writes: no snow rather than broken shaders
    if (!fieldsOk(begin, chunks.lights_physical_fragment ?? '')) return false;
    chunks.lights_fragment_begin = snowFragGlsl() + begin;
    chunks.lights_pars_begin = (chunks.lights_pars_begin ?? '') + snowParsGlsl();
  }
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, THREE.IUniform> }>;
  for (const k of ['standard', 'physical', 'lambert', 'phong', 'toon']) if (lib[k]) lib[k].uniforms.tfSnow = snowUniform;
  active = true;
  (window as unknown as { __tfSnow?: unknown }).__tfSnow = {
    u: snowUniform.value,
    force: (line: number | null) => { forcedLine = line; if (line !== null) snowUniform.value.x = line; },
    frost: (k: number) => { snowUniform.value.y = k; },
  };
  return true;
}

/** Once per frame: move the line with the weather and the sun, ease the night frost. */
export function updateSnowline(dt: number, weather: string, timeOfDay: number): void {
  if (!active) return;
  const u = snowUniform.value;
  u.x = forcedLine ?? stepLine(u.x, weather, timeOfDay, dt);
  u.y = easeFrost(u.y, frostTarget(timeOfDay), dt);
}
