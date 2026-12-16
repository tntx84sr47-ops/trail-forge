/**
 * GFX-BEACONS art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * In the beacon's frame (+z toward the village), metres:
 * - beaconPlatformGeometry: the round dry-stone platform (BEACON.platform: r 2.3, 0.9 high, its walls running a little
 *   into the ground), flagstones on top, three steps up on the village side, the pole standing in the middle, the iron
 *   fire basket (a flaring cage of bars on a ring) at its top, a few charred billets in it.
 * - woodpileGeometry: the firewood kept ready: split logs stacked between two pairs of stakes (2 m long, 1.2 m high),
 *   a cover of turves and bark on top.
 * The watchman's shelter is GFX-SHIELINGS' hut, smaller.
 */
import * as THREE from 'three';
import { buf, done, tube } from './burns-art.ts';
import { box } from './riverworks-art.ts';
import { BEACON } from './beacons-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 71.9 + 13.7) * 43758.5453;
  return s - Math.floor(s);
};

const STONE = [0.25, 0.235, 0.2], STONE_D = [0.16, 0.15, 0.13], LICHEN = [0.2, 0.21, 0.13], FLAG = [0.22, 0.21, 0.19];
const WOOD = [0.2, 0.14, 0.08], WOOD_END = [0.33, 0.25, 0.14], IRON = [0.06, 0.06, 0.065], CHAR = [0.03, 0.025, 0.022];
const TURF = [0.07, 0.08, 0.035], BARK = [0.12, 0.09, 0.06];

const stone = (k: number): number[] => {
  const r = rnd(k * 3 + 1), v = 0.78 + 0.44 * rnd(k * 7 + 2);
  return (r < 0.15 ? LICHEN : r < 0.35 ? STONE_D.map((q) => q * 1.4) : STONE).map((q) => q * v);
};

/** The pole's top (m above the platform's foot): the basket's floor. */
export const BASKET_Y = BEACON.platform.h + BEACON.pole;

export function beaconPlatformGeometry(): THREE.BufferGeometry {
  const b = buf();
  const R = BEACON.platform.r, Hp = BEACON.platform.h, course = 0.3;
  // the drum: courses of stones round the ring, from 0.3 m below the ground
  let k = 0;
  for (let row = 0; row * course < Hp + 0.3; row++) {
    const y = -0.3 + row * course + course / 2;
    const n = 14, off = (row % 2) * 0.5;
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * Math.PI * 2, len = (2 * Math.PI * R) / n;
      box(b, [Math.sin(a) * (R - 0.25), y, Math.cos(a) * (R - 0.25)], [len * (0.92 + 0.08 * rnd(k)), course * (0.85 + 0.2 * rnd(k + 1)), 0.5], stone(k), k, a + Math.PI / 2, 0.3);
      k++;
    }
  }
  // the top: flagstones over the drum
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2, r = i % 2 ? R * 0.62 : R * 0.3;
    box(b, [Math.sin(a) * r, Hp + 0.04, Math.cos(a) * r], [0.95, 0.08, 0.8], FLAG.map((q) => q * (0.85 + 0.3 * rnd(i + 200))), 200 + i, a, 0.2);
  }
  box(b, [0, Hp + 0.02, 0], [R * 1.7, 0.06, R * 1.7], FLAG.map((q) => q * 0.8), 230, 0.4, 0.15);
  // three steps up on the village side (+z)
  for (let s = 0; s < 3; s++) box(b, [0, (Hp * (s + 0.5)) / 3, R + 0.75 - s * 0.32], [1.2, (Hp * (s + 1)) / 3, 0.36], stone(300 + s), 300 + s, 0, 0.2);
  // the pole: a stout trunk set in the middle, with iron bands
  tube(b, [0, Hp, 0], [0, BASKET_Y + 0.02, 0], 0.14, 0.11, 6, 3, (t) => WOOD.map((q) => q * (0.85 + 0.3 * t)), true);
  for (const y of [Hp + 0.5, BASKET_Y - 0.4]) tube(b, [0, y, 0], [0, y + 0.08, 0], 0.16, 0.16, 6, 1, () => IRON, false);
  // the basket: a ring at the bottom, eight bars flaring up and out, a ring at the top
  const r0 = 0.3, r1 = 0.62, h = 0.85, N = 8;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    tube(b, [Math.sin(a0) * r0, BASKET_Y, Math.cos(a0) * r0], [Math.sin(a0) * r1, BASKET_Y + h, Math.cos(a0) * r1], 0.025, 0.025, 3, 1, () => IRON, false);
    tube(b, [Math.sin(a0) * r0, BASKET_Y, Math.cos(a0) * r0], [Math.sin(a1) * r0, BASKET_Y, Math.cos(a1) * r0], 0.03, 0.03, 3, 1, () => IRON, false);
    tube(b, [Math.sin(a0) * r1, BASKET_Y + h, Math.cos(a0) * r1], [Math.sin(a1) * r1, BASKET_Y + h, Math.cos(a1) * r1], 0.03, 0.03, 3, 1, () => IRON, false);
  }
  // charred billets in it
  for (let i = 0; i < 7; i++) {
    const a = rnd(i + 400) * Math.PI * 2, r = 0.2 * rnd(i + 410), y = BASKET_Y + 0.15 + 0.4 * rnd(i + 420);
    const d = [Math.cos(a) * 0.3, 0.12, Math.sin(a) * 0.3];
    tube(b, [Math.sin(a) * r - d[0]!, y - d[1]!, Math.cos(a) * r - d[2]!], [Math.sin(a) * r + d[0]!, y + d[1]!, Math.cos(a) * r + d[2]!], 0.07, 0.06, 5, 1, () => CHAR, true);
  }
  return done(b);
}

export function woodpileGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = 2, Hh = 1.2;
  // stakes at both ends
  for (const x of [-L / 2 - 0.08, L / 2 + 0.08]) for (const z of [-0.35, 0.35]) tube(b, [x, -0.2, z], [x * 1.02, Hh + 0.15, z], 0.045, 0.04, 4, 1, () => WOOD, false);
  // split logs in rows, their ends showing pale on both faces
  let k = 0;
  for (let row = 0; row < 8; row++) {
    const y = 0.08 + row * 0.145;
    for (let i = 0; i < 12; i++) {
      const x = -L / 2 + 0.09 + (i * (L - 0.18)) / 11 + (rnd(k) - 0.5) * 0.04;
      const r = 0.065 + 0.02 * rnd(k + 1);
      tube(b, [x, y + (rnd(k + 2) - 0.5) * 0.03, -0.34], [x, y + (rnd(k + 3) - 0.5) * 0.03, 0.34], r, r, 5, 4, (t) => (t < 0.01 || t > 0.99 ? WOOD_END : WOOD), true);
      k++;
    }
  }
  // the cover: turves over bark slabs, hanging a hand over the sides
  box(b, [0, Hh + 0.06, 0], [L + 0.4, 0.06, 1.0], BARK, 500, 0, 0.3);
  box(b, [0, Hh + 0.14, 0], [L + 0.2, 0.12, 0.9], TURF, 501, 0.02, 0.4);
  return done(b);
}
