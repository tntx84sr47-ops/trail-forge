/**
 * GFX-16 (ITEMS/GFX): applies gear-wear-model.ts to the worn gear groups (`gear:<id>`, made by gear-meshes.ts attach)
 * on one or more rigs — the hero and the companions who wear the same wardrobe (main.ts G179). Uses the GFX-15
 * per-mesh material copy + re-tint (held-look.ts applyCondition). A rebuilt gear group (new id or grade) is a new
 * object, so it is tinted afresh. 0 extra draws. Off with ?gearwear=0. QA readout: window.__tfGearWear.
 */
import type * as THREE from 'three';
import type { GameState } from '@shared/types.ts';
import { applyCondition } from './held-look.ts';
import { gearConditions, gearKey, gearLook } from './gear-wear-model.ts';

export function gearWearOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('gearwear') !== '0';
}

export class GearWear {
  private on = gearWearOn();
  /** e2e: per slot, the last key applied on the first rig and its first metal colour (−1 = no metal part). */
  readonly applied: Record<string, { key: string; metal: number; found: number; color: number }> = {};

  constructor() {
    if (this.on) (globalThis as { __tfGearWear?: GearWear }).__tfGearWear = this;
  }

  private sig = '';
  private tick = 0;

  /**
   * Once a frame. Walks the rigs only when the worn ids / wear bands change, or every 30th call (a gear group rebuilt by
   * a grade change is re-tinted within half a second), one walk per rig.
   */
  update(roots: ReadonlyArray<THREE.Object3D | undefined>, state: GameState): void {
    if (!this.on) return;
    const conds = gearConditions(state);
    const keys = new Map(conds.map((c) => [`gear:${c.id}`, { ...c, key: gearKey(c.id, c.cond) }]));
    const sig = [...keys.values()].map((c) => c.key).join(',');
    if (sig === this.sig && ++this.tick % 30 !== 0) return;
    this.sig = sig;
    const seen: Record<string, { key: string; metal: number; found: number; color: number }> = {};
    for (const root of roots) {
      if (!root) continue;
      root.traverse((o) => {
        const c = keys.get(o.name);
        if (!c) return;
        const prev = this.applied[c.slot]?.key === c.key ? this.applied[c.slot] : undefined;
        const rec = (seen[c.slot] ??= { key: c.key, metal: prev?.metal ?? -1, found: 0, color: prev?.color ?? -1 });
        rec.found++;
        if (o.userData.gearWearKey === c.key) return;
        o.userData.gearWearKey = c.key;
        const m = applyCondition(o, gearLook(c.cond));
        if (m >= 0) rec.metal = m;
        // first mesh colour after the tint (e2e: cloth-only gear has no metal part)
        let first: THREE.Mesh | undefined;
        o.traverse((q) => { if (!first && (q as THREE.Mesh).isMesh) first = q as THREE.Mesh; });
        const fm = first?.material as THREE.MeshStandardMaterial | undefined;
        if (fm?.color) rec.color = fm.color.getHex();
      });
    }
    for (const k of Object.keys(this.applied)) delete this.applied[k];
    Object.assign(this.applied, seen);
  }
}
