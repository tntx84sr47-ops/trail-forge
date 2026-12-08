/**
 * WQ3 B1 — rowing boats. A member standing at a shore builds a small rowing boat for BOAT.planks planks; it floats at the
 * nearest water deep enough (lake or river, world v1 and v2). Its owner rows it — the normal move input steers it at
 * BOAT.speed over water no shallower than BOAT.minDepth; at a shallow or a bank it simply stops (beached), it never goes
 * on land. One more member can sit in it as a passenger and is carried along. Sitting in a boat you never swim and never
 * run out of air; getting out near a shore puts you on the bank, out on open water you get out into the water and swim
 * as usual (Family rules still rescue you). A boat nobody sits in stays moored where it was left. Saved with the world.
 * Numbers are balancing proposals.
 */
import type { GameEvent, GameState } from '../types.ts';
import type { HeightContext } from '../terrain.ts';
import { plainTotal, takePlain } from '../inventory.ts';
import { nearestBank, waterAt } from './water.ts';
import { ferryBoard } from './docks.ts';

export const BOAT = {
  planks: 8,
  /** Boats one member may own. */
  perMember: 2,
  /** Rowing speed m/s (a swim is ~2). */
  speed: 4.2,
  /** The boat never goes where the water is shallower than this. */
  minDepth: 0.55,
  /** Build: water this deep within this distance of you. */
  buildDepth: 0.8,
  /** The client chip looks 8 m out on the lake; the rule looks a bit farther so a shown chip never fails. */
  buildReach: 10,
  /** Board a boat within this distance (it floats up to buildReach out: you wade to it). */
  boardM: 11,
  /** Get out onto the bank when a bank is this close. */
  bankM: 8,
  /** Seat height over the water surface. */
  seatY: 0.45,
} as const;

export interface BoatState {
  id: string;
  owner: string;
  x: number;
  z: number;
  yaw: number;
  /** Water surface under the boat (for drawing). */
  y?: number;
  rower: string | null;
  passenger: string | null;
  /** B2 ferry: members riding it (the village ferryman rows: rower = 'npc'). */
  riders?: string[];
  /** B2 ferry: the pier each rider boarded at (they step off at the other one). */
  boardedAt?: Record<string, string>;
  /** W6a ferry: riders who came aboard on horseback (the horse takes the room of a seat). */
  horses?: string[];
  /** W6b ferry: the horses each rider brought aboard on their rope (horse ids). */
  led?: Record<string, string[]>;
  /** W59 ferry: the rider whose hitched family cart is aboard (it stands on the fore deck). */
  cart?: string;
  /** WQ3 B2: the ferry carries its two piers (shore + moor points) so clients draw them and time the crossings. */
  piers?: import('./docks.ts').Pier[];
}

export type BoatCommand =
  | { type: 'boatBuild' }
  | { type: 'boatBoard'; boat?: string }
  | { type: 'boatLeave' }
  /** B2 buy a ticket and board the ferry waiting at this pier. */
  | { type: 'ferryBoard' };

const SWIM_DEPTH = 1.3;

export function boatOf(state: GameState, pid: string = state.activeId): BoatState | undefined {
  return state.boats?.find((b) => b.rower === pid || b.passenger === pid || !!b.riders?.includes(pid));
}

const deep = (c: HeightContext, x: number, z: number, d: number) => waterAt(c, x, z, SWIM_DEPTH).depth >= d;

/** Water spot for a new boat near (x, z): nearest point at least `buildDepth` deep within `buildReach` (deterministic). */
export function launchSpot(c: HeightContext, x: number, z: number): { x: number; z: number; yaw: number } | null {
  for (let r = 1.5; r <= BOAT.buildReach; r += 0.75) {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const px = x + Math.sin(a) * r;
      const pz = z + Math.cos(a) * r;
      if (deep(c, px, pz, BOAT.buildDepth)) return { x: px, z: pz, yaw: a };
    }
  }
  return null;
}

/** The nearest boat you could get into now. */
export function boardable(state: GameState): BoatState | null {
  const p = state.player.position;
  const me = state.activeId;
  let best: BoatState | null = null;
  let bd: number = BOAT.boardM;
  for (const b of state.boats ?? []) {
    if (b.rower === 'npc') continue; // the ferry is boarded with a ticket (shared/world/docks.ts)
    const free = b.owner === me ? !b.rower : !b.passenger || !b.rower;
    if (!free) continue;
    const d = Math.hypot(b.x - p.x, b.z - p.z);
    if (d <= bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}

export function boatCommand(state: GameState, events: GameEvent[], cmd: BoatCommand, c: HeightContext): boolean {
  const me = state.activeId;
  const p = state.player.position;
  const toast = (key: string, n?: number) => events.push(n === undefined ? { type: 'toast', key } : { type: 'toast', key, args: { n } });
  if (cmd.type === 'ferryBoard') return ferryBoard(state, events, c);
  if (cmd.type === 'boatBuild') {
    if (boatOf(state)) return false;
    if ((state.boats ?? []).filter((b) => b.owner === me).length >= BOAT.perMember) {
      toast('toast.boat_limit', BOAT.perMember);
      return false;
    }
    if (plainTotal(state.inventory, 'plank') < BOAT.planks) {
      toast('toast.boat_planks', BOAT.planks);
      return false;
    }
    const spot = launchSpot(c, p.x, p.z);
    if (!spot) {
      toast('toast.boat_nowater');
      return false;
    }
    takePlain(state.inventory, 'plank', BOAT.planks);
    const n = (state.boats ??= []).length;
    let id = `boat-${me}-${n}`;
    for (let k = n + 1; state.boats.some((b) => b.id === id); k++) id = `boat-${me}-${k}`;
    state.boats.push({ id, owner: me, x: spot.x, z: spot.z, yaw: spot.yaw, y: waterAt(c, spot.x, spot.z, SWIM_DEPTH).surface, rower: null, passenger: null });
    toast('toast.boat_built');
    return true;
  }
  if (cmd.type === 'boatBoard') {
    if (boatOf(state) || state.player.mounted) return false;
    const b = cmd.boat ? state.boats?.find((q) => q.id === cmd.boat && Math.hypot(q.x - p.x, q.z - p.z) <= BOAT.boardM) : boardable(state);
    if (!b) {
      toast('toast.boat_none');
      return false;
    }
    if (b.owner === me && !b.rower) b.rower = me;
    else if (!b.passenger) b.passenger = me;
    else if (!b.rower && b.owner !== me) {
      toast('toast.boat_owner_rows');
      return false;
    } else return false;
    toast(b.rower === me ? 'toast.boat_row' : 'toast.boat_seat');
    return true;
  }
  // boatLeave
  const b = boatOf(state);
  if (!b) return false;
  if (b.rower === me) b.rower = null;
  if (b.passenger === me) b.passenger = null;
  if (b.riders) b.riders = b.riders.filter((q) => q !== me);
  if (b.boardedAt) delete b.boardedAt[me];
  const bank = nearestBank(c, b.x, b.z, SWIM_DEPTH);
  if (Math.hypot(bank.x - b.x, bank.z - b.z) <= BOAT.bankM) {
    p.x = bank.x;
    p.z = bank.z;
    p.y = c.heightAt(bank.x, bank.z) + 1;
    toast('toast.boat_ashore');
  } else {
    p.x = b.x + Math.sin(b.yaw + Math.PI / 2) * 1.2;
    p.z = b.z + Math.cos(b.yaw + Math.PI / 2) * 1.2;
    toast('toast.boat_swim');
  }
  return true;
}

interface Body {
  position: { x: number; y: number; z: number };
  velocity: { x: number; y: number; z: number };
  yaw: number;
  swimming?: boolean;
  inWater?: boolean;
  grounded?: boolean;
}

/**
 * Per member, after the move / water step: the rower's move input steers the boat over water (stops at shallows), and
 * whoever sits in a boat is carried in it — seated over the surface, never swimming.
 */
export function boatRide(state: GameState, p: Body, dt: number, c: HeightContext): void {
  const b = boatOf(state);
  if (!b) return;
  const me = state.activeId;
  if (b.rower === me) {
    const vx = p.velocity.x;
    const vz = p.velocity.z;
    const v = Math.hypot(vx, vz);
    if (v > 0.05) {
      const step = BOAT.speed * dt;
      const nx = b.x + (vx / v) * step;
      const nz = b.z + (vz / v) * step;
      b.yaw = Math.atan2(vx, vz);
      if (deep(c, nx, nz, BOAT.minDepth)) {
        b.x = nx;
        b.z = nz;
      } else if (deep(c, nx, b.z, BOAT.minDepth)) b.x = nx; // slide along the bank
      else if (deep(c, b.x, nz, BOAT.minDepth)) b.z = nz;
    }
  }
  const surface = waterAt(c, b.x, b.z, SWIM_DEPTH).surface;
  if (Number.isFinite(surface)) b.y = surface;
  const ri = b.riders?.indexOf(me) ?? -1;
  const back = ri >= 0 ? -1.4 + ri * 1.1 : b.passenger === me ? -0.9 : 0.35;
  p.position.x = b.x + Math.sin(b.yaw) * back;
  p.position.z = b.z + Math.cos(b.yaw) * back;
  p.position.y = (Number.isFinite(surface) ? surface : c.heightAt(b.x, b.z)) + BOAT.seatY;
  p.velocity.y = 0;
  p.swimming = false;
  p.inWater = false;
  p.grounded = true;
  if (b.passenger === me || ri >= 0) p.yaw = b.yaw;
}

export function sanitizeBoats(raw: unknown): BoatState[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: BoatState[] = [];
  for (const q of raw) {
    const b = q as Partial<BoatState>;
    if (!b || typeof b.id !== 'string' || typeof b.owner !== 'string' || b.id.length > 80 || b.owner.length > 80) continue;
    if (![b.x, b.z, b.yaw].every((v) => typeof v === 'number' && Number.isFinite(v)) || out.some((o) => o.id === b.id)) continue;
    if (b.owner.startsWith('village:')) continue; // village boats (the ferry) are rebuilt from the timetable, never saved
    // seats are not kept over a reload: everybody wakes up ashore-safe (the boat stays moored)
    out.push({ id: b.id, owner: b.owner, x: b.x!, z: b.z!, yaw: b.yaw!, ...(typeof b.y === 'number' && Number.isFinite(b.y) ? { y: b.y } : {}), rower: null, passenger: null });
  }
  return out.length ? out : undefined;
}
