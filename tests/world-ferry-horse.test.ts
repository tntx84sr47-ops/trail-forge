/**
 * WORLD W6a — your horse on the ferry (shared/world/docks.ts): riding up to the waiting ferry you buy a ticket for you
 * and the horse (FERRY.fare + FERRY.horseFare, to Lakeside), cross in the saddle with the horse carried along (never
 * swimming), and ride off at the other pier still mounted; only FERRY.horses horses a crossing; on foot the fare is
 * unchanged. W6b: the horses on your rope board with you (a fare each), stand on the deck all the way (no wading into
 * the lake, no slipping the rope) and step ashore at the other pier still on your rope.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { FERRY, FERRY_ID, ferryFare } from '../shared/world/docks.ts';
import { boatOf } from '../shared/world/boats.ts';
import { leadOf } from '../shared/world/horse-lead.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));

function atWaitingFerry() {
  const g = createGame({ seed: 5, worldV: 1 } as never);
  g.tick(0.5);
  const f = g.state.boats!.find((b) => b.id === FERRY_ID)!;
  const pp = f.piers!;
  // wait until it waits at the first pier
  let guard = 0;
  while (Math.hypot(f.x - pp[0]!.moor.x, f.z - pp[0]!.moor.z) > 0.5 && guard++ < 3000) g.tick(0.5);
  g.tick(0.5); // just after it arrived: the whole wait ahead
  return { g, f, A: pp[0]!, B: pp[1]! };
}

function mount(g: G) {
  const h = g.state.horses.find((q) => q.tamed)!;
  const p = g.state.player.position;
  h.x = p.x;
  h.z = p.z;
  h.mounted = true;
  g.state.player.mounted = true;
  return h;
}

describe('W6a horse on the ferry', () => {
  it('fares: on foot unchanged, with a horse one more', () => {
    expect(ferryFare(0)).toBe(FERRY.fare);
    expect(ferryFare(1)).toBe(FERRY.fare + FERRY.horseFare);
    expect(ferryFare(3)).toBe(FERRY.fare + 3 * FERRY.horseFare);
  });

  it('ride aboard, cross in the saddle with the horse carried, ride off at the other pier', () => {
    const { g, f, A, B } = atWaitingFerry();
    const p = g.state.player.position;
    p.x = A.shore.x;
    p.z = A.shore.z;
    const h = mount(g);
    g.state.coins = 5;
    const lakeside = g.state.villages.find((v) => v.id === 'lakeside')!;
    const c0 = lakeside.stock.coins ?? 0;
    toasts(g);
    expect(g.command({ type: 'ferryBoard' })).toBe(true);
    expect(toasts(g)).toContain('toast.ferry_board_horse');
    expect(g.state.coins).toBe(5 - ferryFare(1));
    expect((lakeside.stock.coins ?? 0) - c0).toBe(ferryFare(1));
    expect(f.horses).toEqual([g.state.activeId]);
    let arrived = false;
    for (let i = 0; i < 1500 && !arrived; i++) {
      g.tick(0.5);
      if (boatOf(g.state)) {
        expect(g.state.player.swimming).toBe(false);
        expect(g.state.player.mounted).toBe(true);
        expect(Math.hypot(h.x - f.x, h.z - f.z)).toBeLessThan(4); // the horse is on the ferry
        expect(h.y).toBeCloseTo(g.waterLevel + FERRY.deckY, 5); // standing on the deck, not on the lake bottom
      } else arrived = true;
    }
    expect(arrived).toBe(true);
    expect(toasts(g)).toContain('toast.ferry_arrived');
    expect(g.state.player.mounted).toBe(true);
    g.tick(0.1);
    expect(Math.hypot(p.x - B.shore.x, p.z - B.shore.z)).toBeLessThan(2);
    expect(Math.hypot(h.x - p.x, h.z - p.z)).toBeLessThan(2);
    expect(g.heightAt(h.x, h.z)).toBeGreaterThan(g.waterLevel);
    expect(f.horses).toEqual([]);
  });

  it('FERRY.horses a crossing: a rider on horseback is refused when the deck is full of horses, on foot still fits', () => {
    const { g, f, A } = atWaitingFerry();
    const p = g.state.player.position;
    p.x = A.shore.x;
    p.z = A.shore.z;
    g.state.coins = 9;
    // another member already rode aboard with a horse
    f.riders = ['other'];
    f.horses = ['other'];
    f.led = { other: Array.from({ length: FERRY.horses - 1 }, (_, i) => `led${i}`) };
    mount(g);
    toasts(g);
    expect(g.command({ type: 'ferryBoard' })).toBe(false);
    expect(toasts(g)).toContain('toast.ferry_full_horse');
    expect(g.state.coins).toBe(9);
    g.state.player.mounted = false;
    for (const h of g.state.horses) h.mounted = false;
    expect(g.command({ type: 'ferryBoard' })).toBe(true);
    expect(g.state.coins).toBe(9 - FERRY.fare);
  });

  it('W6b: the led string boards with you, stands on the deck, steps ashore still on the rope', () => {
    const { g, f, A, B } = atWaitingFerry();
    const st = g.state;
    const p = st.player.position;
    p.x = A.shore.x;
    p.z = A.shore.z;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    // two own horses on the rope (as the H5a tests do)
    const two = st.horses.filter((q) => !q.tamed).slice(0, 2);
    for (const [i, h] of two.entries()) {
      h.tamed = true;
      Object.assign(st.horseLife!.ids[h.id]!, { owner: st.activeId, herd: null, born: -60, stable: null });
      h.x = p.x + 1 + i;
      h.z = p.z + 1;
      expect(g.command({ type: 'horseLead', horse: h.id, on: true })).not.toBe(false);
    }
    expect(leadOf(st)).toHaveLength(2);
    st.coins = 9;
    toasts(g);
    expect(g.command({ type: 'ferryBoard' })).toBe(true);
    expect(toasts(g)).toContain('toast.ferry_board_horses');
    expect(st.coins).toBe(9 - ferryFare(2));
    let arrived = false, slipped = false;
    for (let i = 0; i < 1500 && !arrived; i++) {
      g.tick(0.5);
      const ev = toasts(g);
      if (ev.includes('toast.horse_lead_slip')) slipped = true;
      if (boatOf(st)) {
        for (const h of two) {
          expect(Math.hypot(h.x - f.x, h.z - f.z)).toBeLessThan(5);
          expect(h.y).toBeCloseTo(g.waterLevel + FERRY.deckY, 5);
        }
      } else arrived = true;
    }
    expect(arrived).toBe(true);
    expect(slipped).toBe(false);
    for (let i = 0; i < 4; i++) g.tick(0.25);
    expect(leadOf(st)).toEqual(two.map((h) => h.id));
    for (const h of two) {
      expect(Math.hypot(h.x - B.shore.x, h.z - B.shore.z)).toBeLessThan(12);
      expect(g.heightAt(h.x, h.z)).toBeGreaterThan(g.waterLevel);
    }
    expect(f.led?.[st.activeId]).toBeUndefined();
  });
});
