/**
 * GX-WET: darken + spec on tent canvas, wood, horse coat and tack/cloth.
 * Shared uniforms, so one write from WeatherFx.update reaches every classified
 * MeshStandardMaterial. Grass / terrain / wind-leaf keys are skipped (WORLD /
 * vegetation). Character files are not edited; unnamed hero/NPC materials are
 * not classified, so they stay dry.
 *
 * `?wet=0` and Low / software / battery leave tfSurfWet at 0.
 */
import * as THREE from 'three';
import { fx } from './fx.ts';
import { climateEnabled } from './phone-climate-model.ts';
import { phoneWet, wetEnabled } from './phone-wet-model.ts';

export const wetU = {
  wet: { value: 0 },
  near: { value: 0 },
};

/** Horse coat / tack hexes from world2/horse-coat.ts (copied, file not edited). */
const COAT = new Set([
  0x8a5533, 0x6a3e24, 0x1a120c, 0x9a5a2e, 0x7d4522, 0x7a3f1e, 0x231d19, 0x1a1512, 0x0e0b09, 0xaaa79f, 0x8f8b84,
  0xdcd8cf, 0xb8996a, 0x9c7f55, 0x2a2016, 0xd2a75c, 0xbb8f4a, 0xefe3c2, 0x8f7a72, 0x76625b, 0x2a1e18, 0xefeae0,
]);
const TACK = new Set([0x6b4228, 0x3d4a3a, 0x4a3020, 0x5a6a4a]);
const CLOTH = new Set([0xcbb892, 0x4a5a3a, 0x5a4030, 0x6a4a28]);

let installed = false;
let force: 'auto' | 'off' = 'auto';
let budgetOff = false;
let frozen = false;
let compiles = 0;

/** GX-BUDGET: shed wet ALU last (0 draws; frees GPU). */
export function setWetBudgetOff(off: boolean): void {
  budgetOff = off;
  if (off) {
    wetU.wet.value = 0;
    wetU.near.value = 0;
  }
}

type ShaderArg = { uniforms: Record<string, unknown>; fragmentShader: string; vertexShader: string };

export function classifyWet(mat: THREE.MeshStandardMaterial): number {
  const tagged = Number((mat.userData as { tfWetKind?: number }).tfWetKind ?? 0);
  if (tagged > 0) return tagged;
  const hex = mat.color?.getHex?.() ?? 0;
  // Anatomical horses already soak in actors/horse-anatomy-live (vertexColors).
  // WORLD painted coats keep the palette hex and no vertex colours — those we wet.
  if (COAT.has(hex) && !mat.vertexColors) return 3;
  if (TACK.has(hex) || CLOTH.has(hex)) return 4;
  const map = mat.map as THREE.Texture | null;
  const src = String((map as { name?: string } | null)?.name ?? (map as { image?: { src?: string } } | null)?.image?.src ?? '');
  if (/wood_planks|log_wall|wood_shingles/.test(src)) return 2;
  return 0;
}

export function installPhoneWet(): void {
  if (installed) return;
  installed = true;
  const std = THREE.MeshStandardMaterial.prototype;
  const prevKey = std.customProgramCacheKey;
  std.customProgramCacheKey = function (this: THREE.MeshStandardMaterial) {
    const base = prevKey ? prevKey.call(this) : '';
    const kind = classifyWet(this);
    return kind ? `${base}|gx-wet${kind}` : base;
  };
  const proto = THREE.Material.prototype as unknown as {
    onBeforeCompile: (shader: ShaderArg, renderer?: unknown) => void;
  };
  const prev = proto.onBeforeCompile;
  proto.onBeforeCompile = function (this: THREE.Material, shader: ShaderArg, renderer?: unknown) {
    prev?.call(this, shader, renderer);
    const m = this as THREE.MeshStandardMaterial;
    if (!m.isMeshStandardMaterial) return;
    // applyWind / terrain set an OWN cache-key function. Do not read the
    // prototype key — it is onBeforeCompile.toString() and contains 'tfwind'.
    const ownKey = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey')
      ? String(m.customProgramCacheKey())
      : '';
    if (ownKey.includes('tfwind') || ownKey.includes('gx-ground')) return;
    const kind = classifyWet(m);
    if (!kind) return;
    if (shader.fragmentShader.includes('tfSurfWet')) {
      shader.uniforms.tfSurfWet = wetU.wet;
      shader.uniforms.tfWetKind = { value: kind };
      return;
    }
    shader.uniforms.tfSurfWet = wetU.wet;
    shader.uniforms.tfWetKind = { value: kind };
    shader.fragmentShader = `uniform float tfSurfWet;\nuniform float tfWetKind;\n` + shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (tfSurfWet > 0.001 && tfWetKind > 0.5) {
          float tfDk = tfWetKind < 1.5 ? 0.50 : tfWetKind < 2.5 ? 0.64 : tfWetKind < 3.5 ? 0.72 : 0.58;
          diffuseColor.rgb *= mix(vec3(1.0), vec3(tfDk), tfSurfWet);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (tfSurfWet > 0.001 && tfWetKind > 0.5) {
          float tfGl = tfWetKind < 1.5 ? 0.22 : tfWetKind < 2.5 ? 0.30 : tfWetKind < 3.5 ? 0.36 : 0.26;
          roughnessFactor = mix(roughnessFactor, tfGl, tfSurfWet * 0.9);
        }`,
      );
    compiles++;
  };
  if (typeof window !== 'undefined') {
    (window as unknown as { __tfPhoneWet?: unknown }).__tfPhoneWet = {
      read: () => ({ wet: wetU.wet.value, near: wetU.near.value, compiles }),
      force: (mode: 'auto' | 'off') => {
        force = mode;
        if (mode === 'off') {
          wetU.wet.value = 0;
          wetU.near.value = 0;
        }
      },
      set: (wet: number, near: number) => {
        wetU.wet.value = wet;
        wetU.near.value = near;
      },
      freeze: () => {
        frozen = true;
      },
    };
  }
}

export function syncPhoneWet(q: 'low' | 'medium' | 'high' | 'ultra', soft: boolean, search: string): void {
  if (frozen) return;
  const on = force !== 'off' && !budgetOff && wetEnabled(q, soft, search) && climateEnabled(q, soft, search);
  wetU.wet.value = phoneWet(q, soft, fx.wet.value, on);
  wetU.near.value = on && fx.rain.value > 0.02 ? Math.min(1, fx.rain.value / 0.55) : 0;
}
