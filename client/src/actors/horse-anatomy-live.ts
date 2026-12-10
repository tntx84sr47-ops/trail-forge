/**
 * LEAD (owner 2026-12-10: "integrate everything ChatGPT made"): ChatGPT's anatomical horse (render/gfx/anatomy-binding
 * mountHorseAnatomy: lofted body+neck, head, four legs with fetlock and hoof, mane) replaces the sphere-and-capsule
 * primitives of the procedural horse (fauna.ts createHorseMesh) in the horse's own coat colours. The old primitives stay
 * attached but hidden (paintHorse and the tack art look them up by position); eyes, ears, nose, blaze, tail and tack are
 * kept. Rebuilt only when the coat changes. Horses with white socks keep the legacy legs (the sculpt has no sock marking).
 * Off with ?horseart=0.
 */
import type * as THREE from 'three';
import type { HorseState } from '@shared/types.ts';
import { mountHorseAnatomy, type HorseAnatomyAnchors } from '../render/gfx/anatomy-binding.ts';
import type { HorseAnatomyPalette } from '../render/gfx/horse-anatomy-model.ts';
import { horseIdentityFor } from '../render/world2/horse-coat.ts';
import { batchRig } from '../render/world2/rig-batch.ts';
import * as THREE_ from 'three';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
/** body, deep, mane per coat (same table as world2/horse-coat.ts COAT_RGB). */
const COAT: Record<string, [number, number, number]> = {
  bay: [0x8a5533, 0x6a3e24, 0x1a120c], chestnut: [0x9a5a2e, 0x7d4522, 0x7a3f1e], black: [0x231d19, 0x1a1512, 0x0e0b09],
  grey: [0xaaa79f, 0x8f8b84, 0xdcd8cf], dun: [0xb8996a, 0x9c7f55, 0x2a2016], palomino: [0xd2a75c, 0xbb8f4a, 0xefe3c2],
  roan: [0x8f7a72, 0x76625b, 0x2a1e18], piebald: [0xefeae0, 0x6a3e24, 0x1a120c],
};
const on = () => typeof location === 'undefined' || !/[?&]horseart=0/.test(location.search);
export const horseAnatomyStats = { mounted: 0, rebuilt: 0 };
if (typeof window !== 'undefined') (window as unknown as { __tfHorseAnatomy?: unknown }).__tfHorseAnatomy = horseAnatomyStats;

function palette(coat: string): HorseAnatomyPalette {
  const [c, d, m] = COAT[coat] ?? COAT.bay!;
  return { coat: hex(c), deep: hex(d), mane: hex(m), marking: 'none' };
}

/** Mount (or re-mount after a coat change) on one horse mesh; `coat` null = identity unknown (bay). */
export function mountOn(m: THREE.Group, coat: string | null = null, socks = false): void {
  if (!on()) return;
  const a = m.userData.anatomyAnchors as HorseAnatomyAnchors | undefined;
  if (!a) return;
  const key = socks ? 'off' : coat ?? 'bay';
  if (m.userData.anatomyKey === key) return;
  (m.userData.anatomyCleanup as (() => void) | undefined)?.();
  m.userData.anatomyCleanup = undefined;
  m.userData.anatomyKey = key;
  if (socks) return;
  m.userData.anatomyCleanup = mountHorseAnatomy(a, palette(key), 'near');
  // The sculpt's surface-map material cannot join the rig batch (2 draws per part with the shadow pass, ~16 per horse
  // on the phone bench): plain vertex-coloured material instead, then the horse is batched again (W10).
  const parents: THREE.Object3D[] = [a.body, a.head, ...a.legs.map((l) => l.pivot)];
  for (const par of parents) {
    for (const o of par.children) {
      const me = o as THREE.Mesh;
      if (!me.isMesh || me.name !== 'anatomy-art' || me.userData.plainMat) continue;
      const old = me.material as THREE.Material;
      me.material = new THREE_.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
      old.dispose();
      me.userData.plainMat = true;
      delete me.userData.noRigBatch;
    }
  }
  batchRig(m);
  horseAnatomyStats.mounted++;
  if (m.userData.rigBatch) horseAnatomyStats.rebuilt++;
}

/** After paintHorse, once per horse per frame (cheap: a key compare). */
export function syncHorseAnatomy(m: THREE.Group, h: HorseState): void {
  if (!on()) return;
  const id = horseIdentityFor(h);
  mountOn(m, id?.coat ?? null, id?.marking === 'socks');
}

export function disposeHorseAnatomy(m: THREE.Group): void {
  (m.userData.anatomyCleanup as (() => void) | undefined)?.();
  m.userData.anatomyCleanup = undefined;
}
