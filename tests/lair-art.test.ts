// LAIR-ART (COMBAT): the landmark layout of each open-world boss lair (pure, shared/combat/lair-art-model.ts).
import { describe, expect, test } from 'vitest';
import { createGame } from '../shared/create-game.ts';
import { allLairs } from '../shared/combat/lair-marks.ts';
import { BURST_N, BURST_SEC, IDLE_N, LAIR_FX, RIM_IN, RIM_OUT, flowerGrow, lairArt, lairBurstAt, lairFxAt, lairIdleAt, lairNight, mistOpacity } from '../shared/combat/lair-art-model.ts';

const KINDS: Record<string, string> = {
  boss_breakwood: 'log',
  boss_murk_guardian: 'stone',
  boss_squall: 'deadtree',
  boss_white_elk: 'cairn',
  boss_lost_lights_turtle: 'shell',
};

describe('LAIR-ART layout', () => {
  const g = createGame({ seed: 7, worldV: 2 } as never);
  const lairs = allLairs(g.state);

  test('each of the 5 lairs has its own landmark kind', () => {
    expect(lairs).toHaveLength(5);
    for (const l of lairs) expect(lairArt(l).props.some((p) => p.k === KINDS[l.id])).toBe(true);
  });

  test('everything stands on the rim: the fight floor stays clear', () => {
    for (const l of lairs) {
      const a = lairArt(l);
      for (const p of a.props) {
        const d = Math.hypot(p.x - l.x, p.z - l.z) / l.radius;
        expect(d, `${l.id} ${p.k}`).toBeGreaterThanOrEqual(RIM_IN - 0.1);
        expect(d, `${l.id} ${p.k}`).toBeLessThanOrEqual(RIM_OUT + 0.01);
      }
      expect(a.props.length).toBeGreaterThanOrEqual(8);
      expect(a.props.length).toBeLessThanOrEqual(24);
    }
  });

  test('deterministic (same on every device and after reloads), flowers around the heart', () => {
    for (const l of lairs) {
      expect(lairArt(l)).toEqual(lairArt({ ...l }));
      const a = lairArt(l);
      expect(a.flowers.length).toBeGreaterThan(10);
      for (const f of a.flowers) expect(Math.hypot(f.x - a.heart.x, f.z - a.heart.z)).toBeLessThan(6);
    }
  });

  test('Squall trees and Breakwood trunks follow one wind / fall direction', () => {
    for (const [id, k] of [['boss_squall', 'deadtree'], ['boss_breakwood', 'log']] as const) {
      const yaws = lairArt(lairs.find((l) => l.id === id)!).props.filter((p) => p.k === k).map((p) => p.yaw);
      const spread = Math.max(...yaws) - Math.min(...yaws);
      expect(spread, id).toBeLessThan(0.6);
    }
  });

  test('LAIR-ART-2: awake motion is a closed form of time, stays near its lair, every lair has one', () => {
    for (const l of lairs) {
      const a = lairArt(l);
      const fx = LAIR_FX[l.id]!;
      expect(fx, l.id).toBeTruthy();
      for (const t of [0, 3.7, 61.2, 1234.5]) {
        for (let i = 0; i < fx.n; i += 7) {
          const q = lairFxAt(a, i, t);
          expect(q).toEqual(lairFxAt(a, i, t));
          expect(Math.hypot(q.x - a.centre.x, q.z - a.centre.z), `${l.id} #${i}`).toBeLessThan(a.radius * 1.6);
          expect(q.y).toBeGreaterThanOrEqual(-0.1);
          expect(q.y).toBeLessThan(10);
          expect(q.b).toBeGreaterThanOrEqual(0);
          expect(q.b).toBeLessThanOrEqual(1.0001);
        }
      }
      // it moves
      const p0 = lairFxAt(a, 3, 10);
      const p1 = lairFxAt(a, 3, 11);
      expect(Math.hypot(p1.x - p0.x, p1.y - p0.y, p1.z - p0.z), l.id).toBeGreaterThan(0.001);
    }
  });

  test('LAIR-ART-3: the Squall column leans downwind (+x) and spins faster in a strong wind', () => {
    const a = lairArt(lairs.find((l) => l.id === 'boss_squall')!);
    let calm = 0;
    let windy = 0;
    for (let i = 0; i < 140; i++) {
      calm += lairFxAt(a, i, 5, 0).x - a.heart.x;
      windy += lairFxAt(a, i, 5, 0.8).x - a.heart.x;
    }
    expect(windy / 140 - calm / 140).toBeGreaterThan(2);
    // other lairs ignore the wind
    const e = lairArt(lairs.find((l) => l.id === 'boss_white_elk')!);
    expect(lairFxAt(e, 4, 9, 0.8)).toEqual(lairFxAt(e, 4, 9, 0));
  });

  test('LAIR-ART-3: Murk mist — thicker in fog, lingers in fog asleep, none asleep in clear weather', () => {
    expect(mistOpacity('fog', true)).toBeGreaterThan(mistOpacity('clear', true));
    expect(mistOpacity('fog', false)).toBeGreaterThan(0);
    expect(mistOpacity('clear', false)).toBe(0);
    expect(mistOpacity('rain', false)).toBe(0);
  });

  test('LAIR-ART-3: the finish burst rises (gentle) or settles (Hardcore), fades out by BURST_SEC', () => {
    const a = lairArt(lairs[0]!);
    for (const g of [true, false]) {
      for (let i = 0; i < BURST_N; i += 5) {
        for (const age of [0.2, 1, 2.5, 3.9]) {
          const q = lairBurstAt(a, i, age, g);
          expect(q.y).toBeGreaterThan(0);
          expect(q.y).toBeLessThan(8);
          expect(Math.hypot(q.x - a.heart.x, q.z - a.heart.z)).toBeLessThan(11);
          expect(q.b).toBeGreaterThanOrEqual(0);
          expect(q.b).toBeLessThanOrEqual(1);
        }
        expect(lairBurstAt(a, i, BURST_SEC, g).b).toBe(0);
      }
    }
    const up = (age: number) => lairBurstAt(a, 3, age, true).y;
    expect(up(3)).toBeGreaterThan(up(0.3));
    const down = (age: number) => lairBurstAt(a, 3, age, false).y;
    expect(down(3.8)).toBeLessThan(down(1.2));
  });

  test('LAIR-ART-4: wet Breakwood leaves fall faster, straighter and darker', () => {
    const a = lairArt(lairs.find((l) => l.id === 'boss_breakwood')!);
    let dry = 0;
    let wet = 0;
    for (let i = 0; i < 90; i++) {
      dry += Math.abs(lairFxAt(a, i, 20.05, 0, false).y - lairFxAt(a, i, 20, 0, false).y);
      wet += Math.abs(lairFxAt(a, i, 20.05, 0, true).y - lairFxAt(a, i, 20, 0, true).y);
      expect(lairFxAt(a, i, 7, 0, true).b).toBeLessThanOrEqual(0.55 + 1e-9);
    }
    expect(wet).toBeGreaterThan(dry * 1.5);
    // the wet flag only touches the leaves
    const e = lairArt(lairs.find((l) => l.id === 'boss_white_elk')!);
    expect(lairFxAt(e, 2, 3, 0, true)).toEqual(lairFxAt(e, 2, 3, 0, false));
  });

  test('LAIR-ART-4: a calmed lair at night — idle points near the heart, blinking 0..1', () => {
    expect(lairNight(0.1)).toBe(true);
    expect(lairNight(0.5)).toBe(false);
    expect(lairNight(0.9)).toBe(true);
    const a = lairArt(lairs[2]!);
    let lit = 0;
    for (let i = 0; i < IDLE_N; i++) {
      for (const t of [0, 2.3, 50]) {
        const q = lairIdleAt(a, i, t);
        expect(Math.hypot(q.x - a.heart.x, q.z - a.heart.z)).toBeLessThan(9.5);
        expect(q.y).toBeGreaterThan(0);
        expect(q.b).toBeGreaterThanOrEqual(0);
        expect(q.b).toBeLessThanOrEqual(1);
        if (q.b > 0) lit++;
      }
    }
    expect(lit).toBeGreaterThan(0);
    expect(lit).toBeLessThan(IDLE_N * 3); // they blink: not all lit at once
  });

  test('LAIR-ART-4: flowers grow in through the burst, staggered, and are fully grown after it', () => {
    expect(flowerGrow(0, 0)).toBe(0);
    expect(flowerGrow(BURST_SEC, 0.9)).toBe(1);
    expect(flowerGrow(Infinity, 0.5)).toBe(1);
    expect(flowerGrow(BURST_SEC * 0.5, 0)).toBeGreaterThan(flowerGrow(BURST_SEC * 0.5, 1));
    let last = -1;
    for (let k = 0; k <= 20; k++) {
      const g = flowerGrow((BURST_SEC * k) / 20, 0.4);
      expect(g).toBeGreaterThanOrEqual(last);
      last = g;
    }
    expect(flowerGrow(BURST_SEC * 0.999, 1)).toBeGreaterThan(0.9);
  });
});
