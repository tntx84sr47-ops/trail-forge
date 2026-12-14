/**
 * WORLD W97 (S-6bdb736) — the family cart comes aboard the ferry when the horse that tows it is on your lead rope (you on
 * foot), not only when you ride it (W59): same fare and deck room, the horse stands on the fore deck (W6b), the cart rolls
 * ashore beside you at the other pier, still hitched.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { FERRY, FERRY_ID, cartComes, ferryFare, ferryTicket } from '../shared/world/docks.ts';
import { boatOf } from '../shared/world/boats.ts';
import { leadOf } from '../shared/world/horse-lead.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function atWaitingFerry() {
  const g = createGame({ seed: 5, worldV: 1 } as never);
  g.tick(0.5);
  const f = g.state.boats!.find((b) => b.id === FERRY_ID)!;
  const pp = f.piers!;
  let guard = 0;
  while (Math.hypot(f.x - pp[0]!.moor.x, f.z - pp[0]!.moor.z) > 0.5 && guard++ < 3000) g.tick(0.5);
  g.tick(0.5);
  return { g, f, A: pp[0]!, B: pp[1]! };
}

/** On foot at pier A leading the cart horse on the rope (3 m behind you), the cart 3.5 m behind the horse. */
function leadingCart(g: G, A: { shore: { x: number; z: number } }) {
  const st = g.state;
  const p = st.player.position;
  p.x = A.shore.x;
  p.z = A.shore.z;
  st.player.mounted = false;
  const h = st.horses.find((q) => q.tamed)!;
  h.mounted = false;
  h.x = p.x + 3;
  h.z = p.z;
  st.horseLife = { ...(st.horseLife ?? {}), lead: { [st.activeId]: [h.id] } } as never;
  st.cart = { id: 'cartW97', x: h.x + 3.5, y: g.heightAt(h.x + 3.5, h.z), z: h.z, yaw: 0, hitchedHorseId: h.id, cargo: { stone: 4 } };
  return h;
}

describe('W97 the led horse brings the cart aboard', () => {
  it('the cart comes when its horse is on your rope and the cart is close behind that horse', () => {
    const { g, A } = atWaitingFerry();
    const h = leadingCart(g, A);
    expect(leadOf(g.state)).toEqual([h.id]);
    expect(cartComes(g.state)).toBe(true);
    // measured from its own horse: the cart 9 m behind you but 3.5 m behind the led horse still comes
    h.x += 2.5;
    g.state.cart!.x += 2.5;
    expect(cartComes(g.state)).toBe(true);
    g.state.cart!.x += FERRY.cartReach;
    expect(cartComes(g.state)).toBe(false);
  });

  it('not when the horse is off the rope, or on somebody else\'s rope', () => {
    const { g, A } = atWaitingFerry();
    leadingCart(g, A);
    const st = g.state;
    const mine = st.horseLife!.lead![st.activeId]!;
    st.horseLife!.lead = {};
    expect(cartComes(st)).toBe(false);
    st.horseLife!.lead = { someoneElse: mine };
    expect(cartComes(st)).toBe(false);
  });

  it('boards (fare for the led horse + cartFare), crosses on the deck and rolls ashore beside you, still hitched, cargo kept', () => {
    const { g, f, B } = atWaitingFerry();
    const A = f.piers![0]!;
    const h = leadingCart(g, A);
    const st = g.state;
    st.coins = 9;
    const ticket = ferryTicket(st);
    expect(ticket).toEqual({ horses: 1, cart: true, fare: ferryFare(1) + FERRY.cartFare });
    toasts(g);
    expect(g.command({ type: 'ferryBoard' })).toBe(true);
    expect(toasts(g)).toContain('toast.ferry_board_cart');
    expect(st.coins).toBe(9 - ticket.fare);
    expect(f.cart).toBe(st.activeId);
    expect(f.led?.[st.activeId]).toEqual([h.id]);
    // the cart takes the fore deck; the led horse stands aft beside the seats, not inside the cart
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
    const along = (x: number, z: number) => (x - f.x) * fx + (z - f.z) * fz;
    expect(along(st.cart!.x, st.cart!.z)).toBeGreaterThan(1);
    expect(along(h.x, h.z)).toBeLessThan(0);
    expect(Math.hypot(h.x - st.cart!.x, h.z - st.cart!.z)).toBeGreaterThan(2);
    let arrived = false;
    for (let i = 0; i < 1500 && !arrived; i++) {
      g.tick(0.5);
      if (boatOf(st)) {
        const c = st.cart!;
        expect(Math.hypot(c.x - f.x, c.z - f.z)).toBeLessThan(3);
        expect(c.y).toBeCloseTo(g.waterLevel + FERRY.deckY, 5);
      } else arrived = true;
    }
    expect(arrived).toBe(true);
    const c = st.cart!;
    expect(c.hitchedHorseId).toBe(h.id);
    expect(c.cargo).toEqual({ stone: 4 });
    expect(g.heightAt(c.x, c.z)).toBeGreaterThan(g.waterLevel);
    expect(Math.hypot(c.x - B.shore.x, c.z - B.shore.z)).toBeLessThan(8);
    expect(g.heightAt(h.x, h.z)).toBeGreaterThan(g.waterLevel - 0.5); // the horse came ashore too
  });
});
