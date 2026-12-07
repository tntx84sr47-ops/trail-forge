/**
 * COMBAT RANGED-1 R3 — touch aim assist (docs/combat/RANGED-1.md §7). Shared and pure: the client asks it how to
 * scale the look and when to let a held Fire go; the server still decides every shot (fire command, ranged gate).
 * (a) friction: while a ranged tool is held, touch look moves ×0.6 when the camera ray passes within 2.5° of a
 *     valid target (an animal, an active mob or boss within 40 m). PC mouse: none (its look never goes through here).
 * (b) run-and-shoot: with Fire held and the dot on a target (state.aimTargetId), a tool without charge fires at its
 *     reload cadence, the sling lets go in its perfect window and the bow once steady.
 * No extra look smoothing: input/look-smooth.ts stays the only filter.
 */
import { RANGED_TOOLS, aimCamera } from '../aim.ts';
import type { GameState } from '../types.ts';
import { BOSS_DEFS } from './bosses.ts';
import { aimAssistFor } from './ballistics.ts';
import { isBow, steadiness, drawFrac } from './bow-draw.ts';
import { rangedGate, rangedHeld } from './ranged.ts';
import { SLING, inPerfect, masteryOf } from './sling-spin.ts';

/** Tools that aim with the centre dot. */
export const ASSIST_TOOLS: ReadonlySet<string> = new Set(['dart_rifle', 'net_gun', 'sling', 'bow', 'crossbow']);
/** Targets farther than this are ignored by friction (the dot reaches 35 m). */
export const ASSIST_RANGE = 40;

/** Smallest angle (rad) between the camera ray and a valid target within range; Infinity when there is none. */
export function targetAngle(state: GameState): number {
  const p = state.player;
  const tool = state.hotbar[state.hotbarIndex];
  // the blowpipe and the net use the shoulder camera all the time (aim.ts RANGED_TOOLS); sling / bow while aiming
  const cam = aimCamera({ yaw: p.yaw, pitch: p.pitch, x: p.position.x, y: p.position.y, z: p.position.z, crouching: p.crouching }, p.aiming || (!!tool && RANGED_TOOLS.has(tool)));
  let best = Infinity;
  const look = (x: number, y: number, z: number) => {
    const dx = x - cam.x;
    const dy = y - cam.y;
    const dz = z - cam.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 1 || d > ASSIST_RANGE) return;
    const c = (dx * cam.dir.x + dy * cam.dir.y + dz * cam.dir.z) / d;
    const a = Math.acos(Math.max(-1, Math.min(1, c)));
    if (a < best) best = a;
  };
  for (const a of state.animals) if (!a.dead) look(a.x, a.y + 0.6, a.z);
  for (const m of state.combat?.mobs ?? []) if (m.mode !== 'calmed' && m.mode !== 'dissolve') look(m.x, m.y + 0.6, m.z);
  for (const b of state.combat?.bosses ?? []) if (b.mode !== 'calmed' && b.mode !== 'defeated') look(b.x, b.y + (BOSS_DEFS[b.id]?.height ?? 3) * 0.5, b.z);
  return best;
}

/** (a) Look multiplier for touch input this frame: `slow` near a target with a ranged tool in hand, else 1. */
export function aimFriction(state: GameState, input: 'touch' | 'mouse' | 'gamepad' = 'touch'): number {
  const tool = state.hotbar[state.hotbarIndex];
  if (!tool || !ASSIST_TOOLS.has(tool) || state.panel) return 1;
  const a = aimAssistFor(input);
  if (!(a.cone > 0) || a.slow >= 1) return 1;
  return targetAngle(state) < a.cone ? a.slow : 1;
}

/** K2: the hero moves (the stick) faster than this (m/s): Fire held lets go and re-nocks by itself only then. */
export const MOVING_V = 0.2; // any deliberate walk: aiming caps it at ~2 m/s and the stick is quadratic (a light push ≈ 0.3 m/s)
/** K2: the dot must have sat on the target this long (s) before an auto release (K1: a quick bow at rank 5 let go first). */
export const SETTLE_S = 0.15;
/** K2: is the hero running / walking (stick), not standing? */
export const heroMoving = (state: GameState): boolean => Math.hypot(state.player.velocity?.x ?? 0, state.player.velocity?.z ?? 0) > MOVING_V;

/**
 * (b) Charge tools with Fire held: let go now? Sling: in a perfect window; bow: at full draw once steady. Needs the dot
 * on a target for `onFor` ≥ SETTLE_S seconds, and (K2, owner "run after the target and shoot") the hero moving:
 * standing still keeps the manual release (lift the finger).
 */
export function autoRelease(state: GameState, onFor = Infinity): boolean {
  if (!state.aimTargetId || !state.player.aiming) return false;
  if (onFor < SETTLE_S || !heroMoving(state)) return false;
  const tool = state.hotbar[state.hotbarIndex];
  const t = rangedHeld(state);
  if (t < 0) return false;
  if (tool === 'sling') return t >= SLING.perfectFrom && inPerfect(t, masteryOf(state, state.activeId, 'sling'));
  if (isBow(tool)) {
    const m = masteryOf(state, state.activeId, 'bow');
    return drawFrac(t, m) >= 1 && steadiness(t, m) <= 0.55;
  }
  return false;
}

/** (b) Tools without charge with Fire held: fire again now? (the dot on a target, the reload done) */
export function autoRefire(state: GameState): boolean {
  const tool = state.hotbar[state.hotbarIndex];
  if (tool !== 'dart_rifle' && tool !== 'net_gun') return false;
  if (!state.aimTargetId) return false;
  return rangedGate(state, tool).reload >= 1;
}

/** Charge tools with Fire still held after a release: start the next spin / draw once the reload is done (K2: while the hero moves). */
export function canRecharge(state: GameState): boolean {
  const tool = state.hotbar[state.hotbarIndex];
  return (tool === 'sling' || isBow(tool)) && !state.player.aiming && heroMoving(state) && rangedGate(state, tool).reload >= 1; // K2: only while moving
}
