/**
 * WQ3 H1a — every horse looks like itself: coat colour, marking, height and build from its identity
 * (shared/world/horse-life.ts), painted onto the procedural horse of actors/fauna.ts. Wild horses carry no tack.
 *
 * The identity is read from the game state; when a client has not got it yet it is rolled from the same seed, so it
 * is the same horse either way. Repaints only when something it shows changes (cheap per frame).
 */
import * as THREE from 'three';
import type { GameState, HorseState } from '@shared/index.ts';
import { horseAgeYears, rollIdentity, type HorseCoat, type HorseIdentity } from '@shared/world/horse-life.ts';
import { batchRig } from './rig-batch';

/** body, deep body / lower legs, mane + tail. */
const COAT_RGB: Record<HorseCoat, [number, number, number]> = {
  bay: [0x8a5533, 0x6a3e24, 0x1a120c],
  chestnut: [0x9a5a2e, 0x7d4522, 0x7a3f1e],
  black: [0x231d19, 0x1a1512, 0x0e0b09],
  grey: [0xaaa79f, 0x8f8b84, 0xdcd8cf],
  dun: [0xb8996a, 0x9c7f55, 0x2a2016],
  palomino: [0xd2a75c, 0xbb8f4a, 0xefe3c2],
  roan: [0x8f7a72, 0x76625b, 0x2a1e18],
  piebald: [0xefeae0, 0x6a3e24, 0x1a120c],
};
const WHITE = 0xf3eee4;
const TACK = new Set([0x6b4228, 0x3d4a3a, 0x4a3020, 0x5a6a4a]);

let source: (() => Pick<GameState, 'seed' | 'horseLife' | 'simTime'>) | null = null;
/** What was painted last per horse (e2e reads it as window.__tfHorseCoat). */
export const horseCoatStats: { painted: number; shown: Record<string, string> } = { painted: 0, shown: {} };
if (typeof window !== 'undefined') (window as unknown as { __tfHorseCoat?: unknown }).__tfHorseCoat = horseCoatStats;
/** main.ts: where identities come from. */
export function setHorseCoatSource(fn: () => Pick<GameState, 'seed' | 'horseLife' | 'simTime'>): void {
  source = fn;
}

interface Parts {
  body: THREE.MeshStandardMaterial[];
  deep: THREE.MeshStandardMaterial[];
  mane: THREE.MeshStandardMaterial[];
  blaze: THREE.Mesh | null;
  cannons: THREE.Mesh[];
  tack: THREE.Object3D[];
  baseScale: number;
}

function parts(g: THREE.Group): Parts {
  const cached = g.userData.coatParts as Parts | undefined;
  if (cached) return cached;
  const p: Parts = { body: [], deep: [], mane: [], blaze: null, cannons: [], tack: [], baseScale: g.scale.x };
  const seen = new Set<THREE.Material>();
  // Nose and eyes share the mane material in the base mesh: give them their own so they stay dark on light manes.
  const head = g.userData.motionHead as THREE.Object3D | undefined;
  head?.children.forEach((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !Array.isArray(m.material) && (m.material as THREE.MeshStandardMaterial).color?.getHex() === 0x1a120c && m.geometry.type === 'SphereGeometry') {
      m.material = (m.material as THREE.Material).clone();
      (m.material as THREE.MeshStandardMaterial).color.setHex(0x14100c);
    }
  });
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const hex = mat.color?.getHex();
    if (TACK.has(hex)) p.tack.push(m);
    else if (hex === 0xf5efe6) p.blaze = m;
    if (seen.has(mat)) return;
    seen.add(mat);
    if (hex === 0x8a5533) p.body.push(mat);
    else if (hex === 0x6a3e24) p.deep.push(mat);
    else if (hex === 0x1a120c) p.mane.push(mat);
  });
  for (const leg of (g.userData.motionLegs ?? []) as THREE.Object3D[]) {
    const c = leg?.children[2] as THREE.Mesh | undefined;
    if (c?.isMesh) p.cannons.push(c);
  }
  g.userData.coatParts = p;
  return p;
}

/** ==== LEAD ==== the weather of the shown world (horse-anatomy-live: wet coat in rain). */
export function horseWeatherNow(): string {
  return (source?.() as { weather?: string } | undefined)?.weather ?? 'clear';
}

export function horseIdentityFor(h: HorseState): HorseIdentity | null {
  const st = source?.();
  if (!st) return null;
  return st.horseLife?.ids[h.id] ?? rollIdentity(st.seed, h.id);
}

/** Paint one horse mesh (no-op when nothing shown has changed). */
export function paintHorse(g: THREE.Group, h: HorseState): void {
  const id = horseIdentityFor(h);
  if (!id) return;
  // H3: foals are small and grow up over their first years (full size at 3)
  const st = source?.();
  const years = st ? horseAgeYears(st, id) : 5;
  const grow = Math.min(1, 0.55 + 0.15 * years);
  const key = `${id.coat}|${id.marking}|${id.height}|${id.build}|${h.tamed ? 1 : 0}|${grow}`;
  if (g.userData.coatKey === key) return;
  g.userData.coatKey = key;
  horseCoatStats.painted++;
  horseCoatStats.shown[h.id] = key;
  const p = parts(g);
  const [body, deep, mane] = COAT_RGB[id.coat];
  for (const m of p.body) m.color.setHex(body);
  for (const m of p.deep) m.color.setHex(deep);
  for (const m of p.mane) m.color.setHex(mane);
  if (p.blaze) {
    p.blaze.visible = id.marking === 'blaze' || id.marking === 'star';
    p.blaze.scale.set(id.marking === 'star' ? 0.3 : 1, 1, 1);
  }
  for (const c of p.cannons) {
    const sock = id.marking === 'socks';
    if (sock && !(c.userData.sockMat instanceof THREE.Material)) {
      c.userData.baseMat = c.material;
      c.userData.sockMat = new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.85, metalness: 0.05 });
    }
    c.material = (sock ? c.userData.sockMat : (c.userData.baseMat ?? c.material)) as THREE.Material;
  }
  for (const t of p.tack) t.visible = !!h.tamed && grow >= 1;
  const s = p.baseScale * (id.height / 1.55) * grow;
  g.scale.set(s, s, s * (0.92 + id.build * 0.16));
  batchRig(g); // W10: ~36 part meshes → 2 skinned draw calls; coat repaints and tack/blaze toggles still show
}

/**
 * How many horses fauna.ts draws: the 2 nearest as before, but up to 5 when you stand at a stable (within 24 m of
 * its centre), so a stable with three or four horses and a foal does not look half empty.
 */
export function horseDrawCap(x: number, z: number): number {
  const st = source?.();
  return st?.horseLife?.stables?.some((s) => Math.hypot(s.x - x, s.z - z) < 24) ? 5 : 2;
}
