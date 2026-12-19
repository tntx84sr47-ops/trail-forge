/**
 * GFX-15 (ITEMS/GFX): applies held-look-model.ts to the tool the hero holds (the `tool:<kind>` group made by
 * tool-meshes.ts shapedToolMesh, a fresh clone per hold). Its materials are shared caches (render/gfx/materials.ts
 * matFor), so the first change gives each mesh of this clone its own copy; later changes re-tint those copies. Metal
 * parts (metalness ≥ 0.4) take the grade steel and the rust; wood / leather darken with wear. Re-made only when the
 * look key changes (grade or a 20 % wear band). 0 extra draws. Off with ?toollook=0. QA readout: window.__tfHeldLook.
 */
import * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { DUST, heldCondition, lookKey, MUD, RIME, RUST, SNOW, tintHex, toolLook, type ToolLook } from './held-look-model.ts';
import { heroWeather } from './gear-weather-model.ts';
import { workGrime, workGrimeOn } from './work-grime-model.ts';

const WORK_ON = workGrimeOn();

/** GFX-64: the work dirt on `pid`'s `tool` as a look part and its key part ('' / {} when clean or ?workgrime=0). */
export function workPart(pid: string, tool: string | null | undefined): { key: string; look: { work?: { k: number; color: number } } } {
  const d = WORK_ON ? workGrime.of(pid, tool) : null;
  return d ? { key: '|' + workGrime.key(pid, tool), look: { work: { k: d.k, color: d.color } } } : { key: '', look: {} };
}

type Base = { color: number; rough: number; metal: number; metalPart: boolean };

export function heldLookOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('toollook') !== '0';
}

export class HeldLook {
  private on = heldLookOn();
  /** Last applied key per held group (e2e: `key`, `metal` = first metal part's colour). */
  key = '';
  metal = -1;
  private held: THREE.Object3D | null = null;

  constructor() {
    if (this.on) (globalThis as { __tfHeldLook?: HeldLook }).__tfHeldLook = this;
  }

  update(root: THREE.Object3D | undefined, state: GameState, tool: string | null | undefined): void {
    if (!this.on || !root || !tool) return;
    const held = root.getObjectByName(`tool:${tool}`);
    if (!held) return;
    this.held = held;
    const c = heldCondition(state, tool);
    if (!c) return;
    // GFX-53: the hero's weather on the tool in the hand (wet / snow / rime); part of the key, so it re-tints on a change
    const w = heroWeather.w;
    const wp = workPart(state.activeId, tool); // GFX-64: dirt from the work on it
    const key = lookKey(tool, c.grade, c.cond) + (w ? '|' + w.key('tool') : '') + wp.key;
    if (held.userData.heldLookKey === key) return;
    held.userData.heldLookKey = key;
    this.key = key;
    this.metal = applyCondition(held, { ...(w ? { ...toolLook(c.grade, c.cond), ...w.look('tool'), mud: 0 } : toolLook(c.grade, c.cond)), ...wp.look });
  }

  /** World centre of the held tool's bounds (e2e close-ups), or null. */
  where(): { x: number; y: number; z: number } | null {
    if (!this.held?.parent) return null;
    const v = new THREE.Box3().setFromObject(this.held).getCenter(new THREE.Vector3());
    return { x: v.x, y: v.y, z: v.z };
  }
}

/**
 * Tints every mesh under `obj` for a condition look (GFX-15 held tools, GFX-16 worn gear). The first call gives each
 * mesh its own copy of its (shared, cached) material and remembers the built colour; later calls re-tint from that.
 * Metal parts (metalness ≥ 0.4) take the grade steel, rust, roughness and the legendary glint; other parts fade toward
 * dust (`look.fade`) and darken with grime. Returns the first metal part's colour (or −1): an e2e readout.
 */
export function applyCondition(obj: THREE.Object3D, look: ToolLook): number {
  let firstMetal = -1;
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const src = mesh.material as THREE.MeshStandardMaterial;
    if (!src || Array.isArray(src) || !(src as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial) return;
    let base = mesh.userData.heldBase as Base | undefined;
    let mat = src;
    if (!base) {
      base = { color: src.color.getHex(), rough: src.roughness, metal: src.metalness, metalPart: src.metalness >= 0.4 };
      mesh.userData.heldBase = base;
      mat = src.clone();
      mesh.material = mat;
    }
    if (base.metalPart) {
      mat.color.setHex(tintHex(base.color, look.metal, RUST, look.rust));
      mat.roughness = Math.min(1, base.rough + look.rough);
      mat.metalness = base.metal * (1 - look.rust * 0.6);
      mat.emissive.setHex(look.glow);
      mat.emissiveIntensity = look.glowI;
      if (look.wet) mat.roughness = Math.max(0.12, mat.roughness - look.wet * 0.3); // GFX-48 wet metal shines
      if (look.snow) {
        mat.color.setHex(tintHex(mat.color.getHex(), [1, 1, 1], SNOW, look.snow * 0.55)); // GFX-51 snow on the buckles / rims
        mat.roughness = Math.max(mat.roughness, 0.6 * look.snow);
      }
      if (look.rime) {
        mat.color.setHex(tintHex(mat.color.getHex(), [1, 1, 1], RIME, look.rime * 0.8)); // GFX-53 hoar frost on cold metal
        mat.roughness = Math.max(mat.roughness, 0.45 + 0.45 * look.rime);
        mat.metalness *= 1 - 0.5 * look.rime;
      }
      if (look.work?.k) {
        // GFX-64: resin / stone dust / grass juice on the head: its colour, duller
        mat.color.setHex(tintHex(mat.color.getHex(), [1, 1, 1], look.work.color, look.work.k * 0.75));
        mat.roughness = Math.max(mat.roughness, 0.45 + 0.4 * look.work.k);
        mat.metalness *= 1 - 0.6 * look.work.k; // a film of dust / resin is not metal: its colour shows, the shine goes
      }
      if (firstMetal < 0) firstMetal = mat.color.getHex();
    } else {
      const faded = tintHex(base.color, [1, 1, 1], DUST, look.fade);
      const grimy = tintHex(faded, [1, 1, 1], 0x2a1c12, look.grime);
      // GFX-48: mud (wet brown, toward the hem) and soaked cloth / leather: darker and glossier
      const muddy = look.mud ? tintHex(grimy, [1, 1, 1], MUD, look.mud * 0.7) : grimy;
      const w = look.wet ?? 0;
      mat.color.setHex(w ? tintHex(muddy, [1 - w * 0.38, 1 - w * 0.36, 1 - w * 0.32], muddy, 0) : muddy);
      const rough = Math.min(1, base.rough + look.fade * 0.3);
      mat.roughness = w ? Math.max(0.3, rough - w * 0.4) : rough;
      // GFX-51: snow lying on it: toward matte cool white (snow does not shine like wet cloth)
      if (look.snow) {
        mat.color.setHex(tintHex(mat.color.getHex(), [1, 1, 1], SNOW, look.snow * 0.78));
        mat.roughness = Math.max(mat.roughness, 0.55 + 0.4 * look.snow);
      }
      if (look.work?.k) mat.color.setHex(tintHex(mat.color.getHex(), [1, 1, 1], look.work.color, look.work.k * 0.3)); // GFX-64: dirty hands on the handle
    }
  });
  return firstMetal;
}
