/**
 * WORLD WQ3 B2 — Lakeside dock, camp landing and the village ferry (shared/world/docks.ts), v1 and v2 worlds and a
 * two-member room: both piers exist (dry shore end, deep water end, far enough apart); the ferry keeps a pure timetable;
 * at a pier while it waits a member buys a ticket (1 coin to Lakeside) and rides across without swimming, and steps off
 * onto the other pier; boarding while it is away, with no coins or when full is refused; two members ride together.
 */
import { describe, expect, it } from 'vitest';
import { createGame } from '../shared/index.ts';
import { RoomSim } from '../server/world/room-sim.ts';
import type { GameState } from '../shared/types.ts';
import { FERRY, FERRY_ID, ferryAt, ferryEta } from '../shared/world/docks.ts';
import { boatOf } from '../shared/world/boats.ts';

type G = ReturnType<typeof createGame>;
const toasts = (g: G) => g.drainEvents().flatMap((e) => (e.type === 'toast' ? [e.key] : []));
describe('WQ3 B2 dock + ferry', () => {
  for (const worldV of [1, 2] as const) {
    it(`v${worldV}: two piers on the lake shore, far enough apart; the ferry shuttles between them on a timetable`, () => {
      const g = createGame({ seed: 5, worldV } as never);
      g.tick(0.5);
      const f = g.state.boats?.find((b) => b.id === FERRY_ID);
      expect(f).toBeTruthy();
      expect(f!.rower).toBe('npc');
      // the ferry is on the water and moves over a cycle
      const x0 = f!.x;
      let moved = 0;
      for (let i = 0; i < 1200; i++) {
        g.tick(0.5);
        moved = Math.max(moved, Math.abs(f!.x - x0));
        expect(g.waterLevel - g.heightAt(f!.x, f!.z)).toBeGreaterThan(0.5);
      }
      expect(moved).toBeGreaterThan(FERRY.minApart * 0.6);
    });
  }

  it('a member buys a ticket at the waiting ferry, rides across dry, steps off on the other pier; refusals', () => {
    const g = createGame({ seed: 5, worldV: 1 } as never);
    g.tick(0.5);
    const f = g.state.boats!.find((b) => b.id === FERRY_ID)!;
    // find the piers from the ferry's two waiting spots over one cycle
    const spots: { x: number; z: number; t: number }[] = [];
    let lastX = NaN;
    for (let i = 0; i < 1600 && spots.length < 2; i++) {
      g.tick(0.5);
      if (f.x === lastX && !spots.some((s) => Math.hypot(s.x - f.x, s.z - f.z) < 5)) spots.push({ x: f.x, z: f.z, t: g.state.simTime });
      lastX = f.x;
    }
    expect(spots).toHaveLength(2);
    expect(Math.hypot(spots[0]!.x - spots[1]!.x, spots[0]!.z - spots[1]!.z)).toBeGreaterThan(FERRY.minApart);
    // wait until it waits at spot A again, stand there
    const atSpot = (s: { x: number; z: number }) => Math.hypot(f.x - s.x, f.z - s.z) < 0.5;
    let guard = 0;
    while (!atSpot(spots[1]!) && guard++ < 2000) g.tick(0.5);
    const A = spots[1]!;
    const B = spots[0]!;
    const p = g.state.player.position;
    p.x = A.x + 3;
    p.z = A.z;
    g.state.coins = 0;
    toasts(g);
    expect(g.command({ type: 'ferryBoard' })).toBe(false);
    expect(toasts(g)).toContain('toast.ferry_coins');
    g.state.coins = 5;
    const lakeside = g.state.villages.find((v) => v.id === 'lakeside')!;
    const c0 = lakeside.stock.coins ?? 0;
    expect(g.command({ type: 'ferryBoard' })).toBe(true);
    expect(g.state.coins).toBe(4);
    expect((lakeside.stock.coins ?? 0) - c0).toBe(1);
    expect(boatOf(g.state)?.id).toBe(FERRY_ID);
    // ride: never swimming, carried along, then stepped off near B on dry ground
    let arrived = false;
    for (let i = 0; i < 1200 && !arrived; i++) {
      g.tick(0.5);
      if (boatOf(g.state)) {
        expect(g.state.player.swimming).toBe(false);
        expect(Math.hypot(p.x - f.x, p.z - f.z)).toBeLessThan(4);
      } else arrived = true;
    }
    expect(arrived).toBe(true);
    expect(toasts(g)).toContain('toast.ferry_arrived');
    expect(Math.hypot(p.x - B.x, p.z - B.z)).toBeLessThan(40);
    expect(g.heightAt(p.x, p.z)).toBeGreaterThan(g.waterLevel);
    // while the ferry is away: refused with the wait
    p.x = A.x + 3;
    p.z = A.z;
    g.tick(0.5);
    if (!atSpot(A)) {
      expect(g.command({ type: 'ferryBoard' })).toBe(false);
      expect(toasts(g)).toContain('toast.ferry_wait');
    }
  });

  it('two members ride together in a room', () => {
    const r = new RoomSim({ seed: 5, worldV: 1 } as never);
    r.join('dad', { profile: 'adult', char: 'hero' });
    r.join('kid', { profile: 'child', char: 'hero' } as never);
    const st = r.game.state;
    r.advance(0.5);
    const f = st.boats!.find((b) => b.id === FERRY_ID)!;
    let lastX = NaN;
    let dock: { x: number; z: number } | null = null;
    for (let i = 0; i < 2000 && !dock; i++) {
      r.advance(0.5);
      if (f.x === lastX) dock = { x: f.x, z: f.z };
      lastX = f.x;
    }
    expect(dock).toBeTruthy();
    const acc = (id: string) => (id === st.activeId ? st : (st.slices[id] as unknown as GameState));
    for (const id of ['dad', 'kid']) {
      acc(id).coins = 3;
      r.place(id, dock!.x + 2, dock!.z);
    }
    const ok = (who: string) => (r.command(who, { type: 'ferryBoard' } as never) as unknown as { ok: boolean }).ok;
    expect(ok('dad')).toBe(true);
    expect(ok('kid')).toBe(true);
    expect(f.riders).toEqual(['dad', 'kid']);
    for (let i = 0; i < 20; i++) r.advance(0.5);
    for (const id of ['dad', 'kid']) {
      const pp = acc(id).player.position;
      expect(Math.hypot(pp.x - f.x, pp.z - f.z)).toBeLessThan(3);
      expect(acc(id).player.swimming).toBe(false);
    }
  });
});

describe('WQ3 B2 ferry timetable', () => {
  it('ferryEta is 0 while docked, counts down otherwise and agrees with ferryAt', () => {
    const A = { id: 'lakeside' as const, shore: { x: 0, z: -10 }, moor: { x: 0, z: 0 }, yaw: 0 };
    const B = { id: 'landing' as const, shore: { x: 0, z: 110 }, moor: { x: 0, z: 100 }, yaw: 0 };
    const pp = [A, B];
    for (let t = 0; t < 400; t += 0.7) {
      for (const id of ['lakeside', 'landing'] as const) {
        const eta = ferryEta(pp, t, id);
        expect(ferryAt(pp, t).at === id).toBe(eta === 0);
        if (eta > 0) expect(ferryAt(pp, t + eta + 0.01).at).toBe(id);
      }
    }
  });
});
