import * as THREE from 'three';
import type { NpcState } from '@shared/index.ts';
import { attachNpcCostume } from '../render/gfx/npc-profession-costume';
import type { NpcWardrobe } from '../render/gfx/npc-art-recipes';
import { npcHash } from './npc-style';

/** LEAD ART-INT-1 (owner 2026-12-09: "I do not see most of what ChatGPT made in the game"): the profession costume candidate
 *  (npc-profession-costume.ts: shawl / apron / vest / sash / collar / tunic) drawn on the live villagers. It is cosmetic base clothing only:
 *  one vertex-coloured mesh in the torso (merged into the villager's batch by mergeStatic/batchRig, so no extra draw call), no tools, no bags.
 *  Villagers that already wear their own apron or vest (mason, builder, guard) keep it and get no costume. Off with ?npccostume=0. */
export function npcCostumeOn(): boolean {
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('npccostume') !== '0';
}

/** e2e / bench read: how many villager costumes were made, by wardrobe. */
export const costumeStats: { made: number; by: Record<string, number> } = { made: 0, by: {} };
if (typeof window !== 'undefined') (window as unknown as { __tfNpcCostume?: unknown }).__tfNpcCostume = costumeStats;

const BY_JOB: Record<string, NpcWardrobe[]> = {
  lumberjack: ['woodcutter'], forager: ['herbalist'], hunter: ['woodcutter'], fisher: ['fisher'], farmer: ['farmer'],
  trader: ['merchant', 'market'],
};
const ELDERS: NpcWardrobe[] = ['lake_elder', 'wood_elder', 'horse_elder', 'mine_elder', 'coast_elder'];
/** Professions whose villager mesh already has its own chest garment (npc-look.ts gear block). */
const OWN_GARMENT = new Set(['mason', 'builder', 'guard']);

export function wardrobeFor(n: Pick<NpcState, 'profession' | 'role'>, h: number): NpcWardrobe | null {
  if (n.role === 'child' || n.profession === 'child') return 'child';
  if (n.role === 'elder' || n.profession === 'elder') return ELDERS[Math.floor(h * ELDERS.length) % ELDERS.length]!;
  if (OWN_GARMENT.has(n.profession)) return null;
  if (n.role === 'rancher') return 'horsekeeper';
  const l = BY_JOB[n.profession];
  return l ? l[Math.floor(h * l.length) % l.length]! : null;
}

/** The costume was drawn for the deeper hero chest (front surface z about +0.21, back about -0.15); the villager tunic is 0.74 as deep as it is wide
 *  (front +0.152, back -0.152 at the chest). Measured with three on every wardrobe: this map puts the front at +0.155 and the back at -0.17 (flush with the chest, a little proud at the back). */
const Z_SCALE = 0.807;
const Z_SHIFT = -0.0276;

/** The costume mesh for this villager in the torso frame (origin at the hip pivot, shoulders at y = 0.5), or null when off / none. */
export function villagerCostume(n: NpcState, key: string, look: { female: boolean }): THREE.Mesh | null {
  if (!npcCostumeOn()) return null;
  const style = wardrobeFor(n, npcHash(key, 8));
  if (!style) return null;
  // attachNpcCostume wants a root with a 'gear-vest' child whose parent is the torso: borrow a throwaway one.
  const tmp = new THREE.Group();
  const torso = new THREE.Group();
  const vest = new THREE.Group();
  vest.name = 'gear-vest';
  torso.add(vest);
  tmp.add(torso);
  const mesh = attachNpcCostume(tmp, style, look.female ? 0.86 : 1);
  if (!mesh) return null;
  mesh.removeFromParent();
  costumeStats.made++;
  costumeStats.by[style] = (costumeStats.by[style] ?? 0) + 1;
  mesh.scale.z = Z_SCALE;
  mesh.position.z = Z_SHIFT;
  return mesh;
}
