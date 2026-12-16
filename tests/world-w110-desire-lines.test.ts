/**
 * WORLD W110 DESIRE-LINES — the wear grid (shared/world/desire-lines.ts): walking wears a line along the way (a little
 * wider than a walker), standing about and teleports do not, repeated passes go from untouched → worn grass → bare earth,
 * hooves wear harder, the wear greens over with play time (half-life), and the device store round-trips.
 */
import { describe, expect, it } from 'vitest';
import { DESIRE, WearGrid, walkersOf, wornLevel } from '../shared/world/desire-lines.ts';

const pass = (g: WearGrid, ax: number, az: number, bx: number, bz: number, k: number = DESIRE.footK): void => {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.6);
  for (let s = 0; s < n; s++) g.walk(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n, ax + ((bx - ax) * (s + 1)) / n, az + ((bz - az) * (s + 1)) / n, k);
};

describe('W110 desire lines', () => {
  it('passes wear a line: none → worn grass → bare earth; only along the way', () => {
    const g = new WearGrid(0, 0);
    pass(g, -40, 0.5, 40, 0.5);
    expect(g.level(0, 0.5)).toBe(0); // one walk leaves no line
    for (let k = 0; k < DESIRE.showFrom + 4; k++) pass(g, -40, 0.5, 40, 0.5);
    expect(g.level(0, 0.5)).toBeGreaterThan(0);
    expect(g.level(0, 0.5)).toBeLessThan(1);
    for (let k = 0; k < DESIRE.full * 1.4; k++) pass(g, -40, 0.5, 40, 0.5);
    expect(g.level(0, 0.5)).toBe(1);
    expect(g.level(0, 1.5)).toBeGreaterThan(0); // a walker's width spreads to the next cell
    expect(g.level(0, 3.5)).toBe(0); // not wider
    expect(g.level(0, 30)).toBe(0);
    expect(g.level(60, 0.5)).toBe(0); // only where they walked
    expect(g.data.reduce((m, v) => Math.max(m, v), 0)).toBeLessThanOrEqual(DESIRE.cap);
  });

  it('standing about, a teleport and the grid edge add nothing; hooves wear harder', () => {
    const g = new WearGrid(0, 0);
    expect(g.walk(0, 0, 0.1, 0)).toBe(0);
    expect(g.walk(0, 0, 50, 0)).toBe(0);
    expect(g.walk(DESIRE.half + 5, 0, DESIRE.half + 7, 0)).toBeGreaterThan(0); // counted metres, but off the grid
    expect(g.worn()).toBe(0);
    const a = new WearGrid(0, 0), b = new WearGrid(0, 0);
    for (let k = 0; k < 10; k++) { pass(a, 0, 0.5, 20, 0.5, DESIRE.footK); pass(b, 0, 0.5, 20, 0.5, DESIRE.hoofK); }
    expect(b.data[b.n * Math.floor(0.5 + DESIRE.half) + Math.floor(10 + DESIRE.half)]!).toBeGreaterThan(a.data[a.n * Math.floor(0.5 + DESIRE.half) + Math.floor(10 + DESIRE.half)]!);
  });

  it('greens over: the wear halves every half-life of play', () => {
    const g = new WearGrid(0, 0);
    for (let k = 0; k < 60; k++) pass(g, -10, 0.5, 10, 0.5);
    const i = g.n * Math.floor(0.5 + DESIRE.half) + Math.floor(DESIRE.half);
    const w0 = g.data[i]!;
    for (let t = 0; t < DESIRE.halfLifeS; t += 60) g.decay(60);
    expect(g.data[i]! / w0).toBeCloseTo(0.5, 2);
    for (let t = 0; t < DESIRE.halfLifeS * 12; t += 600) g.decay(600);
    expect(g.level(0, 0.5)).toBe(0);
    expect(wornLevel(0)).toBe(0);
    expect(wornLevel(DESIRE.full)).toBe(1);
  });

  it('device store round-trips (to 1/4 pass) and refuses another camp', () => {
    const g = new WearGrid(12, -7);
    for (let k = 0; k < 25; k++) pass(g, 0, 0, 30, 20);
    const s = g.serialize();
    expect(s.length).toBeLessThan(20_000);
    const h = WearGrid.deserialize(s, 12, -7)!;
    expect(h).not.toBeNull();
    for (let i = 0; i < g.data.length; i++) expect(Math.abs(h.data[i]! - g.data[i]!)).toBeLessThanOrEqual(0.125 + 1e-6);
    expect(WearGrid.deserialize(s, 40, -7)).toBeNull();
    expect(WearGrid.deserialize('junk', 12, -7)).toBeNull();
  });

  it('who treads: members on foot, every horse; a rider counts as the horse', () => {
    const st = {
      activeId: 'a',
      player: { position: { x: 1, z: 2 } },
      players: { a: { id: 'a', online: true }, b: { id: 'b', online: true }, c: { id: 'c', online: false } },
      slices: { b: { player: { position: { x: 5, z: 6 } } }, c: { player: { position: { x: 9, z: 9 } } } },
      horses: [{ id: 'h1', x: 3, z: 4, mounted: false }],
    };
    expect(walkersOf(st).map((w) => w.id).sort()).toEqual(['h:h1', 'p:a', 'p:b']);
    expect(walkersOf({ ...st, horses: [{ id: 'h1', x: 1, z: 2, mounted: true }] }).map((w) => w.id).sort()).toEqual(['h:h1', 'p:b']);
  });
});
