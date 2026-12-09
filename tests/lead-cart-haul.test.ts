import { describe, it, expect } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { cartHaulMul, haulSlowReason, loadTowMul, WEATHER_TOW_MUL, FULL_LOAD_MUL, HAUL_FLOOR } from '../shared/cart-haul.ts';
import { CART_CAPACITY } from '../shared/trade-route.ts';

function rig(cargo: number, weather: 'clear' | 'rain' | 'storm' | 'fog') {
  const g = createGame({ seed: 5, mapId: 'moontrail' } as never);
  const st = g.state;
  const h = st.horses[0]!;
  st.cart = { id: 'c1', x: 0, y: 0, z: 0, yaw: 0, hitchedHorseId: h.id, cargo: cargo ? { wood: cargo } : {} };
  st.weather = weather;
  return { st, h };
}

describe('G-8a cart haul speed', () => {
  it('no cart, another horse, or nobody riding: no change', () => {
    const { st, h } = rig(CART_CAPACITY, 'storm');
    expect(cartHaulMul(st, null)).toBe(1);
    expect(cartHaulMul(st, { id: 'other' })).toBe(1);
    st.cart = null as never;
    expect(cartHaulMul(st, h)).toBe(1);
  });
  it('empty cart in clear weather is free; load and weather each slow it and stack', () => {
    expect(cartHaulMul(rig(0, 'clear').st, rig(0, 'clear').h)).toBe(1);
    const a = rig(0, 'storm');
    expect(cartHaulMul(a.st, a.h)).toBeCloseTo(WEATHER_TOW_MUL.storm, 5);
    const b = rig(CART_CAPACITY, 'clear');
    expect(cartHaulMul(b.st, b.h)).toBeCloseTo(FULL_LOAD_MUL, 5);
    const c = rig(CART_CAPACITY, 'rain');
    expect(cartHaulMul(c.st, c.h)).toBeCloseTo(WEATHER_TOW_MUL.rain * FULL_LOAD_MUL, 5);
    expect(loadTowMul(CART_CAPACITY / 2)).toBeCloseTo((1 + FULL_LOAD_MUL) / 2, 5);
  });
  it('a full cart in a storm is the slowest case and never drops below the floor', () => {
    const { st, h } = rig(CART_CAPACITY * 3, 'storm');
    expect(cartHaulMul(st, h)).toBeGreaterThanOrEqual(HAUL_FLOOR);
    expect(cartHaulMul(st, h)).toBeLessThan(0.7);
  });
  it('slow reason names the bigger cause, and stays null when the haul is not slowed', () => {
    expect(haulSlowReason(rig(0, 'clear').st, rig(0, 'clear').h)).toBeNull();
    const a = rig(2, 'storm');
    expect(haulSlowReason(a.st, a.h)).toBe('storm');
    const b = rig(CART_CAPACITY, 'clear');
    expect(haulSlowReason(b.st, b.h)).toBe('load');
  });
  it('in the game: the same ride is shorter with a full cart in a storm than with an empty one in clear weather', () => {
    const ride = (cargo: number, weather: 'clear' | 'storm') => {
      const g = createGame({ seed: 5, mapId: 'moontrail' } as never);
      const st = g.state;
      const h = st.horses.find((x) => x.tamed) ?? st.horses[0]!;
      h.tamed = true;
      st.player.position.y = g.heightAt(st.player.position.x, st.player.position.z) + 1;
      h.x = st.player.position.x;
      h.z = st.player.position.z;
      g.command({ type: 'mount' } as never);
      st.cart = { id: 'c1', x: h.x - 3, y: 0, z: h.z, yaw: 0, hitchedHorseId: h.id, cargo: cargo ? { wood: cargo } : {} };
      st.weather = weather;
      const x0 = st.player.position.x, z0 = st.player.position.z;
      for (let i = 0; i < 60; i++) { g.command({ type: 'move', x: 0, z: 1 } as never); g.tick(1 / 30); st.weather = weather; }
      return Math.hypot(st.player.position.x - x0, st.player.position.z - z0);
    };
    const free = ride(0, 'clear');
    const heavy = ride(CART_CAPACITY, 'storm');
    expect(st0(free)).toBeGreaterThan(1);
    expect(heavy).toBeLessThan(free * 0.8);
    expect(heavy).toBeGreaterThan(free * 0.4);
  });
});
const st0 = (n: number) => n;
