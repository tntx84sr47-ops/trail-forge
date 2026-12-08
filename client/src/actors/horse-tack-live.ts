/**
 * LEAD — the seat for ChatGPT's horse tack art (client/src/render/gfx/horse-tack-art-binding.ts, HORSE-2 art) on the LIVE
 * procedural horse. Opt-in `?gfx=1` only (coord/OWNERSHIP.md: render/gfx stays opt-in until accepted): without the flag this
 * does nothing and the legacy tack looks exactly as before. With it, the actual worn gear of the horse (shared/horse-gear-play
 * `wornOf`, nothing inferred) is drawn by the art binding on the body / head / leg pivots of the rig, and the legacy
 * blanket / saddle / bags are hidden while the art is on.
 */
import type * as THREE from 'three';
import type { HorseState } from '@shared/types.ts';
import { wornOf } from '@shared/horse-gear-play.ts';
import { graphicsRequested } from '../render/gfx/model.ts';
import { HorseTackArtBinding } from '../render/gfx/horse-tack-art-binding.ts';

const BIND = new WeakMap<THREE.Group, HorseTackArtBinding>();
const ON = typeof location !== 'undefined' && graphicsRequested(location.search);
/** Test / QA readout (window.__tfTack) — only exists with ?gfx=1. */
const stats = { synced: 0, legacyHidden: 0, legacyTotal: 0, worn: 0 };
if (ON && typeof window !== 'undefined') (window as unknown as { __tfTack?: typeof stats }).__tfTack = stats;

/** Call once per horse per frame (after the coat is painted). `distance` = metres from the camera focus. */
export function syncHorseTackArt(m: THREE.Group, h: HorseState, distance: number): void {
  if (!ON) return;
  let b = BIND.get(m);
  if (!b) {
    const head = m.userData.motionHead as THREE.Object3D | undefined;
    const legs = m.userData.motionLegs as THREE.Object3D[] | undefined;
    const legacy = m.userData.legacyTack as THREE.Object3D[] | undefined;
    if (!head || !legs?.length) return;
    b = new HorseTackArtBinding(m, head, legs, (on) => {
      for (const o of legacy ?? []) o.visible = on;
    });
    BIND.set(m, b);
  }
  const worn = wornOf(h);
  b.sync({ worn, tamed: !!h.tamed, adult: !(h as { foal?: unknown }).foal, distance, pressure: 0, batterySaver: false, proceduralVisible: true });
  const legacy = (m.userData.legacyTack as THREE.Object3D[] | undefined) ?? [];
  stats.synced++;
  stats.worn = Object.keys(worn).length;
  stats.legacyTotal = legacy.length;
  stats.legacyHidden = legacy.filter((o) => !o.visible).length;
}
