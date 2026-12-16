/**
 * GFX-24 (ITEMS/GFX): a quiver that shows your arrows. With a bow (or, where it is offered, a crossbow) on the hotbar,
 * a quiver hangs at the back-left side and the fletchings you see in it follow what you carry: none when you are out,
 * a few for a handful, a full quiver from about 40. Pure model, without three: what the quiver holds, how many shafts
 * to show for a count, and a fixed layout of the shafts in the quiver mouth. The counts are COMBAT's own (arrowsOf /
 * boltsOf / offeredHere), read-only, so the quiver and the hotbar badge (quiver-badge.ts) always agree.
 */
import type { GameState } from '@shared/types.ts';
import { arrowItem, arrowsOf } from '@shared/combat/bow-draw.ts';
import { boltsOf, offeredHere } from '@shared/combat/crossbow.ts';

export type QuiverKind = 'arrows' | 'bolts';
export type Quiver = { kind: QuiverKind; item: string; count: number; free: boolean; shown: number };

/** Shafts shown when ammo is free (Family): a modest, full-looking quiver. */
export const FREE_SHOWN = 6;
export const MAX_SHOWN = 10;

/** Shafts to show for a count: 0 → 0, 1 → 1, 5 → 4, 10 → 6, 20 → 8, 40+ → 10. */
export function shownFor(count: number): number {
  if (!(count > 0)) return 0;
  if (count === Infinity) return FREE_SHOWN;
  return Math.max(1, Math.min(MAX_SHOWN, Math.round(2.4 * Math.log2(1 + count / 2.5))));
}

/** A member's fields over the shared state (mode, world), for COMBAT's counters. */
function asMember(state: GameState, inventory: GameState['inventory']): GameState {
  return Object.create(state, { inventory: { value: inventory } }) as GameState;
}

/** The quiver a member carries, or null (no bow / crossbow on the hotbar; a crossbow not offered here). */
export function quiverOf(state: GameState, m: Pick<GameState, 'hotbar' | 'inventory'> | null): Quiver | null {
  if (!m || !Array.isArray(m.hotbar)) return null;
  const view = asMember(state, m.inventory ?? []);
  if (m.hotbar.includes('bow')) {
    const n = arrowsOf(view);
    return { kind: 'arrows', item: arrowItem(view), count: n, free: n === Infinity, shown: shownFor(n) };
  }
  if (m.hotbar.includes('crossbow') && offeredHere(view, 'crossbow')) {
    const n = boltsOf(view);
    return { kind: 'bolts', item: 'crossbow_bolt', count: n, free: n === Infinity, shown: shownFor(n) };
  }
  return null;
}

/** Fletching colour per ammo: blunt (Family / Classic) pale, broadhead red-brown, bolts dark. */
export function fletchColor(item: string): number {
  if (item === 'blunt_arrow') return 0xe8e0c8;
  if (item === 'crossbow_bolt') return 0x5c5a55;
  return 0xa8442c;
}

export type Shaft = { x: number; z: number; h: number; ry: number };
/** Quiver mouth radius (m, quiver-local) and the layout of up to MAX_SHOWN shafts in it: a ring of 7 and 3 inside. */
export const MOUTH_R = 0.042;
export function shaftLayout(n: number): Shaft[] {
  const out: Shaft[] = [];
  for (let i = 0; i < Math.min(n, MAX_SHOWN); i++) {
    const ring = i < 7;
    const a = ring ? (i / 7) * Math.PI * 2 + 0.3 : ((i - 7) / 3) * Math.PI * 2 + 1.1;
    const r = ring ? MOUTH_R * 0.68 : MOUTH_R * 0.25;
    out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, h: 0.1 + ((i * 37) % 5) * 0.012, ry: a });
  }
  return out;
}

export function quiverKey(q: Quiver | null): string {
  return q ? `${q.kind}:${q.item}:${q.shown}` : '';
}
