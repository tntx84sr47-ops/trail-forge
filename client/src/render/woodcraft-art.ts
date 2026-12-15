/**
 * GFX-WOODCRAFT art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * - kilnGeometry: the charcoal kiln (a meiler): a dome of turf and earth over the billets, radius 1, height 1 (scaled
 *   (kilnR, kilnH, kilnR)), patches of sod and grey ash-dusted earth, a ring of small dark vents round its shoulder and
 *   the black chimney hole at the top. `open`: a cold kiln opened up — a low black heap of charcoal with the sod raked
 *   off into a ring round it.
 * - stackGeometry: a cordwood stack, billets 1 m long laid across, between end posts (length 1 along x, scaled).
 * - hutGeometry: the charcoal burner's hut, a cone of poles covered in bark slabs with a door gap (about 2.6 m).
 */
import * as THREE from 'three';
import { buf, done, tube, type Buf } from './burns-art.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const SOD = [0.045, 0.05, 0.022], EARTH = [0.05, 0.036, 0.024], ASHY = [0.12, 0.115, 0.105], VENT = [0.01, 0.008, 0.007];
const COAL = [0.015, 0.014, 0.014], COAL_HI = [0.05, 0.05, 0.055];
const WOOD = [0.32, 0.22, 0.12], WOOD_END = [0.55, 0.42, 0.25], BARK_D = [0.1, 0.075, 0.05], BARK_L = [0.2, 0.16, 0.11];

/** A dome (hemisphere-like, flattened) of radius 1 and height 1, coloured per vertex by `paint(a, t)`. */
function dome(b: Buf, rings: number, sides: number, shape: (t: number) => [number, number], paint: (a: number, t: number, i: number) => number[]): void {
  const base = b.pos.length / 3;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const [r, y] = shape(t);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const n = j === 0 || j === rings ? 1 : 0.94 + 0.12 * rnd(i * 13 + j * 7);
      b.pos.push(Math.cos(a) * r * n, y, Math.sin(a) * r * n);
      b.col.push(...paint(a, t, i));
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = base + j * sides + i, bb = base + j * sides + ((i + 1) % sides), c = a + sides, d = bb + sides;
    b.idx.push(a, bb, c, bb, d, c);
  }
}

export function kilnGeometry(open = false): THREE.BufferGeometry {
  const b = buf();
  if (!open) {
    dome(b, 7, 18, (t) => [Math.cos(t * Math.PI * 0.5) * (1 - 0.06 * t) + 0.04, Math.sin(t * Math.PI * 0.5) * 1 - 0.05], (_a, t, i) => {
      // sod in patches, earth between, ash-dusted toward the top; dark vents round the shoulder (ring 3)
      const j = Math.round(t * 7);
      if (j === 3 && i % 3 === 0) return VENT;
      if (j === 7) return VENT;
      const s = rnd(i * 5 + j * 11);
      const c = s > 0.7 ? SOD : EARTH;
      const k = 0.8 + 0.4 * rnd(i * 3 + j);
      return c.map((v, n) => (v + (ASHY[n]! - v) * 0.5 * t * t) * k);
    });
    // a ring of short leaning poles holding the foot of the cover
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.2;
      tube(b, [Math.cos(a) * 1.06, -0.05, Math.sin(a) * 1.06], [Math.cos(a) * 0.98, 0.28, Math.sin(a) * 0.98], 0.035, 0.03, 4, 1, () => BARK_D, false);
    }
  } else {
    // the opened kiln: a low black heap of charcoal, chunky, with a raked-off ring of sod and earth round it
    dome(b, 4, 16, (t) => [Math.cos(t * Math.PI * 0.5) * 0.85 + 0.02, Math.sin(t * Math.PI * 0.5) * 0.42 - 0.03], (_a, t, i) => (rnd(i * 7 + t * 31) > 0.6 ? COAL_HI : COAL));
    dome(b, 2, 20, (t) => [1.12 + 0.25 * (1 - t), 0.16 * Math.sin(t * Math.PI) - 0.04], (_a, _t, i) => (rnd(i * 3) > 0.5 ? SOD : EARTH));
  }
  return done(b);
}

/** A stack of billets: length 1 along x (posts at both ends), depth 1 m along z, height 1 m (scaled (len, h, 1)). */
export function stackGeometry(): THREE.BufferGeometry {
  const b = buf();
  const rows = 5, cols = 9;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = -0.46 + (0.92 * (c + (r % 2) * 0.5)) / cols, y = 0.1 + r * 0.19;
    if (x > 0.47) continue;
    const rad = 0.06 + 0.04 * rnd(r * 19 + c);
    // billets of uneven length and not flush: the stack's face is ragged
    const j = 0.2 * (rnd(r * 7 + c * 3) - 0.5);
    const L = 0.42 + 0.1 * rnd(r * 5 + c * 11);
    // the billet: a 6-sided log along z; its ends pale cut wood
    tube(b, [x, y, -L + j], [x, y, L + j], rad, rad, 6, 1, () => WOOD.map((v) => v * (0.7 + 0.5 * rnd(r * 3 + c))), false);
    for (const zEnd of [-L + j, L + j]) {
      const s = b.pos.length / 3;
      b.pos.push(x, y, zEnd);
      b.col.push(...WOOD_END.map((v) => v * (0.75 + 0.4 * rnd(r * 13 + c * 7))));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.pos.push(x + Math.cos(a) * rad, y + Math.sin(a) * rad, zEnd);
        b.col.push(...WOOD_END.map((v) => v * 0.85));
      }
      for (let i = 0; i < 6; i++) b.idx.push(s, s + 1 + i, s + 1 + ((i + 1) % 6));
    }
  }
  // end posts (two each end)
  for (const x of [-0.52, 0.52]) for (const z of [-0.45, 0.45]) tube(b, [x, -0.1, z], [x, 1.12, z], 0.05, 0.04, 5, 1, () => BARK_D);
  return done(b);
}

/** The bark hut: a cone of radius 1.4 m and 2.6 m high, bark slabs over poles, a door gap facing +z. */
export function hutGeometry(): THREE.BufferGeometry {
  const b = buf();
  const R = 1.4, H = 2.6, N = 14;
  const apex = [0, H, 0];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    // the door: the two slabs facing +z left open (the poles stay)
    const mid = (a0 + a1) / 2;
    const door = Math.abs(Math.atan2(Math.cos(mid), Math.sin(mid))) < 0.32;
    if (!door) {
      // a bark slab: a long quad from the foot to near the top, a little proud of the poles, slight overlap
      const s = b.pos.length / 3, o = 1.04;
      const p0 = [Math.sin(a0 - 0.03) * R * o, -0.05, Math.cos(a0 - 0.03) * R * o], p1 = [Math.sin(a1 + 0.03) * R * o, -0.05, Math.cos(a1 + 0.03) * R * o];
      const q0 = [Math.sin(a0) * 0.2, H - 0.35, Math.cos(a0) * 0.2], q1 = [Math.sin(a1) * 0.2, H - 0.35, Math.cos(a1) * 0.2];
      b.pos.push(...p0, ...p1, ...q1, ...q0);
      const c = (rnd(i * 7) > 0.5 ? BARK_L : BARK_D).map((v) => v * (0.85 + 0.3 * rnd(i * 3 + 1)));
      for (let q = 0; q < 4; q++) b.col.push(...c.map((v) => v * (q < 2 ? 0.8 : 1)));
      b.idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
    }
    // the pole on each seam, sticking out past the apex
    const p = [Math.sin(a0) * R, -0.1, Math.cos(a0) * R];
    tube(b, p, [apex[0]! - p[0]! * 0.12, H + 0.3, apex[2]! - p[2]! * 0.12], 0.04, 0.025, 4, 1, () => BARK_D);
  }
  // the dark inside, seen through the door: a floor disc
  const c = b.pos.length / 3;
  b.pos.push(0, 0.02, 0);
  b.col.push(...VENT);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    b.pos.push(Math.sin(a) * R * 0.95, 0.02, Math.cos(a) * R * 0.95);
    b.col.push(...VENT);
  }
  for (let i = 0; i < N; i++) b.idx.push(c, c + 1 + i, c + 1 + ((i + 1) % N));
  return done(b);
}
