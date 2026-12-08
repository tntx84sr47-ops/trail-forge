import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { gearOn, gearOff, gearTick, gearSpeedMul, wornOf, horseSheet, restoreHorseGear } from '../shared/horse-gear-play.ts';
import type { GameEvent } from '../shared/types.ts';

// HORSE-2 stage 2 (LEAD-2, owner 2026-12-07): craftable horse gear that goes on, comes off, wears and changes the horse.
function setup() {
  const g = createGame({ seed: 11 });
  const h = g.state.horses[0]!;
  h.tamed = true; (h as { summoned?: boolean }).summoned = true;
  const p = g.state.player.position; h.x = p.x + 1.5; h.z = p.z; h.y = p.y;
  return { g, h };
}

describe('HORSE-2 gear on the horse', () => {
  it('puts the exact bag row on, swaps, and takes it back off — nothing created or lost', () => {
    const { g, h } = setup();
    const ev: GameEvent[] = [];
    g.state.inventory.push({ id: 'iron_shoes' as never, qty: 1, g: 2, dur: 100, uid: 'u1' }, { id: 'studded_shoes' as never, qty: 1, g: 0, dur: 50, uid: 'u2' });
    expect(gearOn(g.state, 'iron_shoes', 'u1', ev)).toBe(true);
    expect(g.state.inventory.some((r) => r.uid === 'u1')).toBe(false);
    expect(wornOf(h).horseshoes).toMatchObject({ id: 'iron_shoes', grade: 2, uid: 'u1' });
    expect(gearOn(g.state, 'studded_shoes', 'u2', ev)).toBe(true); // swap
    expect(g.state.inventory.some((r) => r.uid === 'u1')).toBe(true);
    expect(gearOff(g.state, 'horseshoes', ev)).toBe(true);
    expect(g.state.inventory.filter((r) => r.uid === 'u1' || r.uid === 'u2').length).toBe(2);
  });
  it('refuses when no horse is in reach', () => {
    const { g, h } = setup();
    h.x += 50;
    g.state.inventory.push({ id: 'plume' as never, qty: 1 });
    const ev: GameEvent[] = [];
    expect(gearOn(g.state, 'plume', undefined, ev)).toBe(false);
    expect(ev.some((e) => (e as { key?: string }).key === 'toast.tack_near')).toBe(true);
  });
  it('shoes make the horse faster; barding a bit slower; broken gives nothing', () => {
    const { g, h } = setup();
    const ev: GameEvent[] = [];
    expect(gearSpeedMul(h)).toBe(1);
    g.state.inventory.push({ id: 'iron_shoes' as never, qty: 1, g: 0, dur: 160, uid: 's1' });
    gearOn(g.state, 'iron_shoes', 's1', ev);
    expect(gearSpeedMul(h)).toBeCloseTo(1.06, 5);
    (h as unknown as { gear: Record<string, { dur: number }> }).gear.horseshoes!.dur = 0;
    expect(gearSpeedMul(h)).toBe(1);
    g.state.inventory.push({ id: 'quilted_barding' as never, qty: 1, g: 0, dur: 150, uid: 'b1' });
    gearOn(g.state, 'quilted_barding', 'b1', ev);
    expect(gearSpeedMul(h)).toBeLessThan(1);
    expect(horseSheet(h).withGear.courage).toBeGreaterThan(horseSheet(h).bare.courage);
  });
  it('wears by distance ridden, never below 0, teleports do not count', () => {
    const { g, h } = setup();
    const ev: GameEvent[] = [];
    g.state.inventory.push({ id: 'iron_shoes' as never, qty: 1, g: 0, dur: 5, uid: 'w1' });
    gearOn(g.state, 'iron_shoes', 'w1', ev);
    g.state.player.mounted = true; h.mounted = true;
    gearTick(g.state, ev);
    for (let i = 0; i < 20; i++) { h.x += 10; gearTick(g.state, ev); }
    const r = (h as unknown as { gear: Record<string, { dur: number }> }).gear.horseshoes!;
    expect(r.dur).toBe(0);
    h.x += 500; gearTick(g.state, ev);
    expect(r.dur).toBe(0);
  });
  it('gear on the horse survives a save and load', () => {
    const { g, h } = setup();
    g.state.inventory.push({ id: 'leather_bridle' as never, qty: 1, g: 3, dur: 77, uid: 'k1' });
    gearOn(g.state, 'leather_bridle', 'k1', []);
    const blob = JSON.parse(JSON.stringify(g.state.horses));
    const g2 = createGame({ seed: 11 });
    restoreHorseGear(g2.state, blob);
    expect(wornOf(g2.state.horses.find((x) => x.id === h.id)).bridle).toMatchObject({ id: 'leather_bridle', grade: 3, cond: 77 });
  });
});
