/**
 * LEAD G-8a caravans: a loaded, hitched cart slows its hauler by load and road weather; empty carts, no cart, or a cart left behind never slow;
 * mud only off the road where roads exist; floor; real movement is slower in rain than in clear weather; nothing is saved or minted.
 */
import { describe, it, expect } from 'vitest';
import { RoomSim } from '../server/world/room-sim.ts';
import { CARAVAN_BULK, CARAVAN_FLOOR, CARAVAN_MUD, CARAVAN_WEATHER, caravanInfo, caravanSpeedMul } from '../shared/caravan.ts';
import { CART_CAPACITY } from '../shared/trade-route.ts';
import { hashJson } from '../shared/multi.ts';
import type { GameState } from '../shared/types.ts';

function room() {
  const r = new RoomSim({ seed: 11 });
  r.join('dad', { profile: 'adult', char: 'hero' });
  const s = r.game.state;
  const p = s.player.position;
  s.cart = { id: 'cart1', x: p.x + 1, y: p.y, z: p.z, yaw: 0, hitchedHorseId: 'h1', cargo: {} };
  return { r, s };
}
const load = (s: GameState, n: number) => (s.cart!.cargo = n ? { wood: n } : {});

describe('G-8a caravan slowdown', () => {
  it('an empty cart, no cart, an unhitched cart or a cart left far behind never slows', () => {
    const { s } = room();
    s.weather = 'storm';
    expect(caravanSpeedMul(s)).toBe(1); // empty
    load(s, 40);
    expect(caravanSpeedMul(s)).toBeLessThan(1);
    s.cart!.hitchedHorseId = null;
    expect(caravanSpeedMul(s)).toBe(1); // not hitched
    s.cart!.hitchedHorseId = 'h1';
    s.cart!.x += 200;
    expect(caravanSpeedMul(s)).toBe(1); // left behind
    s.cart = undefined as never;
    expect(caravanSpeedMul(s)).toBe(1);
  });
  it('load is linear (full cart -30 %), weather stacks, mud only off the road in rain, floor holds', () => {
    const { s } = room();
    s.weather = 'clear';
    load(s, CART_CAPACITY);
    expect(caravanInfo(s).mul).toBeCloseTo(1 - CARAVAN_BULK, 6);
    load(s, CART_CAPACITY / 2);
    expect(caravanInfo(s).loadMul).toBeCloseTo(1 - CARAVAN_BULK / 2, 6);
    load(s, CART_CAPACITY);
    s.weather = 'rain';
    expect(caravanInfo(s, 'dad', true).mul).toBeCloseTo(Math.max(CARAVAN_FLOOR, (1 - CARAVAN_BULK) * CARAVAN_WEATHER.rain), 6);
    expect(caravanInfo(s, 'dad', false).mud).toBe(true);
    expect(caravanInfo(s, 'dad', false).mul).toBeCloseTo(Math.max(CARAVAN_FLOOR, (1 - CARAVAN_BULK) * CARAVAN_WEATHER.rain * CARAVAN_MUD), 6);
    expect(caravanInfo(s, 'dad', undefined).mud).toBe(false); // v1: no road data, no mud rule
    s.weather = 'clear';
    expect(caravanInfo(s, 'dad', false).mud).toBe(false); // dry ground
    s.weather = 'storm';
    expect(caravanInfo(s, 'dad', false).mul).toBeGreaterThanOrEqual(CARAVAN_FLOOR);
  });
  it('real movement: the same walk covers less ground with a full cart in a storm than in clear weather, and nothing is persisted', () => {
    const run = (weather: GameState['weather'], n: number) => {
      const { r, s } = room();
      load(s, n);
      const x0 = s.player.position.x;
      const z0 = s.player.position.z;
      for (let i = 0; i < 40; i++) {
        s.weather = weather;
        r.game.command({ type: 'move', x: 0, z: 1 } as never);
        s.cart!.x = s.player.position.x + 1;
        s.cart!.z = s.player.position.z;
        r.game.playerTick(0.05);
      }
      return Math.hypot(s.player.position.x - x0, s.player.position.z - z0);
    };
    const free = run('clear', 0);
    const slow = run('storm', CART_CAPACITY);
    expect(free).toBeGreaterThan(1);
    expect(slow / free).toBeLessThan(0.7);
    expect(slow / free).toBeGreaterThan(CARAVAN_FLOOR - 0.15);
    const { s } = room();
    const h = hashJson(s as never);
    caravanInfo(s);
    expect(hashJson(s as never)).toBe(h); // read-only
  });
});
