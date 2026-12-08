/**
 * WQ3 B2 — the Lakeside dock, the camp landing and the village ferry. Both piers are found once from the terrain (pure:
 * along the line from the lake centre toward Lakeside, and toward the camp — or the far shore when the two would be too
 * close): a pier reaches from the dry shore point out to water deep enough to moor. The ferry is a village boat rowed by
 * its ferryman on a fixed timetable — wait at one pier, cross, wait at the other, cross back — so where it is is a pure
 * function of the game clock (the same on every client, no saved position). Any member at a pier while the ferry waits
 * there buys a ticket (FERRY.fare coin to the village) and rides; at the other pier riders step onto the pier. A rider
 * never swims (they sit in a boat, shared/world/boats.ts). Numbers are proposals.
 * W6a: you may ride onto the ferry on your horse — the horse crosses with you for FERRY.horseFare more; at the other pier
 * you ride off still in the saddle. W6b: the horses on your rope (H5a) come aboard with you too, FERRY.horseFare each:
 * they stand on the deck instead of wading after you into the lake (and slipping the rope), and at the other pier they
 * step ashore still on your rope. At most FERRY.horses horses a crossing, ridden and led together.
 * W59 (S-94ec81a): ride the horse that tows the family cart onto the ferry and the cart comes too — it stands on the
 * fore deck (FERRY.cartRoom horse places, FERRY.cartFare more) and rolls ashore behind you at the other pier, still
 * hitched. The cart never ends up in the lake.
 */
import type { GameEvent, GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import { waterAt } from './water.ts';
import type { BoatState } from './boats.ts';
import { leadOf } from './horse-lead.ts';
import { placeCart } from './cart-tow.ts';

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
  /** W6a/W6b: horses a crossing, ridden and led together (they stand on the fore deck, apart from the rider seats). */
  horses: 3,
  /** W59: the hitched cart takes this many horse places on the fore deck… */
  cartRoom: 2,
  /** …and costs this much more. */
  cartFare: 2,
  /** W59: the cart comes aboard when it is within this of the rider (it trails ~3.5 m behind the horse). */
  cartReach: 8,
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
  stowLed(state, f, c);
  stowCart(state, f, c);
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
      // W6b: the led horses step ashore just inland of the rider, still on the rope
      const dx = Math.sin(pier.yaw), dz = Math.cos(pier.yaw);
      for (const [i, hid] of (f.led?.[pid] ?? []).entries()) {
        const h = state.horses.find((q) => q.id === hid);
        if (!h) continue;
        h.x = pier.shore.x + dx * (2.5 + i * 2.5);
        h.z = pier.shore.z + dz * (2.5 + i * 2.5);
        h.y = c.heightAt(h.x, h.z);
        h.yaw = pier.yaw;
      }
      if (f.led) delete f.led[pid];
      // W59: the cart rolls onto the pier behind its horse, still hitched (the tow picks it up from there)
      if (f.cart === pid) {
        // beside the rider just inland, on dry ground (behind would be the pier); first tow tick takes it from there
        let cx = pier.shore.x + dx * 2 + dz * 2.5;
        let cz = pier.shore.z + dz * 2 - dx * 2.5;
        if (c.heightAt(cx, cz) <= c.waterLevel + 0.2) {
          cx = pier.shore.x + dx * 4.5;
          cz = pier.shore.z + dz * 4.5;
        }
        placeCart(state, cx, cz, c.heightAt(cx, cz), dx, dz);
        delete f.cart;
      }
      delete stay[pid];
      events.push({ type: 'toast', key: 'toast.ferry_arrived', pid });
    }
  }
}

/** W6a/W6b: the ticket for you and `horses` horses (the one you ride and the ones on your rope). */
export function ferryFare(horses: number): number {
  return FERRY.fare + Math.max(0, horses) * FERRY.horseFare;
}

/** W6b: the horses that would come aboard with you: the one you ride and your rope. */
export function ferryHorses(state: GameState): number {
  return (state.player.mounted ? 1 : 0) + leadOf(state).length;
}

/** Deck places for led horses (along the ferry, across it): the ferry is 6.5 × 2.2 m, rider seats on the centre line behind. */
const LED_SLOTS = [
  { a: 1.3, s: -0.5 },
  { a: 1.3, s: 0.5 },
  { a: 0.1, s: 0 },
] as const;

/** W6b: led horses aboard stand on the fore deck, facing the way the ferry goes. */
function stowLed(state: GameState, f: BoatState, c: HeightContext): void {
  if (!f.led) return;
  const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
  let k = 0;
  for (const pid of Object.keys(f.led)) {
    for (const hid of f.led[pid]!) {
      const h = state.horses.find((q) => q.id === hid);
      const slot = LED_SLOTS[k++ % LED_SLOTS.length]!;
      if (!h) continue;
      h.x = f.x + fx * slot.a + fz * slot.s;
      h.z = f.z + fz * slot.a - fx * slot.s;
      h.y = c.waterLevel + FERRY.deckY;
      h.yaw = f.yaw;
    }
  }
}

/** W59: the family cart comes aboard with you: you ride the horse that tows it and it is close behind. */
export function cartComes(state: GameState): boolean {
  const c = state.cart;
  if (!c?.hitchedHorseId || !state.player.mounted) return false;
  const h = state.horses.find((q) => q.id === c.hitchedHorseId);
  const p = state.player.position;
  return !!h?.mounted && Math.hypot(c.x - p.x, c.z - p.z) <= FERRY.cartReach;
}

/** W59: what boarding now would buy (the same numbers ferryBoard charges and the pier chip shows). */
export function ferryTicket(state: GameState): { horses: number; cart: boolean; fare: number } {
  const horses = ferryHorses(state);
  const cart = cartComes(state);
  return { horses, cart, fare: ferryFare(horses) + (cart ? FERRY.cartFare : 0) };
}

/** W59: the cart aboard stands on the fore deck, facing the way the ferry goes. */
function stowCart(state: GameState, f: BoatState, c: HeightContext): void {
  if (!f.cart) return;
  if (!state.cart || !f.riders?.includes(f.cart)) {
    delete f.cart;
    return;
  }
  const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
  placeCart(state, f.x + fx * 1.4, f.z + fz * 1.4, c.waterLevel + FERRY.deckY, fx, fz);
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
  const led = leadOf(state).filter((hid) => state.horses.some((q) => q.id === hid && !q.mounted));
  const cart = cartComes(state); // W59
  const need = (horse ? 1 : 0) + led.length + (cart ? FERRY.cartRoom : 0);
  f.horses = (f.horses ?? []).filter((q) => f.riders!.includes(q));
  for (const pid of Object.keys(f.led ?? {})) if (!f.riders!.includes(pid)) delete f.led![pid];
  if (f.cart && !f.riders!.includes(f.cart)) delete f.cart;
  const aboard = f.horses.length + Object.values(f.led ?? {}).reduce((n, l) => n + l.length, 0) + (f.cart ? FERRY.cartRoom : 0);
  if (f.riders!.length >= FERRY.seats || (need > 0 && aboard + need > FERRY.horses)) {
    events.push({ type: 'toast', key: need > 0 && f.riders!.length < FERRY.seats ? 'toast.ferry_full_horse' : 'toast.ferry_full' });
    return false;
  }
  const fare = ferryFare((horse ? 1 : 0) + led.length) + (cart ? FERRY.cartFare : 0);
  if ((state.coins ?? 0) < fare) {
    events.push({ type: 'toast', key: 'toast.ferry_coins', args: { n: fare } });
    return false;
  }
  state.coins -= fare;
  const v = state.villages.find((q) => q.id === 'lakeside');
  if (v) v.stock.coins = (v.stock.coins ?? 0) + fare;
  f.riders!.push(me);
  if (horse) f.horses.push(me);
  if (led.length) {
    (f.led ??= {})[me] = led;
    stowLed(state, f, c); // aboard at once, so the rope never stretches over the water
  }
  if (cart) {
    f.cart = me;
    stowCart(state, f, c);
  }
  (f.boardedAt ??= {})[me] = pier.id;
  events.push({ type: 'toast', key: cart ? 'toast.ferry_board_cart' : need > 1 || led.length ? 'toast.ferry_board_horses' : horse ? 'toast.ferry_board_horse' : 'toast.ferry_board', args: { n: fare } });
  return true;
}

/** W38 (S-3ca8d7b): for the world map — each pier's water end with whole seconds until the ferry waits there (0 = now). */
export function pierTimes(pp: Pier[], t: number): { id: Pier['id']; x: number; z: number; sx: number; sz: number; eta: number }[] {
  return pp.map((q) => ({ id: q.id, x: q.moor.x, z: q.moor.z, sx: q.shore.x, sz: q.shore.z, eta: Math.ceil(ferryEta(pp, t, q.id)) }));
}
