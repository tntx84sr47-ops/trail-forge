/**
 * WQ3 H8 — cart hitching for real. The family cart (a placed 'cart' build + state.cart) is towed by a hitched horse on
 * a hitch: the axle follows the hitch point at a fixed shaft length, so the cart trails into turns instead of snapping
 * behind the horse. The placed cart build follows state.cart, so the drawn cart moves with it (before, only state.cart
 * moved and the cart stood where it was built). `cartUnhitch` frees the horse; the cart stays where it is.
 * Host only (shared world state). Hitching itself is the existing 'hitchCart' command.
 */
import type { GameEvent, GameState } from '../types.ts';

export const CART_TOW = {
  /** Hitch point behind the horse's centre (m). */
  hitchBack: 1.2,
  /** Shaft: hitch point to the axle (m). */
  shaft: 2.0,
  /** Cart centre ahead of the axle, toward the hitch (m). */
  centreAhead: 0.3,
  /** You can hitch / unhitch within this distance of the cart (m). */
  reach: 6,
} as const;

export type CartTowCommand = { type: 'cartUnhitch' };

/** Axle position per cart and the build's height above the ground (so it keeps sitting on the ground). */
const mem = new WeakMap<object, { ax: number; az: number; lift: number; key: string }>();

/** The placed build of the family cart, if any. */
export function cartBuild(state: GameState): GameState['builds'][number] | undefined {
  const c = state.cart;
  return c ? state.builds.find((b) => b.uid === c.id) : undefined;
}

/** Build rotation for a cart travelling along (dx, dz): the cart model runs along its local x axis. */
export function cartRot(dx: number, dz: number): number {
  return Math.atan2(-dz, dx);
}

/** Tow the hitched cart one tick; keep the placed build on the cart. */
export function tickCartTow(state: GameState, heightAt: (x: number, z: number) => number): void {
  const c = state.cart;
  if (!c) return;
  const b = cartBuild(state);
  const h = c.hitchedHorseId ? state.horses.find((x) => x.id === c.hitchedHorseId) : undefined;
  // W59: on the ferry the cart stands on the deck (shared/world/docks.ts stows it); towing starts afresh ashore
  if (!h || state.boats?.some((q) => q.cart)) {
    mem.delete(c);
    return;
  }
  const key = `${c.id}|${h.id}`;
  let m = mem.get(c);
  if (!m || m.key !== key) {
    // first tick on this hitch: the axle starts where the cart stands (or straight behind the horse)
    const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    const hx = h.x - fx * CART_TOW.hitchBack, hz = h.z - fz * CART_TOW.hitchBack;
    const d = Math.hypot((b?.x ?? c.x) - hx, (b?.z ?? c.z) - hz);
    const ax = d > 0.5 && d < 8 ? b?.x ?? c.x : hx - fx * CART_TOW.shaft;
    const az = d > 0.5 && d < 8 ? b?.z ?? c.z : hz - fz * CART_TOW.shaft;
    m = { ax, az, lift: b ? b.y - heightAt(b.x, b.z) : 0, key };
    mem.set(c, m);
  }
  const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
  const hx = h.x - fx * CART_TOW.hitchBack, hz = h.z - fz * CART_TOW.hitchBack;
  let dx = hx - m.ax, dz = hz - m.az;
  const l = Math.hypot(dx, dz);
  if (l > 1e-4) {
    dx /= l;
    dz /= l;
    // the axle is pulled along the shaft (a trailer: it only moves toward the hitch, never sideways)
    m.ax = hx - dx * CART_TOW.shaft;
    m.az = hz - dz * CART_TOW.shaft;
  } else {
    dx = fx;
    dz = fz;
  }
  c.x = m.ax + dx * CART_TOW.centreAhead;
  c.z = m.az + dz * CART_TOW.centreAhead;
  c.y = heightAt(c.x, c.z);
  c.yaw = Math.atan2(dx, dz);
  if (b) {
    b.x = c.x;
    b.z = c.z;
    b.y = c.y + m.lift;
    b.rot = cartRot(dx, dz);
  }
}

/** W59: put the family cart (and its placed build) at (x, z, y) facing along (dx, dz) — the ferry deck or the pier. */
export function placeCart(state: GameState, x: number, z: number, y: number, dx: number, dz: number): void {
  const c = state.cart;
  if (!c) return;
  mem.delete(c);
  c.x = x;
  c.z = z;
  c.y = y;
  c.yaw = Math.atan2(dx, dz);
  const b = cartBuild(state);
  if (b) {
    b.x = x;
    b.z = z;
    b.y = y;
    b.rot = cartRot(dx, dz);
  }
}

/** Unhitch the cart (you must be near it); the horse is free, the cart stays where it stands. */
export function cartUnhitch(state: GameState, events: GameEvent[]): boolean {
  const c = state.cart;
  const p = state.player.position;
  if (!c?.hitchedHorseId) return false;
  if (Math.hypot(c.x - p.x, c.z - p.z) > CART_TOW.reach + 3) {
    events.push({ type: 'toast', key: 'toast.cart_far' });
    return false;
  }
  c.hitchedHorseId = null;
  mem.delete(c);
  events.push({ type: 'toast', key: 'toast.cart_unhitched' });
  return true;
}
