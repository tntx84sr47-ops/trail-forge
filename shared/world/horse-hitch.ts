/**
 * WQ3 H7 — hitching rails. Every village has a rail with a water trough just outside its building ring (on the side
 * toward the camp), and the camp has one too; they are placed once on a flat, dry spot and saved, so a growing village
 * never moves them. At a rail a member ties up their own horse — the one they ride (they get down), the ones on their
 * rope (H5a), or their nearest own horse — and it stands there side by side with the others: it drinks (stamina comes
 * back HITCH.staminaK× faster, water and rest come back), it never wanders off and nobody else can ride or lead it. It
 * is never lost on logout. The owner unties it with the chip, by getting on it, or by whistling it away. Free.
 * Numbers are proposals.
 */
import type { GameEvent, GameState, HorseState } from '../types.ts';
import { DAY_SEC } from '../building.ts';
import { horseIdentity, horseLife } from './horse-life.ts';
import { horseStaminaMax } from './horse-train.ts';
import { stables } from './stables.ts';
import type { HeightContext } from '../terrain.ts';
import { waterAt } from './water.ts';

export const HITCH = {
  /** Horses one rail holds. */
  slots: 4,
  /** Reach of the rail (from its centre). */
  useR: 5,
  /** Your own loose horse must be this close to be tied. */
  pickR: 14,
  /** Slot spacing along the rail. */
  gapM: 1.7,
  /** Stamina regen multiplier while tied (it drinks at the trough). */
  staminaK: 2,
  /** Base stamina per second while tied. */
  staminaPerSec: 6,
  /** Care regained per game day while tied (water, rest). */
  carePerDay: { water: 400, rest: 120 },
  /** A tied horse found farther than this from its slot was whistled away: it is untied. */
  leftR: 12,
} as const;

export interface RailRec {
  id: string;
  x: number;
  z: number;
  /** The rail runs across this facing (horses stand facing the rail, i.e. along `yaw + π`). */
  yaw: number;
  /** Ground height at the rail (for drawing). */
  y?: number;
}

export type HorseHitchCommand = { type: 'horseHitch'; horse?: string; on: boolean };

type Env = HeightContext;

type LifeWithRails = ReturnType<typeof horseLife>;
const lifeOf = (state: GameState) => horseLife(state) as LifeWithRails;

/** The rails of this world (empty until placed by the host tick). */
export function rails(state: GameState): RailRec[] {
  return ((state.horseLife as LifeWithRails | undefined)?.rails ?? []) as RailRec[];
}

/** The rail a horse is tied at (undefined = not tied). */
export function hitchedAt(state: GameState, horseId: string): string | undefined {
  return (state.horseLife as LifeWithRails | undefined)?.hitched?.[horseId];
}

function flatDry(env: Env, x: number, z: number): boolean {
  const h = env.heightAt(x, z);
  for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]] as const) if (waterAt(env, x + dx, z + dz, 1.3).kind !== 'dry') return false;
  for (const [dx, dz] of [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]] as const) if (Math.abs(env.heightAt(x + dx, z + dz) - h) > 0.7) return false;
  return true;
}

/** A flat, dry spot at radius r0.. around (cx, cz), closest to the direction `toward`, clear of the given points. */
function siteNear(env: Env, cx: number, cz: number, r0: number, toward: number, clear: { x: number; z: number; r: number }[]): RailRec | null {
  let best: { x: number; z: number; yaw: number; s: number } | null = null;
  for (let ring = 0; ring < 5; ring++) {
    for (let k = 0; k < 24; k++) {
      const a = toward + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI * 2) / 24;
      const r = r0 + ring * 3;
      const x = cx + Math.sin(a) * r;
      const z = cz + Math.cos(a) * r;
      if (!flatDry(env, x, z) || clear.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)) continue;
      const s = ring * 10 + Math.ceil(k / 2);
      if (!best || s < best.s) best = { x, z, yaw: a, s };
    }
    if (best) break;
  }
  return best ? { id: '', x: best.x, z: best.z, yaw: best.yaw } : null;
}

const tried = new WeakMap<object, Set<string>>();

/** Host: place the rails once (one per village, one at the camp), clear of stables, trees and rocks. */
export function ensureRails(state: GameState, env: Env): RailRec[] {
  const life = lifeOf(state);
  const list = (life.rails ??= []);
  const done = tried.get(life) ?? new Set<string>();
  tried.set(life, done);
  const camp = state.camp;
  const clear = (cx: number, cz: number) => [
    ...stables(state).map((s) => ({ x: s.x, z: s.z, r: 10 })),
    ...list.map((q) => ({ x: q.x, z: q.z, r: 8 })),
    { x: camp.x, z: camp.z, r: 6 },
    ...(state.resources ?? []).filter((n) => Math.abs(n.x - cx) < 40 && Math.abs(n.z - cz) < 40).map((n) => ({ x: n.x, z: n.z, r: 4.5 })),
  ];
  for (const v of state.villages ?? []) {
    const id = `rail:${v.id}`;
    if (done.has(id) || list.some((q) => q.id === id)) continue;
    done.add(id); // one search per session: a village with no spot does not search every tick
    const toward = Math.atan2(camp.x - v.center.x, camp.z - v.center.z);
    const site = siteNear(env, v.center.x, v.center.z, 5 + Math.max(6, v.radius * 0.55) + 4, toward, clear(v.center.x, v.center.z));
    if (site) list.push({ ...site, id, y: env.heightAt(site.x, site.z) });
  }
  if (!done.has('rail:camp') && !list.some((q) => q.id === 'rail:camp')) {
    done.add('rail:camp');
    const site = siteNear(env, camp.x, camp.z, 9, 0.6, clear(camp.x, camp.z));
    if (site) list.push({ ...site, id: 'rail:camp', y: env.heightAt(site.x, site.z) });
  }
  return list;
}

/** The rail you stand at, if any. */
export function railAt(state: GameState, x: number, z: number): RailRec | null {
  let best: RailRec | null = null;
  let bd: number = HITCH.useR;
  for (const r of rails(state)) {
    const d = Math.hypot(r.x - x, r.z - z);
    if (d <= bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}

/** Horses tied at `r`, in slot order. */
export function railHorses(state: GameState, r: RailRec): HorseState[] {
  const t = (state.horseLife as LifeWithRails | undefined)?.hitched;
  return t ? state.horses.filter((h) => t[h.id] === r.id) : [];
}

/** Slot `i` of a rail: side by side along it, a step out, facing it. */
export function railSlot(r: RailRec, i: number): { x: number; z: number; yaw: number } {
  const f = { x: Math.sin(r.yaw), z: Math.cos(r.yaw) };
  const side = { x: f.z, z: -f.x };
  const across = (i - (HITCH.slots - 1) / 2) * HITCH.gapM;
  return { x: r.x + side.x * across + f.x * 1.3, z: r.z + side.z * across + f.z * 1.3, yaw: r.yaw + Math.PI };
}

/** The horses a tie at this rail would take now: the ridden one, the rope, else the nearest own loose horse. */
export function hitchCandidates(state: GameState, r: RailRec, horseId?: string): HorseState[] {
  const me = state.activeId;
  const p = state.player.position;
  const life = state.horseLife as LifeWithRails | undefined;
  const ok = (h: HorseState) =>
    h.tamed && horseIdentity(state, h).owner === me && !life?.hitched?.[h.id] && !life?.retired?.[h.id] && !horseIdentity(state, h).stable;
  if (horseId) {
    const h = state.horses.find((q) => q.id === horseId);
    return h && ok(h) && Math.hypot(h.x - p.x, h.z - p.z) <= HITCH.pickR ? [h] : [];
  }
  const out: HorseState[] = [];
  const ridden = state.player.mounted ? state.horses.find((h) => h.mounted) : undefined;
  if (ridden && ok(ridden)) out.push(ridden);
  for (const id of life?.lead?.[me] ?? []) {
    const h = state.horses.find((q) => q.id === id);
    if (h && ok(h) && !out.includes(h)) out.push(h);
  }
  if (!out.length) {
    let bd: number = HITCH.pickR;
    let best: HorseState | null = null;
    for (const h of state.horses) {
      if (!ok(h) || h.mounted) continue;
      const d = Math.hypot(h.x - p.x, h.z - p.z);
      if (d <= bd) {
        bd = d;
        best = h;
      }
    }
    if (best) out.push(best);
  }
  void r;
  return out;
}

export function horseHitch(state: GameState, events: GameEvent[], cmd: HorseHitchCommand, heightAt: (x: number, z: number) => number): boolean {
  const p = state.player.position;
  const r = railAt(state, p.x, p.z);
  const me = state.activeId;
  const life = lifeOf(state);
  if (!cmd.on) {
    const t = life.hitched ?? {};
    const mine = state.horses.filter((h) => t[h.id] && horseIdentity(state, h).owner === me && (cmd.horse ? h.id === cmd.horse : t[h.id] === r?.id));
    if (!mine.length) {
      events.push({ type: 'toast', key: 'toast.hitch_none' });
      return false;
    }
    for (const h of mine) {
      delete t[h.id];
      h.follow = 'stay';
    }
    events.push({ type: 'toast', key: 'toast.hitch_off', args: { n: mine.length } });
    return true;
  }
  if (!r) {
    events.push({ type: 'toast', key: 'toast.hitch_far' });
    return false;
  }
  const free = HITCH.slots - railHorses(state, r).length;
  const list = hitchCandidates(state, r, cmd.horse).slice(0, Math.max(0, free));
  if (!list.length) {
    events.push({ type: 'toast', key: free <= 0 ? 'toast.hitch_full' : 'toast.hitch_none', args: { n: HITCH.slots } });
    return false;
  }
  const t = (life.hitched ??= {});
  for (const h of list) {
    if (h.mounted) {
      h.mounted = false;
      state.player.mounted = false;
      if (state.player.anim === 'ride_horse') state.player.anim = 'idle';
    }
    if (life.lead?.[me]) {
      life.lead[me] = life.lead[me]!.filter((x) => x !== h.id);
      if (!life.lead[me]!.length) delete life.lead[me];
    }
    t[h.id] = r.id;
    h.follow = 'stay';
    h.summoned = true;
    const i = railHorses(state, r).indexOf(h);
    const s = railSlot(r, i);
    h.x = s.x;
    h.z = s.z;
    h.y = heightAt(s.x, s.z);
    h.yaw = s.yaw;
  }
  events.push({ type: 'toast', key: 'toast.hitch_on', args: { n: list.length } });
  return true;
}

/** Host tick: place rails; tied horses stand in their slots, drink and rest. */
export function tickHorseHitch(state: GameState, dt: number, _events: GameEvent[], env: Env): void {
  if (!state.horseLife) return;
  ensureRails(state, env);
  const life = lifeOf(state);
  const t = life.hitched;
  if (!t) return;
  const k = dt / DAY_SEC;
  for (const r of rails(state)) {
    railHorses(state, r).forEach((h, i) => {
      const id = horseIdentity(state, h);
      const s = railSlot(r, i);
      if (h.mounted) return; // a rider's own tick decides (hitchRider)
      if (Math.hypot(h.x - s.x, h.z - s.z) > HITCH.leftR || id.stable || !id.owner) {
        delete t[h.id]; // whistled away / stabled / sold elsewhere
        return;
      }
      h.x = s.x;
      h.z = s.z;
      h.y = env.heightAt(s.x, s.z);
      h.yaw = s.yaw;
      h.follow = 'stay';
      const max = horseStaminaMax(state, h);
      h.stamina = Math.min(max, (h.stamina ?? 0) + HITCH.staminaPerSec * HITCH.staminaK * dt);
      id.care.water = Math.min(100, id.care.water + HITCH.carePerDay.water * k);
      id.care.rest = Math.min(100, id.care.rest + HITCH.carePerDay.rest * k);
    });
  }
  for (const hid in t) if (!state.horses.some((h) => h.id === hid) || !rails(state).some((r) => r.id === t[hid])) delete t[hid];
}

/** Per member: getting on your own tied horse unties it; anyone else on it is put down again. */
export function hitchRider(state: GameState, events: GameEvent[]): void {
  const t = state.horseLife?.hitched;
  if (!t || !state.player.mounted) return;
  const p = state.player.position;
  for (const h of state.horses) {
    if (!h.mounted || !t[h.id] || Math.hypot(h.x - p.x, h.z - p.z) > 2.5) continue;
    if (horseIdentity(state, h).owner === state.activeId) {
      delete t[h.id];
      h.follow = 'follow';
      events.push({ type: 'toast', key: 'toast.hitch_off', args: { n: 1 } });
    } else {
      h.mounted = false;
      state.player.mounted = false;
      if (state.player.anim === 'ride_horse') state.player.anim = 'idle';
      events.push({ type: 'toast', key: 'toast.hitch_notyours' });
    }
    return;
  }
}
