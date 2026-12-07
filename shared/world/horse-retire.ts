/**
 * WQ3 H6b — retirement (Family humane care). An old horse (senior) of yours can retire to the pasture beside the stable
 * it stands in: it leaves its stall (no fee from then on), grazes there and is looked after by the village for free —
 * water, hay, a brush, rest. A retired horse is never ridden, sold, bred, put to stud or led on a rope; it is never
 * harmed and never lost. You can visit it any time, and bring it home again at that stable. Numbers are proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import { DAY_SEC } from '../building.ts';
import { gameDay, horseAgeYears, horseIdentity, horseLife, horseStage } from './horse-life.ts';
import { stableAtGate, stableGate, stables, type StableRec } from './stables.ts';
import type { HeightContext } from '../terrain.ts';
import { waterAt } from './water.ts';

export const RETIRE = {
  /** The pasture centre: this far to the side of the stable. */
  sideM: 12,
  /** Retired horses graze within this radius of the pasture centre. */
  roamM: 5,
  /** Care refilled per day on the pasture (free). */
  carePerDay: 300,
  /** W5a: the paddock fence round the pasture centre (shared/world/pasture.ts). */
  fenceM: 6.5,
} as const;

export type HorseRetireCommand = { type: 'horseRetire'; horse: string; on: boolean };

export interface RetiredRec {
  /** The stable whose pasture it lives on. */
  stable: string;
  /** Game day it retired. */
  day: number;
}

/** Where the horse lives in retirement (undefined = not retired). */
export function retiredOf(state: GameState, horseId: string): RetiredRec | undefined {
  return state.horseLife?.retired?.[horseId];
}

/** Pasture spots to try, in order: right of the stable (the H6b spot), left, behind. */
function pastureSpots(s: StableRec): { x: number; z: number }[] {
  const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
  return [
    { x: s.x + f.z * RETIRE.sideM, z: s.z - f.x * RETIRE.sideM },
    { x: s.x - f.z * RETIRE.sideM, z: s.z + f.x * RETIRE.sideM },
    { x: s.x - f.x * RETIRE.sideM, z: s.z - f.z * RETIRE.sideM },
  ];
}

const spotCache = new WeakMap<object, Map<string, { x: number; z: number }>>();

/**
 * The pasture centre of a stable. W5a: with the terrain, the first spot (right, left, behind the stable) whose paddock
 * is clear of roads and water — the fewest wet or road points on its fence ring and centre (H6b used the right side
 * only, and in some v2 worlds that was the road). Pure and cached per terrain; without a terrain, the right side.
 */
export function pastureOf(s: StableRec, c?: HeightContext): { x: number; z: number } {
  const spots = pastureSpots(s);
  if (!c) return spots[0]!;
  let m = spotCache.get(c);
  if (!m) spotCache.set(c, (m = new Map()));
  const key = `${s.id}|${s.x}|${s.z}|${s.yaw}`;
  const hit = m.get(key);
  if (hit) return hit;
  const bad = (x: number, z: number) => waterAt(c, x, z, 1.3).kind !== 'dry' || (c.world2?.roadAt(x, z)?.w ?? 0) > 0.3;
  let best = spots[0]!;
  let bestN = Infinity;
  for (const p of spots) {
    let n = bad(p.x, p.z) ? 4 : 0;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      for (const r of [RETIRE.roamM, RETIRE.fenceM]) if (bad(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r)) n++;
    }
    if (n < bestN) {
      bestN = n;
      best = p;
    }
    if (n === 0) break;
  }
  m.set(key, best);
  return best;
}

/** Horses retired on the pasture of `s`. */
export function pastureHorses(state: GameState, s: StableRec): HorseState[] {
  const r = state.horseLife?.retired;
  if (!r) return [];
  return state.horses.filter((h) => r[h.id]?.stable === s.id);
}

/** Graze spot of the i-th retired horse (a fixed ring, a slow drift: no randomness). */
function grazeAt(s: StableRec, i: number, t: number, ctx?: HeightContext): { x: number; z: number; yaw: number } {
  const c = pastureOf(s, ctx);
  const a = i * 2.4 + t * 0.01;
  const r = RETIRE.roamM * (0.4 + 0.5 * ((i * 0.37) % 1));
  return { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r, yaw: a + Math.PI / 2 };
}

export function horseRetire(state: GameState, events: GameEvent[], cmd: HorseRetireCommand, ctx: HeightContext): boolean {
  const heightAt = ctx.heightAt;
  const h = state.horses.find((q) => q.id === cmd.horse);
  if (!h) return false;
  const id = horseIdentity(state, h);
  const p = state.player.position;
  const s = stableAtGate(state, p.x, p.z);
  if (id.owner !== state.activeId || !s) {
    events.push({ type: 'toast', key: 'toast.retire_stable' });
    return false;
  }
  const life = horseLife(state);
  if (cmd.on) {
    if (retiredOf(state, h.id)) return false;
    if (id.stable !== s.id) {
      events.push({ type: 'toast', key: 'toast.retire_stable' });
      return false;
    }
    if (horseStage(horseAgeYears(state, id)) !== 'senior') {
      events.push({ type: 'toast', key: 'toast.retire_young' });
      return false;
    }
    id.stable = null;
    (life.retired ??= {})[h.id] = { stable: s.id, day: Math.floor(gameDay(state)) };
    // it leaves every deal and rope
    if (life.market) life.market = life.market.filter((l) => l.horse !== h.id);
    if (life.studs) life.studs = life.studs.filter((q) => q.horse !== h.id);
    if (life.lead) for (const k in life.lead) life.lead[k] = life.lead[k]!.filter((x) => x !== h.id);
    h.follow = 'stay';
    const g = grazeAt(s, pastureHorses(state, s).length - 1, state.simTime, ctx);
    h.x = g.x;
    h.z = g.z;
    h.y = heightAt(g.x, g.z);
    events.push({ type: 'toast', key: 'toast.retire_on' });
    return true;
  }
  const r = retiredOf(state, h.id);
  if (!r || r.stable !== s.id) {
    events.push({ type: 'toast', key: 'toast.retire_stable' });
    return false;
  }
  delete life.retired![h.id];
  const g = stableGate(s);
  h.x = g.x;
  h.z = g.z;
  h.y = heightAt(g.x, g.z);
  h.follow = 'follow';
  events.push({ type: 'toast', key: 'toast.retire_off' });
  return true;
}

/** Per tick (host): retired horses graze on their pasture, are cared for, and are never ridden. */
export function tickHorseRetire(state: GameState, dt: number, events: GameEvent[], ctx: HeightContext): void {
  const heightAt = ctx.heightAt;
  const r = state.horseLife?.retired;
  if (!r) return;
  const k = dt / DAY_SEC;
  for (const s of stables(state)) {
    const list = pastureHorses(state, s);
    list.forEach((h, i) => {
      if (h.mounted) {
        h.mounted = false;
        state.player.mounted = false;
        events.push({ type: 'toast', key: 'toast.retire_noride' });
      }
      const id = horseIdentity(state, h);
      id.stable = null;
      h.follow = 'stay';
      const g = grazeAt(s, i, state.simTime, ctx);
      const d = Math.hypot(g.x - h.x, g.z - h.z);
      const step = d > 30 ? d : Math.min(d, 0.6 * dt); // an amble (whistled away: straight back)
      if (d > 0.01) {
        h.x += ((g.x - h.x) / d) * step;
        h.z += ((g.z - h.z) / d) * step;
        h.yaw = Math.atan2(g.x - h.x, g.z - h.z);
      }
      h.y = heightAt(h.x, h.z);
      const c = id.care, add = RETIRE.carePerDay * k;
      c.water = Math.min(100, c.water + add);
      c.groom = Math.min(100, c.groom + add);
      c.rest = Math.min(100, c.rest + add);
      const max = h.maxHunger ?? 100;
      h.hunger = Math.min(max, (h.hunger ?? max) + add);
    });
  }
}
