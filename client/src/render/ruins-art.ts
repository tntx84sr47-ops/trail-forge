/**
 * GFX-RUINS art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * In the ruin's frame (+z down the slope, the door's side), metres:
 * - steadingGeometry(v): the roofless cottage (RUIN.cottage: 7.2 × 4.6 m, rubble walls 0.6 thick laid in courses,
 *   the long walls tumbled unevenly below the old eaves, one gable standing to its point and the other broken, a door
 *   gap and a window gap in the front wall, a fallen roof-beam inside, nettles in the room and an elder grown up in
 *   the back corner above the walls), the tumbled stones lying round its foot, and the kale-yard (RUIN.yard, +x): a
 *   low ruined dry-stone wall with gaps. Two variants (v 0–1): which gable fell, how far the walls are down.
 * - towerGeometry(v): the stump of a round keep (RUIN.keep: r 3.6, walls 1.1 thick) in courses, its top broken jagged
 *   (RUIN.keep.top at its highest, low on the far side), a doorway toward +z, slit windows, ivy up the −x side, the
 *   fallen stones heaped round its foot. Two variants.
 */
import * as THREE from 'three';
import { buf, done, leaf, tube, type Buf } from './burns-art.ts';
import { box } from './riverworks-art.ts';
import { chunk } from './quarry-art.ts';
import { RUIN } from './ruins-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 53.7 + 91.3) * 43758.5453;
  return s - Math.floor(s);
};

const STONE = [0.23, 0.215, 0.185], STONE_D = [0.13, 0.125, 0.11], LICHEN = [0.21, 0.22, 0.14], MOSSY = [0.1, 0.13, 0.05];
const BEAM = [0.1, 0.085, 0.07], NETTLE = [0.05, 0.1, 0.025], NETTLE_L = [0.08, 0.14, 0.035], ELDER = [0.07, 0.12, 0.035];
const BARK = [0.13, 0.11, 0.08], IVY = [0.06, 0.13, 0.03], IVY_L = [0.1, 0.19, 0.045], BLOOM = [0.42, 0.4, 0.3];

const stone = (k: number, y = 1): number[] => {
  const r = rnd(k * 3 + 1), v = 0.78 + 0.44 * rnd(k * 7 + 2);
  const c = r < 0.12 ? LICHEN : r < 0.3 ? STONE_D.map((q) => q * 1.35) : STONE;
  // the lowest courses greened by the turf
  return (y < 0.35 && rnd(k + 5) < 0.5 ? MOSSY : c).map((q) => q * v);
};

const COURSE = 0.34;

/**
 * Lays a wall from (x0, z0) to (x1, z1) in courses, up to `top(s)` m at s (0..len) along it, leaving `gaps`
 * ([s0, s1, bottom, top] in m) open; returns the stones laid.
 */
function wall(b: Buf, x0: number, z0: number, x1: number, z1: number, thick: number, top: (s: number) => number, gaps: readonly number[][], k0: number): number {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  const yaw = Math.atan2(-uz, ux);
  let k = k0;
  for (let row = 0; ; row++) {
    const y = -0.2 + row * COURSE;
    let any = false;
    let s = (row % 2) * 0.35 - 0.1 * rnd(k);
    while (s < len) {
      const l = 0.35 + 0.65 * rnd(k * 5 + 3) ** 1.4;
      const m = Math.min(len, s + l / 2), sm = Math.max(0, m);
      const t = top(sm);
      if (y + COURSE * 0.5 < t && !gaps.some((g) => sm > g[0]! && sm < g[1]! && y + COURSE * 0.5 > g[2]! && y < g[3]!)) {
        any = true;
        // rubble, not brick: uneven heights and lengths, stones sticking out or set back, the top course loose
        const loose = y + COURSE * 1.5 > t ? 1 : 0;
        const out = (rnd(k * 13) - 0.5) * (0.12 + 0.1 * loose);
        const hh = COURSE * (0.7 + 0.5 * rnd(k + 9));
        const v = 0.62 + 0.6 * rnd(k * 17 + 1);
        box(b, [x0 + ux * sm + uz * out, y + hh / 2 + (rnd(k + 21) - 0.5) * 0.05, z0 + uz * sm - ux * out],
          [Math.min(l, len - s + 0.15) * (0.86 + 0.1 * rnd(k + 2)), hh, thick * (0.82 + 0.3 * rnd(k + 4))],
          stone(k, y).map((q) => q * v), k, yaw + (rnd(k + 7) - 0.5) * (0.2 + 0.3 * loose), 0.4);
      }
      s += l;
      k++;
    }
    if (!any && y > 0.5) break;
    if (row > 40) break;
  }
  return k - k0;
}

/** A tumbled dry-stone dyke from a to b: heaped stones up to `top(s)` m (0: a gap). */
function dyke(b: Buf, x0: number, z0: number, x1: number, z1: number, top: (s: number) => number, k0: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  let k = k0;
  for (let s = 0.2; s < len; s += 0.36) {
    const t = top(s);
    if (t <= 0) { k += 3; continue; }
    for (let j = 0; j < 3 && j * 0.28 < t; j++) {
      const o = (rnd(k * 7) - 0.5) * (0.35 - 0.1 * j), r = 0.32 - 0.05 * j + 0.08 * rnd(k * 3);
      chunk(b, [x0 + ux * (s + (rnd(k) - 0.5) * 0.2) + uz * o, 0.14 + j * 0.27, z0 + uz * (s + (rnd(k) - 0.5) * 0.2) - ux * o], r, stone(k, j * 0.3).map((q) => q * (0.6 + 0.35 * rnd(k + 5))), k);
      k++;
    }
  }
}

/** Fallen stones lying round a wall's foot from a to b (more where `low` says the wall is down). */
function tumble(b: Buf, x0: number, z0: number, x1: number, z1: number, n: number, out: number, k0: number): void {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  for (let i = 0; i < n; i++) {
    const k = k0 + i, s = rnd(k * 3) * len, o = (0.4 + rnd(k * 7) * out) * (rnd(k * 11) < 0.5 ? 1 : -1);
    chunk(b, [x0 + ux * s - uz * o, -0.04 + 0.08 * rnd(k), z0 + uz * s + ux * o], 0.18 + 0.18 * rnd(k * 13), stone(k, 0.5).map((q) => q * 0.62), k);
  }
}

/** A clump of nettles: upright stems with paired drooping leaves, ~0.9 m. */
function nettles(b: Buf, x: number, z: number, n: number, k0: number): void {
  for (let i = 0; i < n; i++) {
    const k = k0 + i, a = rnd(k) * 6.283, r = rnd(k * 3) * 0.6, h = 0.6 + 0.5 * rnd(k * 5);
    const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
    for (let j = 0; j < 4; j++) {
      const y = h * (0.3 + 0.2 * j), t = j * 1.7 + rnd(k + j);
      leaf(b, [px, y, pz], [Math.sin(t) * 0.9, -0.3, Math.cos(t) * 0.9], [Math.cos(t), 0, -Math.sin(t)], 0.3 - 0.04 * j, 0.16, (j % 2 ? NETTLE_L : NETTLE).map((q) => q * (0.85 + 0.3 * rnd(k + j * 3))));
    }
    tube(b, [px, 0, pz], [px, h, pz], 0.02, 0.012, 3, 1, () => NETTLE, false);
  }
}

/** An elder grown up in a ruin: a few crooked grey stems, leafy heads, flat cream flower-heads, ~3.4 m. */
function elder(b: Buf, x: number, z: number, k0: number): void {
  for (let i = 0; i < 4; i++) {
    const k = k0 + i * 7, a = (i / 4) * 6.283 + rnd(k), lean = 0.5 + 0.4 * rnd(k + 1);
    const top = [x + Math.sin(a) * lean * 1.2, 2.6 + 0.9 * rnd(k + 2), z + Math.cos(a) * lean * 1.2];
    const mid = [x + Math.sin(a) * lean * 0.4, 1.3, z + Math.cos(a) * lean * 0.4];
    tube(b, [x, 0, z], mid, 0.07, 0.055, 5, 1, () => BARK, false);
    tube(b, mid, top, 0.055, 0.03, 5, 1, () => BARK, false);
    for (let j = 0; j < 9; j++) {
      const q = k * 5 + j, c = [top[0]! + (rnd(q) - 0.5) * 1.5, top[1]! - 0.9 + rnd(q + 1) * 1.3, top[2]! + (rnd(q + 2) - 0.5) * 1.5];
      const g = ELDER.map((v) => v * (0.75 + 0.5 * rnd(q + 4)));
      chunk(b, c, 0.42 + 0.2 * rnd(q + 3), g, q);
      chunk(b, [c[0]!, c[1]! + 0.25, c[2]!], 0.3 + 0.15 * rnd(q + 6), g.map((v) => v * 1.15), q + 50);
    }
    for (let j = 0; j < 3; j++) {
      const q = k * 9 + j;
      box(b, [top[0]! + (rnd(q) - 0.5) * 1.4, top[1]! + 0.15 + 0.2 * rnd(q + 1), top[2]! + (rnd(q + 2) - 0.5) * 1.4], [0.28, 0.05, 0.28], BLOOM, q, rnd(q + 3) * 3, 0.15);
    }
  }
}

export function steadingGeometry(v = 0): THREE.BufferGeometry {
  const b = buf();
  const { w, d, wall: T, eaves, gable } = RUIN.cottage;
  const X = w / 2 - T / 2, Z = d / 2 - T / 2, K = 1000 * (v + 1);
  // how far each wall is down: a slow wave plus stone-by-stone ragged tops
  const ragged = (base: number, s: number, k: number, low: number) => Math.max(0.25, base - low * (0.5 + 0.5 * Math.sin(s * 0.9 + k)) - 0.45 * rnd(Math.floor(s * 2.3) + k));
  const front = (s: number) => ragged(eaves, s, K + 1, v ? 1.1 : 0.7);
  const back = (s: number) => ragged(eaves, s, K + 2, v ? 0.6 : 1.2);
  // the gables: a triangle up to `gable` at the middle; the broken one is down to below the eaves, ragged
  const tri = (s: number, len: number) => eaves + (gable - eaves) * (1 - Math.abs(s / len - 0.5) * 2);
  const gL = (s: number) => (v ? Math.min(tri(s, d), ragged(eaves - 0.2, s, K + 3, 1.0)) : tri(s, d) - 0.3 * rnd(Math.floor(s * 3) + K));
  const gR = (s: number) => (v ? tri(s, d) - 0.3 * rnd(Math.floor(s * 3) + K + 9) : Math.min(tri(s, d) - 0.9 * (s / d), ragged(eaves + 0.3, s, K + 4, 1.4)));
  let k = K;
  // front (+z): a door gap left of the middle, a window gap to the right
  k += wall(b, -w / 2, Z, w / 2, Z, T, front, [[1.9, 2.85, -1, 1.85], [4.8, 5.5, 0.85, 1.65]], k);
  k += wall(b, w / 2, -Z, -w / 2, -Z, T, back, [], k);
  k += wall(b, -X, -d / 2 + T, -X, d / 2 - T, T, (s) => gL(s + T), [], k);
  k += wall(b, X, d / 2 - T, X, -d / 2 + T, T, (s) => gR(s + T), [], k);
  // the door's lintel, if the wall still stands over it
  if (front(2.4) > 2.2) box(b, [-w / 2 + 2.37, 1.95, Z], [1.3, 0.2, T * 1.05], STONE_D, k++, 0, 0.2);
  // the fallen stones round the walls (more on the lower side)
  tumble(b, -w / 2, d / 2 + 0.3, w / 2, d / 2 + 0.3, v ? 14 : 9, 1.6, k); k += 20;
  tumble(b, -w / 2, -d / 2 - 0.3, w / 2, -d / 2 - 0.3, v ? 8 : 14, 1.4, k); k += 20;
  tumble(b, -w / 2 - 0.3, -d / 2, -w / 2 - 0.3, d / 2, v ? 10 : 5, 1.3, k); k += 20;
  // inside: a rotten roof-beam fallen from the back wall to the floor, nettles, the elder in the back corner
  tube(b, [-1.9 + v * 2.6, 0.15, 1.2], [-0.2 + v * 1.6, back(2) - 0.1, -Z + 0.3], 0.13, 0.11, 5, 2, (t) => BEAM.map((q) => q * (0.8 + 0.4 * t)), true);
  tube(b, [-2.6, 0.08, -0.4 - v * 0.6], [0.6, 0.12, 0.6 + v * 0.2], 0.1, 0.09, 5, 1, () => BEAM.map((q) => q * 0.85), true);
  nettles(b, -1.6, 0.2, 7, k); k += 10;
  nettles(b, 1.4, -0.6, 6, k); k += 10;
  nettles(b, -w / 2 - 0.9, 1.6, 5, k); k += 10;
  elder(b, v ? -X + 1.1 : X - 1.1, -Z + 1.0, k); k += 60;
  // the kale-yard: a low tumbled wall round it, with gaps where its stones were carried off
  const Y = RUIN.yard, x0 = Y.x - Y.w / 2, x1 = Y.x + Y.w / 2, z0 = Y.z - Y.d / 2, z1 = Y.z + Y.d / 2;
  const low = (s: number, q: number) => (rnd(Math.floor(s * 1.6) + q) < 0.18 ? 0 : 0.55 + 0.5 * rnd(Math.floor(s * 2.1) + q + 3));
  dyke(b, x0, z1, x1, z1, (s) => (s > 3.4 && s < 4.6 ? 0 : low(s, K + 31)), k); k += 200;
  dyke(b, x1, z1, x1, z0, (s) => low(s, K + 32), k); k += 200;
  dyke(b, x1, z0, x0, z0, (s) => low(s, K + 33), k); k += 200;
  tumble(b, x0, z1 + 0.2, x1, z1 + 0.2, 8, 0.9, k); k += 10;
  nettles(b, Y.x + 2.2, Y.z - 2, 4, k); k += 10;
  return done(b);
}

export function towerGeometry(v = 0): THREE.BufferGeometry {
  const b = buf();
  const { r: R, wall: T, top, rubble } = RUIN.keep, K = 5000 + 1000 * v;
  const Rm = R - T / 2;
  // the broken top: highest on one side (−z, away from the door, turned by the variant), down low on the other
  const hiA = Math.PI + (v ? 0.9 : -0.6);
  const H = (a: number, k: number) => {
    const c = 0.5 + 0.5 * Math.cos(a - hiA);
    return Math.max(1.6, 2.2 + (top - 2.2) * c ** 1.4 - 0.9 * rnd(k));
  };
  const n = Math.round((2 * Math.PI * Rm) / 0.75);
  let k = K;
  const doorA = 0, doorW = 0.75 / Rm;
  const slits = [[hiA + 0.7, 3.4], [hiA - 0.8, 4.6], [hiA, 6.2]] as const;
  for (let row = 0; row * COURSE < top + 0.5; row++) {
    const y = -0.2 + row * COURSE, off = (row % 2) * 0.5;
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * Math.PI * 2;
      const col = Math.floor(((a / (Math.PI * 2)) * n * 1.0) + 0.5);
      if (y + COURSE / 2 > H(a, K + col)) { k++; continue; }
      const da = Math.atan2(Math.sin(a - doorA), Math.cos(a - doorA));
      if (Math.abs(da) < doorW && y < 2.3) { k++; continue; }
      if (slits.some(([sa, sy]) => Math.abs(Math.atan2(Math.sin(a - sa), Math.cos(a - sa))) < 0.1 && y > sy - 0.5 && y < sy + 0.5)) { k++; continue; }
      const len = ((2 * Math.PI * Rm) / n) * (0.82 + 0.3 * rnd(k));
      const loose = y + COURSE * 1.5 > H(a, K + col) ? 1 : 0, out = (rnd(k * 13) - 0.5) * (0.12 + 0.12 * loose), hh = COURSE * (0.7 + 0.5 * rnd(k + 2));
      box(b, [Math.sin(a) * (Rm + out), y + hh / 2, Math.cos(a) * (Rm + out)], [len, hh, T * (0.86 + 0.24 * rnd(k + 3))], stone(k, y).map((c) => c * (0.62 + 0.6 * rnd(k * 17 + 1))), k, a + (rnd(k + 7) - 0.5) * (0.15 + 0.3 * loose), 0.4);
      k++;
    }
  }
  // the doorway's lintel
  box(b, [0, 2.45, Rm], [1.9, 0.3, T * 1.08], STONE_D, k++, 0, 0.2);
  // ivy up the −x side: overlapping dark leaf-pads on the outer face, thick at the foot, thinning upward
  const ivyA = -Math.PI / 2 + (v ? 0.4 : -0.3);
  for (let i = 0; i < 85; i++) {
    const q = K + 300 + i;
    const a = ivyA + (rnd(q) - 0.5) * 1.1 * (1 - 0.4 * rnd(q + 9));
    const y = 0.2 + (rnd(q + 1) ** 1.9) * H(a, K) * 0.9;
    if (y > H(a, K + 1) - 0.2) continue;
    const rr = R + 0.04 + 0.04 * rnd(q + 2);
    box(b, [Math.sin(a) * rr, y, Math.cos(a) * rr], [0.4 + 0.35 * rnd(q + 3), 0.35 + 0.3 * rnd(q + 4), 0.09], (rnd(q + 5) < 0.45 ? IVY_L : IVY).map((c) => c * (0.8 + 0.4 * rnd(q + 8))), q, a + (rnd(q + 6) - 0.5) * 0.3, 0.35);
  }
  // the fallen stones: a heap round the foot, deepest under the low side, thinning out to `rubble`
  for (let i = 0; i < 90; i++) {
    const q = K + 600 + i;
    const a = rnd(q) * Math.PI * 2;
    const lowSide = 0.5 - 0.5 * Math.cos(a - hiA);
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.35 && rnd(q + 9) < 0.8) continue; // the way to the door kept
    const r = R + 0.3 + (rnd(q + 1) ** (1.6 - lowSide)) * (rubble - R - 0.3);
    const hy = Math.max(0, (1 - (r - R) / (rubble - R)) * (0.4 + 0.9 * lowSide)) * rnd(q + 2);
    chunk(b, [Math.sin(a) * r, hy - 0.06, Math.cos(a) * r], 0.22 + 0.22 * rnd(q + 3), stone(q, hy).map((c) => c * 0.62), q);
  }
  // inside: the fallen floor's stones and nettles
  for (let i = 0; i < 14; i++) chunk(b, [(rnd(K + 900 + i) - 0.5) * 3.4, 0.02, (rnd(K + 950 + i) - 0.5) * 3.4], 0.28, stone(K + 900 + i, 0.2).map((c) => c * 0.62), K + 900 + i);
  nettles(b, 0.6, -0.5, 6, K + 990);
  return done(b);
}
