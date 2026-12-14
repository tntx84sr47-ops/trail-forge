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
 * W97 (S-6bdb736): a cart whose horse is on your lead rope comes aboard too (cartComes).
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
  /** W82 (S-b8fe868): where the ferry lies while it waits — alongside the deck's water end, parallel to it (absent in
   *  piers stored by older saves: then the moor point). */
  berth?: { x: number; z: number; yaw: number };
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

/** W82 (S-b8fe868): the ferry berth beside the pier. The deck (render/world2/boats-mesh.ts) is 2.2 m wide and runs 1 m
 *  past the moor point; the ferry is the rowing boat drawn 1.8× (≈ 6.5 m × 2.25 m). */
export const BERTH = {
  /** Sideways from the pier axis to the ferry's keel: half deck + half beam + a gap, m. */
  side: 1.1 + 1.13 + 0.45,
  /** Back from the moor point toward the shore, so the hull lies along the deck's end, m. */
  back: 1.0,
  /** No room on either side: lie off the deck's end instead — 1 m overhang + half the hull + a gap, m. */
  ahead: 1 + 3.25 + 0.4,
  /** Seconds the ferry takes to turn between its berth heading and its crossing heading. */
  turnSec: 4,
} as const;

/** W82: the berth of a pier — the first side with mooring depth under the whole hull, else just off the deck's end. */
function berthOf(c: HeightContext, shore: { x: number; z: number }, moor: { x: number; z: number }): NonNullable<Pier['berth']> {
  const len = Math.hypot(moor.x - shore.x, moor.z - shore.z) || 1;
  const ax = (moor.x - shore.x) / len;
  const az = (moor.z - shore.z) / len;
  const yaw = Math.atan2(ax, az); // bow out over the lake
  const deep = (x: number, z: number) => {
    for (const k of [-3, 0, 3]) {
      const w = waterAt(c, x + ax * k, z + az * k, SWIM);
      if (w.source !== 'lake' || w.depth < FERRY.moorDepth * 0.8) return false;
    }
    return true;
  };
  for (const s of [1, -1]) {
    const x = moor.x - ax * BERTH.back + az * s * BERTH.side;
    const z = moor.z - az * BERTH.back - ax * s * BERTH.side;
    if (deep(x, z)) return { x, z, yaw };
  }
  return { x: moor.x + ax * BERTH.ahead, z: moor.z + az * BERTH.ahead, yaw };
}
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
    else if (moor && w.kind === 'dry' && c.heightAt(x, z) > c.waterLevel + 0.2) return { id, shore: { x, z }, moor, yaw: a, berth: berthOf(c, { x, z }, moor) };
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

/** Where the ferry is at game time t. The timetable runs moor to moor (ETAs unchanged); W82: the ferry itself lies at
 *  each pier's berth (alongside the deck) and turns between the berth heading and the crossing heading over BERTH.turnSec. */
export function ferryAt(pp: Pier[], t: number): FerryPos {
  const [A, B] = pp as [Pier, Pier];
  const d = Math.hypot(B.moor.x - A.moor.x, B.moor.z - A.moor.z);
  const cross = d / FERRY.speed;
  const cycle = 2 * (FERRY.waitSec + cross);
  let k = ((t % cycle) + cycle) % cycle;
  const a = A.berth ?? { ...A.moor, yaw: Math.atan2(B.moor.x - A.moor.x, B.moor.z - A.moor.z) };
  const b = B.berth ?? { ...B.moor, yaw: Math.atan2(A.moor.x - B.moor.x, A.moor.z - B.moor.z) };
  const run = (from: typeof a, to: typeof b, s: number): FerryPos => {
    const f = s / cross;
    const go = Math.atan2(to.x - from.x, to.z - from.z);
    const tt = Math.min(BERTH.turnSec, cross / 2);
    const yaw = s < tt ? turn(from.yaw, go, s / tt) : cross - s < tt ? turn(to.yaw, go, (cross - s) / tt) : go;
    return { x: from.x + (to.x - from.x) * f, z: from.z + (to.z - from.z) * f, yaw, at: null, next: cross - s };
  };
  if (k < FERRY.waitSec) return { x: a.x, z: a.z, yaw: a.yaw, at: 'lakeside', next: FERRY.waitSec - k };
  k -= FERRY.waitSec;
  if (k < cross) return run(a, b, k);
  k -= cross;
  if (k < FERRY.waitSec) return { x: b.x, z: b.z, yaw: b.yaw, at: 'landing', next: FERRY.waitSec - k };
  k -= FERRY.waitSec;
  return run(b, a, k);
}

/** Heading from `y0` toward `y1` by fraction f (0..1), the short way round. */
function turn(y0: number, y1: number, f: number): number {
  let dy = (y1 - y0) % (Math.PI * 2);
  if (dy > Math.PI) dy -= Math.PI * 2;
  if (dy < -Math.PI) dy += Math.PI * 2;
  return y0 + dy * Math.max(0, Math.min(1, f));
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

/** W97: with the cart on the fore deck (≈ 0.3 … 2.5 m ahead of centre) led horses stand aft, beside the rider seats. */
const LED_SLOTS_CART = [
  { a: -1.0, s: 0.62 },
  { a: -1.0, s: -0.62 },
] as const;

/** W6b: led horses aboard stand on the fore deck, facing the way the ferry goes (W97: aft beside the seats when the cart is aboard). */
function stowLed(state: GameState, f: BoatState, c: HeightContext): void {
  if (!f.led) return;
  const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
  let k = 0;
  for (const pid of Object.keys(f.led)) {
    for (const hid of f.led[pid]!) {
      const h = state.horses.find((q) => q.id === hid);
      const slots = f.cart ? LED_SLOTS_CART : LED_SLOTS;
      const slot = slots[k++ % slots.length]!;
      if (!h) continue;
      h.x = f.x + fx * slot.a + fz * slot.s;
      h.z = f.z + fz * slot.a - fx * slot.s;
      h.y = c.waterLevel + FERRY.deckY;
      h.yaw = f.yaw;
    }
  }
}

/**
 * W59: the family cart comes aboard with you: you ride the horse that tows it and it is close behind.
 * W97 (S-6bdb736): or that horse is on your lead rope (you on foot or riding another horse) and the cart is close behind
 * it — a string trails up to ~10 m, so the cart is measured from its own horse.
 */
export function cartComes(state: GameState): boolean {
  const c = state.cart;
  if (!c?.hitchedHorseId) return false;
  const h = state.horses.find((q) => q.id === c.hitchedHorseId);
  if (!h) return false;
  const p = state.player.position;
  if (state.player.mounted && h.mounted) return Math.hypot(c.x - p.x, c.z - p.z) <= FERRY.cartReach;
  return !h.mounted && leadOf(state).includes(h.id) && Math.hypot(c.x - h.x, c.z - h.z) <= FERRY.cartReach;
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
  if (cart) {
    f.cart = me;
    stowCart(state, f, c);
  }
  if (led.length) {
    (f.led ??= {})[me] = led;
    stowLed(state, f, c); // aboard at once, so the rope never stretches over the water (W97: after the cart, which takes the fore deck)
  }
  (f.boardedAt ??= {})[me] = pier.id;
  events.push({ type: 'toast', key: cart ? 'toast.ferry_board_cart' : need > 1 || led.length ? 'toast.ferry_board_horses' : horse ? 'toast.ferry_board_horse' : 'toast.ferry_board', args: { n: fare } });
  return true;
}

/** W38 (S-3ca8d7b): for the world map — each pier's water end with whole seconds until the ferry waits there (0 = now). */
export function pierTimes(pp: Pier[], t: number): { id: Pier['id']; x: number; z: number; sx: number; sz: number; eta: number }[] {
  return pp.map((q) => ({ id: q.id, x: q.moor.x, z: q.moor.z, sx: q.shore.x, sz: q.shore.z, eta: Math.ceil(ferryEta(pp, t, q.id)) }));
}
