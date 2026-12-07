/**
 * WQ3 B2 — the Lakeside dock, the camp landing and the village ferry. Both piers are found once from the terrain (pure:
 * along the line from the lake centre toward Lakeside, and toward the camp — or the far shore when the two would be too
 * close): a pier reaches from the dry shore point out to water deep enough to moor. The ferry is a village boat rowed by
 * its ferryman on a fixed timetable — wait at one pier, cross, wait at the other, cross back — so where it is is a pure
 * function of the game clock (the same on every client, no saved position). Any member at a pier while the ferry waits
 * there buys a ticket (FERRY.fare coin to the village) and rides; at the other pier riders step onto the pier. A rider
 * never swims (they sit in a boat, shared/world/boats.ts). Numbers are proposals.
 * W6a: you may ride onto the ferry on your horse — the horse crosses with you for FERRY.horseFare more (FERRY.horses
 * horses a crossing: they need the room of a seat each); at the other pier you ride off still in the saddle.
 */
import type { GameEvent, GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import { waterAt } from './water.ts';
import type { BoatState } from './boats.ts';

export const FERRY = {
  fare: 1,
  /** Seconds the ferry waits at each pier. */
  waitSec: 25,
  /** Crossing speed m/s. */
  speed: 3.5,
  /** Riders at a time. */
  seats: 3,
  /** W6a: a horse ridden aboard costs this much more. */
  horseFare: 1,
  /** W6a: horses a crossing (each also takes one rider seat). */
  horses: 1,
  /** W6a: deck height over the water where a horse stands. */
  deckY: 0.35,
  /** Board from this far from the pier's water end. */
  boardM: 9,
  /** Moor where the water is at least this deep. */
  moorDepth: 1.0,
  /** The two piers at least this far apart (else the landing goes to the far shore). */
  minApart: 70,
} as const;

export interface Pier {
  id: 'lakeside' | 'landing';
  /** Dry end on the shore. */
  shore: { x: number; z: number };
  /** Water end, where boats moor. */
  moor: { x: number; z: number };
  yaw: number;
}

export interface FerryPos {
  x: number;
  z: number;
  yaw: number;
  /** Docked at a pier (boarding open) or crossing. */
  at: Pier['id'] | null;
  /** Seconds until the next departure (docked) or arrival (crossing). */
  next: number;
}

const SWIM = 1.3;
const cache = new WeakMap<object, Pier[] | null>();

/** Walk from the lake centre toward (tx, tz): the last point deep enough to moor and the first dry point after it. */
function pierToward(c: HeightContext, tx: number, tz: number, id: Pier['id']): Pier | null {
  const L = c.lake;
  const a = Math.atan2(tx - L.x, tz - L.z);
  const dx = Math.sin(a);
  const dz = Math.cos(a);
  let moor: { x: number; z: number } | null = null;
  for (let r = 0; r <= c.lakeRadius + 30; r += 1) {
    const x = L.x + dx * r;
    const z = L.z + dz * r;
    const w = waterAt(c, x, z, SWIM);
    if (w.source === 'lake' && w.depth >= FERRY.moorDepth) moor = { x, z };
    else if (moor && w.kind === 'dry' && c.heightAt(x, z) > c.waterLevel + 0.2) return { id, shore: { x, z }, moor, yaw: a };
  }
  return null;
}

/** The two piers of this world (null when the lake has no usable shore). Cached per terrain. */
export function piers(state: GameState, c: HeightContext): Pier[] | null {
  if (cache.has(c)) return cache.get(c)!;
  const v = state.villages.find((q) => q.id === 'lakeside');
  let out: Pier[] | null = null;
  if (v) {
    const a = pierToward(c, v.center.x, v.center.z, 'lakeside');
    let b = pierToward(c, state.camp.x, state.camp.z, 'landing');
    if (a && (!b || Math.hypot(a.moor.x - b.moor.x, a.moor.z - b.moor.z) < FERRY.minApart)) {
      b = pierToward(c, 2 * c.lake.x - v.center.x, 2 * c.lake.z - v.center.z, 'landing');
    }
    if (a && b) out = [a, b];
  }
  cache.set(c, out);
  return out;
}

/** Where the ferry is at game time t. */
export function ferryAt(pp: Pier[], t: number): FerryPos {
  const [A, B] = pp as [Pier, Pier];
  const d = Math.hypot(B.moor.x - A.moor.x, B.moor.z - A.moor.z);
  const cross = d / FERRY.speed;
  const cycle = 2 * (FERRY.waitSec + cross);
  let k = ((t % cycle) + cycle) % cycle;
  const yawAB = Math.atan2(B.moor.x - A.moor.x, B.moor.z - A.moor.z);
  if (k < FERRY.waitSec) return { ...A.moor, yaw: yawAB, at: 'lakeside', next: FERRY.waitSec - k };
  k -= FERRY.waitSec;
  if (k < cross) {
    const f = k / cross;
    return { x: A.moor.x + (B.moor.x - A.moor.x) * f, z: A.moor.z + (B.moor.z - A.moor.z) * f, yaw: yawAB, at: null, next: cross - k };
  }
  k -= cross;
  if (k < FERRY.waitSec) return { ...B.moor, yaw: yawAB + Math.PI, at: 'landing', next: FERRY.waitSec - k };
  k -= FERRY.waitSec;
  const f = k / cross;
  return { x: B.moor.x + (A.moor.x - B.moor.x) * f, z: B.moor.z + (A.moor.z - B.moor.z) * f, yaw: yawAB + Math.PI, at: null, next: cross - k };
}

/** Seconds until the ferry next waits at pier `id` (0 while it is waiting there). */
export function ferryEta(pp: Pier[], t: number, id: Pier['id']): number {
  const [A, B] = pp as [Pier, Pier];
  const cross = Math.hypot(B.moor.x - A.moor.x, B.moor.z - A.moor.z) / FERRY.speed;
  const cycle = 2 * (FERRY.waitSec + cross);
  const k = ((t % cycle) + cycle) % cycle;
  const start = id === 'lakeside' ? 0 : FERRY.waitSec + cross; // phase at which it starts waiting at `id`
  const d = (((start - k) % cycle) + cycle) % cycle;
  return d > cycle - FERRY.waitSec ? 0 : d; // inside the waiting window → 0
}

export const FERRY_ID = 'ferry-lakeside';

function ferryBoat(state: GameState): BoatState {
  let f = state.boats?.find((b) => b.id === FERRY_ID);
  if (!f) {
    f = { id: FERRY_ID, owner: 'village:lakeside', x: 0, z: 0, yaw: 0, rower: 'npc', passenger: null, riders: [] };
    (state.boats ??= []).push(f);
  }
  f.rower = 'npc';
  f.riders ??= [];
  return f;
}

function bodyOf(state: GameState, pid: string) {
  return pid === state.activeId ? state.player : state.slices[pid]?.player;
}

/** Per tick (host): the ferry follows its timetable; at a pier its riders step off onto the pier. */
export function tickFerry(state: GameState, c: HeightContext, events: GameEvent[]): void {
  const pp = piers(state, c);
  if (!pp) return;
  const f = ferryBoat(state);
  const pos = ferryAt(pp, state.simTime);
  f.x = pos.x;
  f.z = pos.z;
  f.yaw = pos.yaw;
  f.y = c.waterLevel;
  f.piers ??= pp;
  // W6a: a horse ridden aboard stands on the deck (the mounted-horse step puts it on the ground = the lake bottom)
  if (f.horses?.includes(state.activeId) && state.player.mounted) {
    const h = state.horses.find((x) => x.mounted);
    if (h) h.y = c.waterLevel + FERRY.deckY;
  }
  if (pos.at && f.riders!.length) {
    const pier = pp.find((q) => q.id === pos.at)!;
    // riders who boarded at this pier stay for the trip; everyone else has arrived
    const stay = f.boardedAt ?? {};
    for (const pid of [...f.riders!]) {
      if (stay[pid] === pier.id) continue;
      const b = bodyOf(state, pid);
      if (b) {
        b.position.x = pier.shore.x;
        b.position.z = pier.shore.z;
        b.position.y = c.heightAt(pier.shore.x, pier.shore.z) + 1;
      }
      f.riders = f.riders!.filter((q) => q !== pid);
      if (f.horses) f.horses = f.horses.filter((q) => q !== pid);
      delete stay[pid];
      events.push({ type: 'toast', key: 'toast.ferry_arrived', pid });
    }
  }
}

/** W6a: the ticket, on foot or with the horse you ride. */
export function ferryFare(horse: boolean): number {
  return FERRY.fare + (horse ? FERRY.horseFare : 0);
}

/** Buy a ticket and board the ferry waiting at the pier you stand at. */
export function ferryBoard(state: GameState, events: GameEvent[], c: HeightContext): boolean {
  const pp = piers(state, c);
  if (!pp) return false;
  const p = state.player.position;
  const me = state.activeId;
  const pier = pp.find((q) => Math.hypot(q.moor.x - p.x, q.moor.z - p.z) <= FERRY.boardM || Math.hypot(q.shore.x - p.x, q.shore.z - p.z) <= 4);
  if (!pier || state.boats?.some((b) => b.rower === me || b.passenger === me || b.riders?.includes(me))) return false;
  const pos = ferryAt(pp, state.simTime);
  if (pos.at !== pier.id) {
    events.push({ type: 'toast', key: 'toast.ferry_wait', args: { n: Math.ceil(ferryEta(pp, state.simTime, pier.id)) } });
    return false;
  }
  const f = ferryBoat(state);
  const horse = !!state.player.mounted;
  f.horses = (f.horses ?? []).filter((q) => f.riders!.includes(q));
  if (f.riders!.length >= FERRY.seats || (horse && (f.horses.length >= FERRY.horses || f.riders!.length + 2 > FERRY.seats))) {
    events.push({ type: 'toast', key: horse ? 'toast.ferry_full_horse' : 'toast.ferry_full' });
    return false;
  }
  const fare = ferryFare(horse);
  if ((state.coins ?? 0) < fare) {
    events.push({ type: 'toast', key: 'toast.ferry_coins', args: { n: fare } });
    return false;
  }
  state.coins -= fare;
  const v = state.villages.find((q) => q.id === 'lakeside');
  if (v) v.stock.coins = (v.stock.coins ?? 0) + fare;
  f.riders!.push(me);
  if (horse) f.horses.push(me);
  (f.boardedAt ??= {})[me] = pier.id;
  events.push({ type: 'toast', key: horse ? 'toast.ferry_board_horse' : 'toast.ferry_board', args: { n: fare } });
  return true;
}
