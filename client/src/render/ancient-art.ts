/**
 * GFX-ANCIENT art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * - standingStoneGeometry(v): one weathered stone, unit size (1 wide on x, 1 thick on z, 1 high from its foot at y 0,
 *   its base running 0.25 below the ground), scaled per stone: an irregular slab, thicker at the foot, the top
 *   rounded off unevenly; grey with lichen (pale grey-green crusts and yellow spots, most on the top and one face)
 *   and a darker, earthy foot. Three variants (v 0–2) so the rings do not repeat.
 * - moundGeometry(): a barrow, unit radius and height: a grassy dome, flattened on top, its foot sunk into the ground.
 * - capstoneGeometry(): a dolmen's capstone, unit size: a thick lumpy slab, lichened on top.
 */
import * as THREE from 'three';
import { buf, done } from './burns-art.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 71.9 + 13.7) * 43758.5453;
  return s - Math.floor(s);
};

const GREY = [0.23, 0.225, 0.21], GREY_D = [0.14, 0.135, 0.125], CRUST = [0.3, 0.31, 0.25], YELLOW = [0.33, 0.29, 0.1];
const EARTH = [0.09, 0.075, 0.05], GRASS = [0.13, 0.22, 0.04], GRASS_L = [0.18, 0.27, 0.06], MOSS = [0.1, 0.17, 0.035];

/** A stone's surface colour at height t (0 foot, 1 top) facing `face` (−1..1), lichen from the hash k. */
function lichened(t: number, face: number, k: number): number[] {
  const r = rnd(k), v = 0.8 + 0.4 * rnd(k + 7);
  let c = r < 0.35 ? GREY_D.map((q, i) => q * 0.6 + GREY[i]! * 0.4) : GREY;
  if (r > 0.92 && t > 0.3) c = YELLOW;
  else if (r > 0.55 + 0.25 * (1 - t) - 0.15 * face) c = CRUST;
  if (t < 0.12) c = c.map((q, i) => q * 0.5 + EARTH[i]! * 0.5);
  else if (t < 0.25 && rnd(k + 3) < 0.5) c = MOSS;
  return c.map((q) => q * v);
}

export function standingStoneGeometry(v = 0): THREE.BufferGeometry {
  const b = buf();
  const S = 8, RINGS = 6, seed = 1000 * (v + 1);
  // the cross-section's radius by angle: a slab (x half 0.5, z half 0.5 once scaled), with dents per variant
  const dent = Array.from({ length: S }, (_, i) => 0.85 + 0.3 * rnd(seed + i));
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS;
    // thicker at the foot, the top rounded off: the last two rings pull in, lopsided
    const swell = 1.08 - 0.18 * t;
    const round = j === RINGS ? 0.35 : j === RINGS - 1 ? 0.8 : 1;
    const y = j === 0 ? -0.25 : t * (j === RINGS ? 0.96 + 0.08 * rnd(seed + 50) : 1) - (j === RINGS ? 0.1 * rnd(seed + 51) : 0);
    const lean = (rnd(seed + 60) - 0.5) * 0.18 * t;
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2 + 0.2;
      const r = 0.5 * dent[i]! * swell * round * (0.92 + 0.16 * rnd(seed + j * 31 + i));
      const yy = j === RINGS ? y - 0.06 * Math.cos(a - rnd(seed + 70) * 6.28) : y;
      b.pos.push(Math.cos(a) * r + lean, yy, Math.sin(a) * r);
      const c = lichened(Math.max(0, t), Math.cos(a + rnd(seed + 80) * 6.28), seed + j * 17 + i * 5);
      b.col.push(c[0]!, c[1]!, c[2]!);
    }
  }
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < S; i++) {
    const a = j * S + i, bb = j * S + ((i + 1) % S), c = a + S, d = bb + S;
    b.idx.push(a, c, bb, bb, c, d);
  }
  // the top: a fan to a centre a little off the middle
  const top = b.pos.length / 3;
  b.pos.push((rnd(seed + 90) - 0.5) * 0.12, 1 - 0.04 * rnd(seed + 91), 0);
  const ct = lichened(1, 1, seed + 95);
  b.col.push(ct[0]!, ct[1]!, ct[2]!);
  for (let i = 0; i < S; i++) b.idx.push(RINGS * S + i, top, RINGS * S + ((i + 1) % S));
  return done(b);
}

export function moundGeometry(): THREE.BufferGeometry {
  const b = buf();
  const S = 20, RINGS = 7;
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS;
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2;
      // a dome flattened on top: radius by cos, height by a softened sin; the foot ring sunk under the ground
      const r = j === 0 ? 1.08 : Math.cos(t * Math.PI * 0.5) * (1 + 0.04 * (rnd(i * 7 + j * 13) - 0.5));
      const y = j === 0 ? -0.12 : Math.sin(t * Math.PI * 0.5) ** 0.8 * (0.97 + 0.06 * rnd(i * 3 + j * 29));
      b.pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
      const k = rnd(i * 11 + j * 41), w = 0.85 + 0.3 * rnd(i * 5 + j * 17);
      const c = j === 0 ? GRASS.map((q, n) => q * 0.7 + EARTH[n]! * 0.3) : k < 0.25 ? MOSS : t > 0.6 ? GRASS_L : GRASS;
      b.col.push(c[0]! * w, c[1]! * w, c[2]! * w);
    }
  }
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < S; i++) {
    const a = j * S + i, bb = j * S + ((i + 1) % S), c = a + S, d = bb + S;
    b.idx.push(a, bb, c, bb, d, c);
  }
  const top = b.pos.length / 3;
  b.pos.push(0, 1, 0);
  b.col.push(GRASS_L[0]!, GRASS_L[1]!, GRASS_L[2]!);
  for (let i = 0; i < S; i++) b.idx.push(RINGS * S + i, RINGS * S + ((i + 1) % S), top);
  return done(b);
}

export function capstoneGeometry(): THREE.BufferGeometry {
  const b = buf();
  const S = 10;
  // three rings: underside, the waist, the top (domed a little); unit size, centred on y 0
  const rows = [[-0.5, 0.88], [0.05, 1], [0.42, 0.85], [0.5, 0.45]] as const;
  rows.forEach(([y, s], j) => {
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2 + 0.3, r = 0.5 * s * (0.86 + 0.28 * rnd(500 + i * 3 + j));
      b.pos.push(Math.cos(a) * r, y + (j ? 0.08 * (rnd(600 + i + j * 9) - 0.5) : 0), Math.sin(a) * r);
      const c = lichened(j / 3, 1, 700 + j * 23 + i * 7);
      b.col.push(c[0]!, c[1]!, c[2]!);
    }
  });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < S; i++) {
    const a = j * S + i, bb = j * S + ((i + 1) % S), c = a + S, d = bb + S;
    b.idx.push(a, c, bb, bb, c, d);
  }
  const lo = b.pos.length / 3;
  b.pos.push(0, -0.5, 0, 0, 0.52, 0);
  b.col.push(...GREY_D, ...CRUST);
  for (let i = 0; i < S; i++) {
    b.idx.push(i, (i + 1) % S, lo);
    b.idx.push(3 * S + i, lo + 1, 3 * S + ((i + 1) % S));
  }
  return done(b);
}
