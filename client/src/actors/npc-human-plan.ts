/** Distances and who-is-who for the realistic villagers. No three.js, so root tests can import it. */

export const NPC_NEAR_M = 12;
export const NPC_MID_M = 26;
export const NPC_CROWD_M = 42;
export const NPC_CROWD_MAX = 12;

export type NpcProfile = 'man' | 'woman' | 'elder' | 'child';

export function npcHumanOn(search = ''): boolean {
  return !/[?&]npchuman=0(?:&|$)/.test(search);
}

export function npcProfile(n: { role?: string; profession?: string; gender?: string }): NpcProfile {
  if (n.role === 'child' || n.profession === 'child') return 'child';
  if (n.role === 'elder' || n.profession === 'elder') return 'elder';
  return n.gender === 'f' ? 'woman' : 'man';
}
