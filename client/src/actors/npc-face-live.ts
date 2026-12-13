import * as THREE from 'three';
import type { NpcState } from '@shared/index.ts';
import { FACE_ART, npcFaceArt, type FaceArt } from '../render/gfx/npc-face-art';
import { npcHash } from './npc-style';

/** LEAD (owner 2026-12-09: "I do not see most of what ChatGPT made in the game"): the NPC face art candidate (npc-face-art.ts, only in ?npclab=1 until now)
 *  drawn on the live villagers. The villager rig, poser, joints and npcLife stay as they are: only the head parts (neck, head, eyes, brows, nose, mouth, ears,
 *  hair, beard) are swapped for ONE art mesh (vertex colours, batchable by W10), so draw calls go DOWN. The face takes the villager's own skin and hair
 *  colour so head and hands match. Off with ?npcfaces=0. */
export function npcFacesOn(): boolean {
  return typeof location === 'undefined' || new URLSearchParams(location.search).get('npcfaces') !== '0';
}

const BY_JOB: Record<string, string[]> = {
  lumberjack: ['resident_lumberjack'], mason: ['resident_miner'], forager: ['resident_herbalist'], hunter: ['resident_horsekeeper'],
  fisher: ['resident_fisher'], farmer: ['resident_farmer'], porter: ['resident_sailor'], builder: ['resident_smith'],
  trader: ['resident_trader', 'resident_marketman'], guard: ['resident_miner', 'resident_sailor'],
};
const ELDERS_F = ['elder_lakeside', 'elder_meadow', 'elder_coast'];
const ELDERS_M = ['elder_forest', 'elder_ridge'];
const POOL_M = ['resident_farmer', 'resident_lumberjack', 'resident_miner', 'resident_smith', 'resident_sailor', 'resident_trader', 'resident_marketman', 'resident_fisher', 'resident_horsekeeper'];
const POOL_F = ['resident_herbalist', 'resident_farmer', 'resident_trader', 'resident_sailor', 'resident_marketman'];

export function faceIdFor(n: Pick<NpcState, 'profession' | 'role' | 'gender'>, h: number): string {
  const female = n.gender === 'f';
  if (n.role === 'child' || n.profession === 'child') return female ? 'resident_child_girl' : 'resident_child_boy';
  if (n.role === 'elder' || n.profession === 'elder') { const l = female ? ELDERS_F : ELDERS_M; return l[Math.floor(h * l.length) % l.length]!; }
  // Same job, different skull: past the job face, pick from the gender pool so a village is not one face.
  if (h > 0.42) {
    const pool = female ? POOL_F : POOL_M;
    return pool[Math.floor(h * pool.length) % pool.length]!;
  }
  const l = BY_JOB[n.profession] ?? ['resident_farmer'];
  return l[Math.floor(h * l.length) % l.length]!;
}

/** The art head for this villager, chin at local y = 0 (place at the chin height of the rig), or null when the art is off / unknown. */
export function villagerFaceArt(n: NpcState, key: string, look: { skin: string; hair: string; cloth: string; female: boolean; child: boolean; elder: boolean; detail?: 'near' | 'far' }): THREE.Mesh | null {
  if (!npcFacesOn()) return null;
  const base = FACE_ART.find((f) => f.id === faceIdFor(n, npcHash(key, 5)));
  if (!base) return null;
  const f: FaceArt = { ...base, skin: look.skin, hair: look.hair, cloth: look.cloth };
  if (look.female) { f.beard = 'none'; if (f.style === 'short' || f.style === 'buzz' || f.style === 'bald') f.style = npcHash(key, 6) < 0.5 ? 'bun' : 'long'; }
  else if (f.style === 'long' || f.style === 'bun') f.style = 'short';
  if (look.elder && !look.female && npcHash(key, 7) < 0.5 && f.beard === 'none') f.beard = 'short';
  const mesh = npcFaceArt(f, look.detail === 'far' ? 'far' : 'near') as THREE.Mesh;
  // a NAMED part is skipped by mergeStatic, which would otherwise re-colour it flat (a face merged with a hat lost its vertex colours); batchRig keeps vertex colours
  mesh.name = 'npc-face-art';
  return mesh;
}
