import type { NpcState } from '@shared/index.ts';

/**
 * WORLD N1 — pure villager style rules (no three.js, safe for root tests): stable per-id variation and the work tool.
 */

/** Small stable hash of a string → [0, 1). */
export function npcHash(id: string, salt = 0): number {
  id = String(id ?? '');
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10007) / 10007;
}

export type NpcTool = 'axe' | 'pick' | 'hammer' | 'sickle' | 'rod' | 'staff' | 'knife' | null;
/** Which tool a villager carries in the right hand while working. */
export function npcTool(n: Pick<NpcState, 'profession' | 'role' | 'taskKind'>): NpcTool {
  if (n.taskKind === 'build') return 'hammer';
  if (n.taskKind === 'farm') return 'sickle';
  switch (n.profession) {
    case 'lumberjack':
      return 'axe';
    case 'mason':
      return 'pick';
    case 'builder':
      return 'hammer';
    case 'farmer':
    case 'forager':
      return 'sickle';
    case 'fisher':
      return 'rod';
    case 'guard':
      return 'staff';
    case 'hunter':
      return 'knife';
    case 'child':
      return null;
    default:
      return 'axe';
  }
}
