/**
 * WQ3 H5a — leading a string of horses on a rope. A member ties up to LEAD.max of their own tamed horses (a foal too) to a
 * rope and they walk in a line behind them, on foot or riding another horse: the first one behind the hero, each next
 * one behind the one before, LEAD.gapM apart, fast enough to keep up with a gallop. This is how horses move between
 * stables (take them out at one village, lead them to another, lead them in one by one). Tying a stabled horse takes it
 * out of its stall for free; an untied horse waits where it is. Only your own horses; a horse that is sold, ridden, put in a stable or left far behind (a
 * jump, a teleport) leaves the rope by itself. Per member: each member's string follows that member. Numbers are
 * balancing proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import { horseIdentity, horseLife } from './horse-life.ts';

export const LEAD = {
  /** At most this many horses on one rope. */
  max: 3,
  /** Tie a horse standing this close to you. */
  reachM: 6,
  /** Space between the hero and the first horse, and between horses. */
  gapM: 3.2,
  /** Top speed of a led horse (m/s), above a gallop, so the string keeps up. */
  speed: 16,
  /** A horse this far from the one it follows has slipped the rope (teleport, jump): it is let go. */
  breakM: 40,
} as const;

export type HorseLeadCommand = { type: 'horseLead'; horse?: string; on: boolean };

/** The horses on `pid`'s rope, in order (first = right behind the member). */
export function leadOf(state: GameState, pid: string = state.activeId): string[] {
  return state.horseLife?.lead?.[pid] ?? [];
}

/** Which member leads this horse (undefined = nobody). */
export function leaderOf(state: GameState, horseId: string): string | undefined {
  const l = state.horseLife?.lead;
  if (!l) return undefined;
  for (const pid in l) if (l[pid]!.includes(horseId)) return pid;
  return undefined;
}

/** Your nearest own horse within reach that could be tied now (null = none). */
export function leadPick(state: GameState): HorseState | null {
  const p = state.player.position;
  const me = state.activeId;
  let best: HorseState | null = null;
  let bd: number = LEAD.reachM;
  for (const h of state.horses) {
    if (!canTie(state, h, me)) continue;
    const d = Math.hypot(h.x - p.x, h.z - p.z);
    if (d <= bd) {
      bd = d;
      best = h;
    }
  }
  return best;
}

function canTie(state: GameState, h: HorseState, me: string): boolean {
  if (!h.tamed || h.mounted || horseIdentity(state, h).owner !== me || state.horseLife?.retired?.[h.id] || state.horseLife?.hitched?.[h.id]) return false; // H6b: not a retired horse; H7: untie it first
  if (state.player.mounted && state.horses.find((q) => q.mounted)?.id === h.id) return false;
  return !leaderOf(state, h.id);
}

function letGo(h: HorseState | undefined): void {
  if (h) h.follow = 'stay'; // untied horses wait where they are (the whistle still calls one)
}

/** Tie (`on`) the given or nearest own horse, or untie it (`on: false`; no horse = the whole rope). */
export function horseLead(state: GameState, events: GameEvent[], cmd: HorseLeadCommand): boolean {
  const me = state.activeId;
  const life = horseLife(state);
  const rope = (life.lead ??= {})[me] ?? [];
  if (!cmd.on) {
    const out = cmd.horse === undefined ? rope : rope.filter((id) => id === cmd.horse);
    if (!out.length) return false;
    for (const id of out) letGo(state.horses.find((h) => h.id === id));
    const rest = rope.filter((id) => !out.includes(id));
    if (rest.length) life.lead[me] = rest;
    else delete life.lead[me];
    events.push({ type: 'toast', key: 'toast.horse_lead_off' });
    return true;
  }
  if (rope.length >= LEAD.max) {
    events.push({ type: 'toast', key: 'toast.horse_lead_full', args: { n: LEAD.max } });
    return false;
  }
  const p = state.player.position;
  const h = cmd.horse === undefined ? leadPick(state) : state.horses.find((q) => q.id === cmd.horse) ?? null;
  if (!h || !canTie(state, h, me) || Math.hypot(h.x - p.x, h.z - p.z) > LEAD.reachM) {
    events.push({ type: 'toast', key: 'toast.horse_lead_none' });
    return false;
  }
  const id = horseIdentity(state, h);
  id.stable = null; // out of the stall, no fee
  h.summoned = true;
  h.follow = 'stay';
  life.lead[me] = [...rope, h.id];
  events.push({ type: 'toast', key: 'toast.horse_lead_on', args: { n: rope.length + 1 } });
  return true;
}

/** Per member tick: the active member's string walks behind them. */
export function tickHorseLead(state: GameState, dt: number, events: GameEvent[], heightAt: (x: number, z: number) => number): void {
  const life = state.horseLife;
  const me = state.activeId;
  const rope = life?.lead?.[me];
  if (!rope?.length) return;
  const ids = life!.ids;
  const p = state.player.position;
  let px = p.x;
  let pz = p.z;
  const keep: string[] = [];
  for (const hid of rope) {
    const h = state.horses.find((q) => q.id === hid);
    const id = ids[hid];
    if (!h || !id || id.owner !== me || h.mounted || id.stable) {
      letGo(h);
      continue;
    }
    const dx = px - h.x;
    const dz = pz - h.z;
    const d = Math.hypot(dx, dz);
    if (d > LEAD.breakM) {
      letGo(h);
      events.push({ type: 'toast', key: 'toast.horse_lead_slip' });
      continue;
    }
    if (d > LEAD.gapM) {
      const step = Math.min(LEAD.speed * dt, d - LEAD.gapM);
      h.x += (dx / d) * step;
      h.z += (dz / d) * step;
      h.y = heightAt(h.x, h.z);
      h.yaw = Math.atan2(dx, dz);
    }
    h.follow = 'stay';
    keep.push(hid);
    px = h.x;
    pz = h.z;
  }
  if (keep.length) life!.lead![me] = keep;
  else delete life!.lead![me];
}
