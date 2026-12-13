/** Distances and who-is-who for the realistic villagers. No three.js, so root tests can import it. */

export const NPC_NEAR_M = 12;
export const NPC_MID_M = 26;
export const NPC_CROWD_M = 42;
export const NPC_CROWD_MAX = 12;

export type NpcProfile = 'man' | 'woman' | 'elder' | 'child';

export function npcHumanOn(search = ''): boolean {
  return !/[?&]npchuman=0(?:&|$)/.test(search);
}

/** Flat colour, no blink maps. The body and the day still run. */
export function npcSurfaceOn(search = ''): boolean {
  return !/[?&]npcsurface=0(?:&|$)/.test(search);
}

export function npcProfile(n: { role?: string; profession?: string; gender?: string }): NpcProfile {
  if (n.role === 'child' || n.profession === 'child') return 'child';
  if (n.role === 'elder' || n.profession === 'elder') return 'elder';
  return n.gender === 'f' ? 'woman' : 'man';
}

/** Skin, hair and cloth tints. The scan stays shared; the colour is per person. */
export const SKIN_TONE: Record<NpcProfile, readonly string[]> = {
  // Near white, so the scan's own colour shows. The last of each row is a deeper tone.
  man: ['#fff1e4', '#f0d2b4', '#d7a07a', '#a86b45'],
  woman: ['#fff4ea', '#f6d7be', '#e0b090', '#b87a52'],
  elder: ['#f3e6d4', '#e2cbb0', '#c4a484'],
  child: ['#fff6ee', '#f8dcc4', '#e8b898'],
};
export const HAIR_TONE: Record<NpcProfile, readonly string[]> = {
  man: ['#1c120c', '#3a2416', '#6a3a1e'],
  woman: ['#2a160e', '#6a3a22', '#c4a060', '#1a1a1a'],
  elder: ['#c8c0b4', '#a8a098', '#e8e4dc'],
  child: ['#3a2418', '#c4a060', '#6a3a22'],
};
export const CLOTH_TONE = ['#6b3a22', '#2e4638', '#cbb892', '#3a4660', '#6a3030', '#8a7048', '#4a3a30', '#d8c8a4'];

export function toneIndex(id: string, n: number): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return n === 0 ? 0 : (h >>> 0) % n;
}
