/**
 * GFX-23 (ITEMS/GFX): the kit on the body. The tools on your hotbar that are not in your hand are carried, not
 * vanished: a short tool (axe, hammer, sickle, sling) hangs at the right hip, a long one (pick, bow, crossbow) is slung
 * across the back, a lasso is coiled at the left hip. Pure model, without three: which hotbar tools are stowed where,
 * at most one per place, never the one in the hand; the same rule for the local hero and for every remote member.
 */
import { memberTool, type MemberView } from '../net/remote-held-model.ts';

export type StowPlace = 'hip' | 'back' | 'coil';
export type Stowed = { place: StowPlace; tool: string };

/** Where each carryable tool rides when not in the hand; unlisted tools (rifles, net guns) are not drawn on the body. */
export const STOW_PLACE: Readonly<Record<string, StowPlace>> = {
  axe: 'hip',
  hammer: 'hip',
  sickle: 'hip',
  sling: 'hip',
  pick: 'back',
  bow: 'back',
  crossbow: 'back',
  lasso: 'coil',
};

/** Order of preference when two tools want the same place: the hotbar order (slot 1 first). */
export function stowedKit(m: MemberView | null, sleeping = false): Stowed[] {
  if (!m || !Array.isArray(m.hotbar)) return [];
  const held = memberTool(m, sleeping);
  const used = new Set<StowPlace>();
  const out: Stowed[] = [];
  const seen = new Set<string>();
  for (const t of m.hotbar as (string | null | undefined)[]) {
    if (!t || t === held || seen.has(t)) continue;
    seen.add(t);
    const place = STOW_PLACE[t];
    if (!place || used.has(place)) continue;
    used.add(place);
    out.push({ place, tool: t });
  }
  return out;
}

/** Changes when what is carried changes (re-mesh only then). */
export function stowKey(kit: readonly Stowed[], conds: readonly (string | number)[] = []): string {
  return kit.map((s, i) => `${s.place}:${s.tool}:${conds[i] ?? ''}`).join('|');
}
