/**
 * WQ3 H1b — village stables: register an owned horse, it is looked after while it stands there.
 *
 * Two stables (the first two villages of STABLE.prefer that exist: Meadow, the horse village, then Ridge). Each is a
 * fenced paddock with a lean-to, a trough and a hay rack, placed once on a flat, dry spot just outside the village's
 * building ring (village findSite never builds that far out) and saved, so the village growing never moves it.
 *
 * At the gate, 'action' puts your horse in (a stall, if one is free, for a small fee paid to the village), or takes it
 * out again. While stabled a horse stays in its stall and its water, grooming and rest come back; its food (the
 * existing `HorseState.hunger`) comes back while the village has food, one unit per horse per game day from the
 * village stock. No food in the village: the horse just stays hungry (Family: never harmed, never lost).
 * Only the owner can stable or take out a horse. Whistling a stabled horse out (summon) simply ends its stay.
 * Numbers are balancing proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import type { VillageState } from '../villages/types.ts';
import { DAY_SEC } from '../building.ts';
import { horseIdentity, horseLife, STABLE_CAP_DEFAULT, type StableRec } from './horse-life.ts';

export type { StableRec };

export const STABLE = {
  prefer: ['meadow', 'ridge', 'lakeside', 'forest', 'florida-coast'],
  count: 2,
  cap: { meadow: 4 } as Record<string, number>,
  capDefault: STABLE_CAP_DEFAULT,
  /** Paddock size, metres (width along the lean-to, depth to the gate). */
  w: 9,
  d: 6.5,
  /** Reach of 'action' around the gate. */
  useR: 4.5,
  /** Own horse must be this close to the player to be led in. */
  leadR: 14,
  /** Coins to the village for a stay (hay and a stablehand). */
  fee: 5,
  foodPerDay: 1,
  /** Care points regained per game day while stabled (0..100 scale; hunger in its own 0..max). */
  refillPerDay: { water: 400, groom: 220, rest: 160, hunger: 300 },
  /** A stabled horse found farther than this from its stall was whistled out: its stay ends. */
  leftR: 14,
} as const;

/** The stables block of the horse-life state. */
export function stables(state: GameState): StableRec[] {
  return (horseLife(state).stables ??= []);
}

const fwd = (yaw: number) => ({ x: Math.sin(yaw), z: Math.cos(yaw) });

/** Gate point: just outside the open side. */
export function stableGate(s: StableRec): { x: number; z: number } {
  const f = fwd(s.yaw);
  return { x: s.x + f.x * (STABLE.d / 2 + 1.2), z: s.z + f.z * (STABLE.d / 2 + 1.2) };
}

/** Stall `i` (horses stand side by side under the lean-to, heads to the back wall). */
export function stallPos(s: StableRec, i: number): { x: number; z: number; yaw: number } {
  const f = fwd(s.yaw);
  const r = { x: f.z, z: -f.x }; // right of the gate direction
  const across = (i - (s.cap - 1) / 2) * (STABLE.w / Math.max(1, s.cap));
  const back = -STABLE.d / 2 + 1.7;
  return { x: s.x + r.x * across + f.x * back, z: s.z + r.z * across + f.z * back, yaw: s.yaw + Math.PI };
}

interface SiteEnv {
  heightAt: (x: number, z: number) => number;
  waterLevel: number;
}

/** A flat, dry spot just outside the village's building ring, the gate facing the village. (M1b: also used by the Golden Scene.) */
export function stableSite(v: VillageState, env: SiteEnv): { x: number; z: number; yaw: number } | null {
  const rIn = 5 + Math.max(6, v.radius * 0.55) + STABLE.d + 3;
  let best: { x: number; z: number; yaw: number; score: number } | null = null;
  for (let ring = 0; ring < 3; ring++) {
    for (let k = 0; k < 24; k++) {
      const ang = (k / 24) * Math.PI * 2 + ring * 0.13;
      const r = rIn + ring * 5;
      const x = v.center.x + Math.cos(ang) * r;
      const z = v.center.z + Math.sin(ang) * r;
      let lo = Infinity, hi = -Infinity;
      for (const [dx, dz] of [[0, 0], [5, 0], [-5, 0], [0, 4], [0, -4], [4, 4], [-4, -4], [4, -4], [-4, 4]] as const) {
        const y = env.heightAt(x + dx, z + dz);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      if (lo < env.waterLevel + 0.6) continue; // dry feet
      if (v.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < STABLE.w / 2 + 5)) continue;
      const score = hi - lo + r * 0.01;
      if (!best || score < best.score) best = { x, z, yaw: Math.atan2(v.center.x - x, v.center.z - z), score };
    }
    if (best && best.score < 1.2) break;
  }
  return best ? { x: best.x, z: best.z, yaw: best.yaw } : null;
}

/** Place the stables once (when the villages exist). Later calls do nothing. */
export function ensureStables(state: GameState, env: SiteEnv): StableRec[] {
  const list = stables(state);
  if (list.length >= STABLE.count || !state.villages?.length) return list;
  for (const vid of STABLE.prefer) {
    if (list.length >= STABLE.count) break;
    if (list.some((s) => s.villageId === vid)) continue;
    const v = state.villages.find((q) => q.id === vid);
    if (!v) continue;
    const site = stableSite(v, env);
    if (!site) continue;
    list.push({ id: `stable:${vid}`, villageId: vid, ...site, cap: STABLE.cap[vid] ?? STABLE_CAP_DEFAULT, owed: 0 });
  }
  return list;
}

/** The stable whose gate the player stands at, if any. */
export function stableAtGate(state: GameState, x: number, z: number): StableRec | null {
  let best: StableRec | null = null;
  let bd: number = STABLE.useR;
  for (const s of stables(state)) {
    const g = stableGate(s);
    const d = Math.min(Math.hypot(g.x - x, g.z - z), Math.hypot(s.x - x, s.z - z) - 1);
    if (d <= bd) {
      bd = d;
      best = s;
    }
  }
  return best;
}

/** Horses in a stable, in stall order (stall = index). */
export function stabledHorses(state: GameState, s: StableRec): HorseState[] {
  const ids = horseLife(state).ids;
  return state.horses.filter((h) => ids[h.id]?.stable === s.id);
}

function toStall(state: GameState, s: StableRec, h: HorseState, heightAt: SiteEnv['heightAt']): void {
  const i = Math.max(0, stabledHorses(state, s).indexOf(h));
  const p = stallPos(s, i);
  h.x = p.x;
  h.z = p.z;
  h.y = heightAt(p.x, p.z);
  h.yaw = p.yaw;
}

/** Your own horse near you that could be led into a stable (nearest first), or null. */
export function leadCandidate(state: GameState, _s: StableRec, horseId?: string): HorseState | null {
  const p = state.player.position;
  const me = state.activeId;
  const ids = horseLife(state).ids;
  return (
    state.horses
      .filter((h) => (horseId === undefined || h.id === horseId) && h.tamed && horseIdentity(state, h).owner === me && !ids[h.id]!.stable && h.summoned !== false && !state.horseLife?.retired?.[h.id])
      .map((h) => ({ h, d: Math.hypot(h.x - p.x, h.z - p.z) }))
      .filter((x) => x.d <= STABLE.leadR)
      .sort((a, b) => a.d - b.d)[0]?.h ?? null
  );
}

/** Why `h` cannot go into `s` right now (null = it can). */
export function stableInBlock(state: GameState, s: StableRec, h: HorseState): 'dismount' | 'full' | 'fee' | null {
  if (state.player.mounted || h.mounted) return 'dismount';
  if (stabledHorses(state, s).length >= s.cap) return 'full';
  if ((state.coins ?? 0) < STABLE.fee) return 'fee';
  return null;
}

function stableIn(state: GameState, events: GameEvent[], s: StableRec, h: HorseState, heightAt: SiteEnv['heightAt']): boolean {
  const block = stableInBlock(state, s, h);
  if (block) {
    events.push({ type: 'toast', key: `toast.stable_${block}`, ...(block === 'dismount' ? {} : { args: { n: block === 'full' ? s.cap : STABLE.fee } }) });
    return false;
  }
  const v = state.villages.find((q) => q.id === s.villageId);
  state.coins -= STABLE.fee;
  if (v) v.stock.coins = (v.stock.coins ?? 0) + STABLE.fee;
  horseLife(state).ids[h.id]!.stable = s.id;
  h.follow = 'stay';
  toStall(state, s, h, heightAt);
  events.push({ type: 'toast', key: 'toast.stable_in', args: { n: STABLE.fee } });
  return true;
}

function stableOut(state: GameState, events: GameEvent[], s: StableRec, h: HorseState, heightAt: SiteEnv['heightAt']): boolean {
  horseLife(state).ids[h.id]!.stable = null;
  h.follow = 'follow';
  const g = stableGate(s);
  h.x = g.x;
  h.z = g.z;
  h.y = heightAt(g.x, g.z);
  h.yaw = s.yaw;
  events.push({ type: 'toast', key: 'toast.stable_out' });
  return true;
}

/**
 * 'action' at a stable gate: lead your horse in, or take it out. Returns true when the player stood at a gate (the
 * action was used, with a toast either way).
 */
export function stableAction(state: GameState, events: GameEvent[], heightAt: SiteEnv['heightAt']): boolean {
  const p = state.player.position;
  const s = stableAtGate(state, p.x, p.z);
  if (!s) return false;
  const mine = leadCandidate(state, s);
  if (mine) {
    stableIn(state, events, s, mine, heightAt);
    return true;
  }
  const ids = horseLife(state).ids;
  const inside = stabledHorses(state, s);
  const out = inside.find((h) => ids[h.id]!.owner === state.activeId);
  if (out) return stableOut(state, events, s, out, heightAt);
  events.push({ type: 'toast', key: inside.length ? 'toast.stable_others' : 'toast.stable_nohorse' });
  return true;
}

/** H1c: the stable panel's buttons (chosen horse in / out at the gate you stand at). */
export type StableCommand = { type: 'stable'; op: 'in' | 'out'; horseId?: string };

export function stableCommand(state: GameState, cmd: StableCommand, events: GameEvent[], heightAt: SiteEnv['heightAt']): boolean {
  const p = state.player.position;
  const s = stableAtGate(state, p.x, p.z);
  if (!s) return false;
  const hid = typeof cmd.horseId === 'string' ? cmd.horseId : undefined;
  if (cmd.op === 'in') {
    const h = leadCandidate(state, s, hid);
    if (!h) {
      events.push({ type: 'toast', key: 'toast.stable_nohorse' });
      return false;
    }
    return stableIn(state, events, s, h, heightAt);
  }
  if (cmd.op === 'out') {
    const ids = horseLife(state).ids;
    const h = stabledHorses(state, s).find((q) => ids[q.id]!.owner === state.activeId && (hid === undefined || q.id === hid));
    if (!h) {
      events.push({ type: 'toast', key: 'toast.stable_others' });
      return false;
    }
    return stableOut(state, events, s, h, heightAt);
  }
  return false;
}

/** Per tick (host): stabled horses stay in their stalls and are looked after; the village is paid in food. */
export function tickStables(state: GameState, dt: number, env: SiteEnv): void {
  const list = ensureStables(state, env);
  if (!list.length) return;
  const ids = horseLife(state).ids;
  const k = dt / DAY_SEC;
  for (const s of list) {
    const v = state.villages.find((q) => q.id === s.villageId);
    const inside = stabledHorses(state, s);
    for (const h of inside) {
      const id = ids[h.id]!;
      const p = stallPos(s, inside.indexOf(h));
      if (!h.tamed || h.mounted || Math.hypot(h.x - p.x, h.z - p.z) > STABLE.leftR) {
        id.stable = null; // whistled out or ridden off: the stay ends
        if (h.follow === 'stay') h.follow = 'follow';
        continue;
      }
      h.follow = 'stay';
      h.x = p.x;
      h.z = p.z;
      h.y = env.heightAt(p.x, p.z);
      h.yaw = p.yaw;
      const c = id.care, R = STABLE.refillPerDay;
      c.water = Math.min(100, c.water + R.water * k);
      c.groom = Math.min(100, c.groom + R.groom * k);
      c.rest = Math.min(100, c.rest + R.rest * k);
      const max = h.maxHunger ?? 100;
      if ((h.hunger ?? max) < max) {
        // hay is bought from the village a unit at a time, before it is eaten (no food in the village: no hay)
        const eat = STABLE.foodPerDay * k;
        if (s.owed < eat && v && (v.stock.food ?? 0) >= 1) {
          v.stock.food -= 1;
          s.owed += 1;
          s.fed = (s.fed ?? 0) + 1;
        }
        if (s.owed >= eat) {
          s.owed -= eat;
          h.hunger = Math.min(max, (h.hunger ?? 0) + (R.hunger * max * k) / 100);
        }
      }
    }
  }
}

