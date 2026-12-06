/**
 * LEAD P0-4 — ranged use time (owner playtest: "ranged weapons have no use time"; `fire` had no cooldown).
 *
 * Per-weapon numbers live in data/ranged.json: draw (Aim held before Fire), reload (after a shot), projectile speed and
 * the per-hit calm/damage (the same values as bosses.ts HIT_AMOUNT, checked by a test). Rules, per player (room-safe):
 * - Fire during the reload is refused (no projectile, no wear) with a `ranged` fx so the HUD ring can show the wait;
 * - Fire before the draw is complete is refused the same way (a half-drawn sling throws nothing);
 * - a shot starts the reload. Clock: state.simTime (saved, deterministic).
 * create-game.ts calls these from the `aim` / `fire` cases (COMBAT hook lines).
 */
import rangedJson from '../../data/ranged.json';
import type { GameEvent, GameState } from '../types.ts';
import { ensureCombat } from './mobs.ts';

export interface RangedStats {
  draw: number;
  reload: number;
  speed: number;
  hit: number;
}

export const RANGED: Readonly<Record<string, RangedStats>> = rangedJson.weapons;

interface RangedClock {
  /** simTime when this player may shoot again. */
  ready: number;
  /** simTime the current Aim started (-1: not aiming). */
  aimAt: number;
}

const clocks = (state: GameState): Record<string, RangedClock> => {
  const c = ensureCombat(state) as ReturnType<typeof ensureCombat> & { ranged?: Record<string, RangedClock> };
  return (c.ranged ??= {});
};
const clockOf = (state: GameState, pid = state.activeId): RangedClock => (clocks(state)[pid] ??= { ready: 0, aimAt: -1 });
const now = (state: GameState) => state.simTime ?? 0;

/** Launch speed of a tool's projectile (m/s); 26 for unknown tools (the old default). */
export const rangedSpeed = (tool: string | null | undefined): number => (tool && RANGED[tool]?.speed) || 26;

/** Seconds the current Aim / spin / draw has been held (-1: not aiming). RANGED-1. */
export function rangedHeld(state: GameState, pid = state.activeId): number {
  const c = clockOf(state, pid);
  return c.aimAt < 0 ? -1 : now(state) - c.aimAt;
}

/** `aim` command: remember when the draw started. */
export function rangedAim(state: GameState, on: boolean): void {
  const c = clockOf(state);
  if (!on) c.aimAt = -1;
  else if (c.aimAt < 0) c.aimAt = now(state);
}

export interface RangedGate {
  /** 0..1 of the reload done (1 = ready). */
  reload: number;
  /** 0..1 of the draw done (1 = drawn, or the tool needs no draw). */
  draw: number;
}

/** For the HUD ring: how far the reload and the draw are for this player's tool. */
export function rangedGate(state: GameState, tool: string | null | undefined, pid = state.activeId): RangedGate {
  const s = tool ? RANGED[tool] : undefined;
  if (!s) return { reload: 1, draw: 1 };
  const c = clockOf(state, pid);
  const t = now(state);
  const reload = s.reload > 0 ? Math.max(0, Math.min(1, 1 - (c.ready - t) / s.reload)) : 1;
  const draw = s.draw > 0 ? (c.aimAt < 0 ? 0 : Math.max(0, Math.min(1, (t - c.aimAt) / s.draw))) : 1;
  return { reload, draw };
}

/** `fire` command, before anything is spent: false = refused (reloading or not drawn), with a `ranged` fx for the HUD. */
export function rangedCanFire(state: GameState, tool: string | null | undefined, events: GameEvent[]): boolean {
  const s = tool ? RANGED[tool] : undefined;
  if (!s) return true;
  const g = rangedGate(state, tool);
  if (g.reload >= 1 && g.draw >= 1) return true;
  const p = state.player.position;
  events.push({ type: 'fx', name: g.reload < 1 ? 'ranged:reload' : 'ranged:draw', x: p.x, y: p.y + 1, z: p.z });
  return false;
}

/** `fire` command, once the shot happened: the reload starts and the next shot needs a fresh draw. */
export function rangedShot(state: GameState, tool: string | null | undefined): void {
  const s = tool ? RANGED[tool] : undefined;
  if (!s) return;
  const c = clockOf(state);
  c.ready = now(state) + s.reload;
  c.aimAt = -1; // Fire ends the Aim (create-game clears `aiming`): the next shot is drawn again
}
