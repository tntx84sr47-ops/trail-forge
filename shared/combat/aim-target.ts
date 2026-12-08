/**
 * LEAD P0-5 — the aim reticle reacts to every creature a shot can reach (owner playtest: "purple creatures: the reticle
 * never turns red"). The aim preview in create-game.ts only looked at `state.animals`; night mobs (the purple Murk kin),
 * Crew, nests' guards and bosses live in `state.combat` and were invisible to it.
 *
 * Pure (no side effects): the same reach as the real hits — hitMobAt (mobs.ts) and hitBossAt (bosses.ts) — so red means
 * "this dart / net / stone would land on it". Returns a reticle id (`mob:<uid>` / `boss:<uid>`) or null.
 */
import type { GameState } from '../types.ts';
import { BOSS_DEFS } from './bosses.ts';
import { gentle } from './rules.ts';

export function aimFoeAt(state: GameState, x: number, y: number, z: number, radius = 1.6): string | null {
  const c = state.combat;
  if (!c) return null;
  for (const m of c.mobs) {
    if (m.mode === 'dissolve' || m.mode === 'calmed') continue;
    if (Math.hypot(m.x - x, m.z - z) < radius && Math.abs(m.y + 0.6 - y) < 2.2) return `mob:${m.uid}`;
  }
  for (const b of c.bosses ?? []) {
    if (b.mode === 'calmed' || b.mode === 'defeated') continue;
    const h = BOSS_DEFS[b.id]?.height ?? 3;
    if (Math.hypot(b.x - x, b.z - z) < radius + h * 0.45 && Math.abs(b.y + h * 0.5 - y) < h * 0.7 + 1.2) return `boss:${b.uid}`;
  }
  return null;
}

/**
 * S-833d825 (P0, owner pick) — in Family / Classic the reticle over a creature that is already calming (its calm bar
 * started to go down, not yet calmed) turns a soft amber instead of red: "keep going, it is working", not "danger".
 * True only in a gentle world, for a `mob:` / `boss:` aim target with 0 < bar < barMax. Animals (capture) keep red.
 */
export function aimCalming(state: GameState, id: string | null | undefined = state.aimTargetId): boolean {
  if (!id || !gentle(state)) return false;
  const c = state.combat;
  if (!c) return false;
  const [kind, uid] = id.split(':');
  const t = kind === 'mob' ? c.mobs.find((m) => m.uid === uid) : kind === 'boss' ? (c.bosses ?? []).find((b) => b.uid === uid) : undefined;
  return !!t && t.bar > 0 && t.bar < t.barMax;
}
