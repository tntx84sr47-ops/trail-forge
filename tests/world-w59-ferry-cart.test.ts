/**
 * WORLD W59 (S-94ec81a) — the family cart on the ferry: ride the horse that tows the cart onto the waiting ferry and
 * the cart comes aboard (fore deck, FERRY.cartRoom horse places, FERRY.cartFare more), crosses on the deck (never in
 * the lake) and rolls ashore at the other pier still hitched; the tow carries on from there.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { FERRY, FERRY_ID, cartComes, ferryFare, ferryTicket } from '../shared/world/docks.ts';
import { boatOf } from '../shared/world/boats.ts';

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

/** On horseback at pier A with the family cart hitched to that horse, the cart a few metres behind. */
function withCart(g: G, A: { shore: { x: number; z: number } }) {
  const st = g.state;
  const p = st.player.position;
  p.x = A.shore.x;
  p.z = A.shore.z;
  const h = st.horses.find((q) => q.tamed)!;
  h.x = p.x;
  h.z = p.z;
  h.mounted = true;
  st.player.mounted = true;
  st.cart = { id: 'cartW59', x: p.x + 3, y: g.heightAt(p.x + 3, p.z), z: p.z, yaw: 0, hitchedHorseId: h.id, cargo: { wood: 5 } };
  return h;
}

describe('W59 the cart on the ferry', () => {
  it('the cart comes only when you ride its horse and it is close; on foot or unhitched it does not', () => {
    const { g, A } = atWaitingFerry();
    withCart(g, A);
    expect(cartComes(g.state)).toBe(true);
    g.state.cart!.x += FERRY.cartReach + 2;
    expect(cartComes(g.state)).toBe(false);
    g.state.cart!.x -= FERRY.cartReach + 2;
    g.state.cart!.hitchedHorseId = null;
    expect(cartComes(g.state)).toBe(false);
  });

  it('boards with the cart (fare + cartFare), the cart rides on the deck, rolls ashore at the other pier still hitched, cargo kept', () => {
    const { g, f, A, B } = atWaitingFerry();
    const h = withCart(g, A);
    const st = g.state;
    st.coins = 9;
    const ticket = ferryTicket(st); // what the pier chip shows
    expect(ticket).toEqual({ horses: 1, cart: true, fare: ferryFare(1) + FERRY.cartFare });
    toasts(g);
    expect(g.command({ type: 'ferryBoard' })).toBe(true);
    expect(toasts(g)).toContain('toast.ferry_board_cart');
    expect(9 - st.coins).toBe(ticket.fare);
    expect(st.coins).toBe(9 - ferryFare(1) - FERRY.cartFare);
    expect(f.cart).toBe(st.activeId);
    let arrived = false;
    for (let i = 0; i < 1500 && !arrived; i++) {
      g.tick(0.5);
      if (boatOf(st)) {
        const c = st.cart!;
        expect(Math.hypot(c.x - f.x, c.z - f.z)).toBeLessThan(3); // on the deck
        expect(c.y).toBeCloseTo(g.waterLevel + FERRY.deckY, 5);
      } else arrived = true;
    }
    expect(arrived).toBe(true);
    expect(f.cart).toBeUndefined();
    const c = st.cart!;
    expect(c.hitchedHorseId).toBe(h.id);
    expect(c.cargo).toEqual({ wood: 5 });
    expect(g.heightAt(c.x, c.z)).toBeGreaterThan(g.waterLevel); // ashore, never in the lake
    expect(Math.hypot(c.x - B.shore.x, c.z - B.shore.z)).toBeLessThan(8);
    // ride on: the tow takes the cart along behind the horse
    for (let i = 0; i < 40; i++) {
      h.x += Math.sin(h.yaw) * 0.3;
      h.z += Math.cos(h.yaw) * 0.3;
      st.player.position.x = h.x;
      st.player.position.z = h.z;
      g.tick(0.1);
    }
    expect(Math.hypot(st.cart!.x - h.x, st.cart!.z - h.z)).toBeLessThan(5);
  });

  it('the cart takes FERRY.cartRoom places: with another horse aboard there is no room, the fare is not taken', () => {
    const { g, f, A } = atWaitingFerry();
    withCart(g, A);
    f.riders = ['other'];
    f.horses = ['other'];
    g.state.coins = 9;
    toasts(g);
    expect(g.command({ type: 'ferryBoard' })).toBe(false);
    expect(toasts(g)).toContain('toast.ferry_full_horse');
    expect(g.state.coins).toBe(9);
    expect(f.cart).toBeUndefined();
  });
});
