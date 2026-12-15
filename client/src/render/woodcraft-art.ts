/**
 * GFX-WOODCRAFT art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * - kilnGeometry: the charcoal kiln (a meiler): a dome of turf and earth over the billets, radius 1, height 1 (scaled
 *   (kilnR, kilnH, kilnR)), patches of sod and grey ash-dusted earth, a ring of small dark vents round its shoulder and
 *   the black chimney hole at the top. `open`: a cold kiln opened up — a low black heap of charcoal with the sod raked
 *   off into a ring round it.
 * - stackGeometry: a cordwood stack, billets 1 m long laid across, between end posts (length 1 along x, scaled).
 * - hutGeometry: the charcoal burner's hut, a cone of poles covered in bark slabs with a door gap (about 2.6 m).
 * W2, the woodcutters' clearing (in metres):
 * - logPileGeometry: felled trunks stacked in a low pyramid between stakes, 4 m long along x, pale sawn ends.
 * - sawbuckGeometry: an X-legged sawbuck with a log across it, a half-sawn cut showing pale wood.
 * - blockGeometry: the chopping block (a thick round of trunk) with split billets scattered round it and a few in a
 *   leaning heap.
 * - freshStumpGeometry: a stump cut level, pale sawn top with rings, bark sides (radius 0.3 m, 0.4 m high).
 * W3, the bee yard (in metres, the front is +z):
 * - shelterGeometry: a plank bench under a lean-to shingle roof on four posts, three straw skeps on the bench.
 * - logHiveGeometry: a hollow log hive standing on end, a board roof weighted with a stone, the flight hole in front.
 * - windbreakGeometry(r, arc): a wattle fence on an arc of radius r behind (−z), stakes with woven withies.
 * W4, the washing place (in metres; the landing reaches out over the water along +z from the bank's edge at z 0):
 * - landingGeometry(reach, width): a plank deck on posts from 1 m up the bank out to `reach`, a wooden tub on it with
 *   water and a washboard leaning on it, a bucket.
 * - lineGeometry(len, back): two forked poles `len` apart at z = −back, a sagging rope between them.
 * - clothGeometry: one piece of washing hanging from the line (0.5 × 0.6 m, y 0 at the line), for the sway material.
 * W5, the fishers' shore (in metres, x along the shore):
 * - boatGeometry: a tarred rowing boat upturned on two logs (4.2 m long along x), keel up, an oar leaning on it.
 * - netRackGeometry: two A-frames carrying a pole 1.7 m up, a net hung over it in a sagging mesh of twine with cork floats.
 * - fishRackGeometry: a pole on two forked posts with fish hung in pairs to dry.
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

const BARK_F = [0.13, 0.1, 0.07], CUTW = [0.6, 0.48, 0.3], RING = [0.42, 0.32, 0.18];

/** A sawn end disc (pale wood with a darker ring) of a log of radius r centred at c, facing ±dir (a unit axis). */
function sawnEnd(b: Buf, c: number[], dir: number[], r: number, sides: number): void {
  const ax = new THREE.Vector3(dir[0], dir[1], dir[2]);
  const u = Math.abs(ax.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const n1 = new THREE.Vector3().crossVectors(ax, u).normalize(), n2 = new THREE.Vector3().crossVectors(ax, n1);
  const s = b.pos.length / 3;
  b.pos.push(c[0]!, c[1]!, c[2]!);
  b.col.push(...CUTW);
  for (const [rr, col] of [[r * 0.6, CUTW], [r * 0.98, RING]] as const) {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, cc = Math.cos(a) * rr, ss = Math.sin(a) * rr;
      b.pos.push(c[0]! + n1.x * cc + n2.x * ss, c[1]! + n1.y * cc + n2.y * ss, c[2]! + n1.z * cc + n2.z * ss);
      b.col.push(...col);
    }
  }
  for (let i = 0; i < sides; i++) {
    const a = s + 1 + i, bb = s + 1 + ((i + 1) % sides);
    b.idx.push(s, a, bb, s, bb, a);
    b.idx.push(a, a + sides, bb, bb, a + sides, bb + sides);
    b.idx.push(a, bb, a + sides, bb, bb + sides, a + sides);
  }
}

function log(b: Buf, p0: number[], p1: number[], r: number, k: number): void {
  const c = BARK_F.map((v) => v * (0.8 + 0.45 * rnd(k)));
  tube(b, p0, p1, r, r * 0.92, 7, 2, (t, i) => c.map((v) => v * (0.85 + 0.3 * rnd(i * 7 + Math.round(t * 9) + k))), false);
  const d = [p1[0]! - p0[0]!, p1[1]! - p0[1]!, p1[2]! - p0[2]!];
  const l = Math.hypot(d[0]!, d[1]!, d[2]!);
  sawnEnd(b, p0, [-d[0]! / l, -d[1]! / l, -d[2]! / l], r, 7);
  sawnEnd(b, p1, [d[0]! / l, d[1]! / l, d[2]! / l], r * 0.92, 7);
}

export function logPileGeometry(): THREE.BufferGeometry {
  const b = buf();
  const rows = [4, 3, 2];
  let k = 0;
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      const r = 0.2 + 0.05 * rnd(k * 3);
      const z = (i - (n - 1) / 2) * 0.46, y = 0.2 + row * 0.38;
      const j = 0.25 * (rnd(k * 5) - 0.5);
      log(b, [-2 + j, y, z], [2 + j + 0.2 * rnd(k * 7), y, z], r, k++);
    }
  });
  for (const x of [-1.2, 1.2]) for (const z of [-1.05, 1.05]) tube(b, [x, -0.2, z], [x + 0.05, 1.1, z * 0.92], 0.05, 0.04, 5, 1, () => BARK_D);
  return done(b);
}

export function sawbuckGeometry(): THREE.BufferGeometry {
  const b = buf();
  // two X frames 1.1 m apart along x; each X from two legs crossing at 0.75 m
  for (const x of [-0.55, 0.55]) {
    tube(b, [x, -0.05, -0.5], [x, 1.05, 0.35], 0.045, 0.04, 5, 1, () => BARK_L);
    tube(b, [x, -0.05, 0.5], [x, 1.05, -0.35], 0.045, 0.04, 5, 1, () => BARK_L);
  }
  tube(b, [-0.6, 0.35, 0], [0.6, 0.35, 0], 0.035, 0.035, 5, 1, () => BARK_L);
  // the log in the crotches, a fresh cut halfway through it
  log(b, [-1.4, 0.88, 0], [1.6, 0.88, 0], 0.17, 91);
  const s = b.pos.length / 3;
  b.pos.push(0.9, 0.95, -0.17, 0.9, 0.95, 0.17, 0.9, 1.06, 0.17, 0.9, 1.06, -0.17);
  for (let q = 0; q < 4; q++) b.col.push(...CUTW);
  b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3, s, s + 2, s + 1, s, s + 3, s + 2);
  // sawdust heap under the cut
  tube(b, [0.9, -0.02, 0], [0.9, 0.07, 0], 0.35, 0.05, 8, 1, () => CUTW.map((v) => v * 0.8));
  return done(b);
}

export function blockGeometry(): THREE.BufferGeometry {
  const b = buf();
  // the block: a thick round, sawn top
  log(b, [0, -0.05, 0], [0, 0.5, 0], 0.32, 7);
  // a split billet standing on it, ready for the axe
  const billet = (c: number[], yaw: number, up: boolean, k: number) => {
    const s = b.pos.length / 3, L = 0.42, w = 0.11;
    const d = up ? [0, 1, 0] : [Math.cos(yaw), 0.05, Math.sin(yaw)];
    const side = up ? [Math.cos(yaw), 0, Math.sin(yaw)] : [-Math.sin(yaw), 0, Math.cos(yaw)];
    const nrm = up ? [-Math.sin(yaw), 0, Math.cos(yaw)] : [0, 1, 0];
    // a quarter round: the split face (pale) and the bark back, as a wedge prism
    const pts = [[0, 0], [w, 0], [0, w]];
    for (const e of [0, L]) for (const [a, c2] of pts) b.pos.push(c[0]! + d[0]! * e + side[0]! * a! + nrm[0]! * c2!, c[1]! + d[1]! * e + side[1]! * a! + nrm[1]! * c2!, c[2]! + d[2]! * e + side[2]! * a! + nrm[2]! * c2!);
    for (let q = 0; q < 6; q++) b.col.push(...(q % 3 === 1 ? BARK_F : CUTW).map((v) => v * (0.85 + 0.3 * rnd(k + q))));
    b.idx.push(s, s + 1, s + 2, s + 3, s + 5, s + 4, s, s + 3, s + 1, s + 1, s + 3, s + 4, s + 1, s + 4, s + 2, s + 2, s + 4, s + 5, s + 2, s + 5, s, s, s + 5, s + 3);
  };
  billet([-0.05, 0.5, -0.05], 0.4, true, 1);
  for (let k = 0; k < 14; k++) {
    const a = rnd(k * 3 + 2) * Math.PI * 2, d = 0.55 + 0.9 * rnd(k * 3 + 3);
    billet([Math.cos(a) * d, 0.01, Math.sin(a) * d], rnd(k * 3 + 4) * 6.3, false, k * 7);
  }
  // a small leaning heap of split wood by the block
  for (let k = 0; k < 10; k++) billet([0.9 + 0.12 * (k % 4), 0.02 + 0.1 * Math.floor(k / 4), -0.6 + 0.05 * k], 1.5 + 0.2 * rnd(k), false, 50 + k);
  return done(b);
}

export function freshStumpGeometry(): THREE.BufferGeometry {
  const b = buf();
  tube(b, [0, -0.1, 0], [0, 0.4, 0], 0.34, 0.29, 8, 2, (t, i) => BARK_F.map((v) => v * (0.8 + 0.4 * rnd(i * 5 + t * 7))), false);
  // flared roots
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.5;
    tube(b, [Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2], [Math.cos(a) * 0.62, -0.06, Math.sin(a) * 0.62], 0.1, 0.03, 5, 1, () => BARK_F);
  }
  sawnEnd(b, [0, 0.4, 0], [0, 1, 0], 0.29, 8);
  return done(b);
}

const STRAW = [0.48, 0.34, 0.12], STRAW_D = [0.3, 0.2, 0.07], PLANK = [0.26, 0.19, 0.11], SHINGLE = [0.12, 0.1, 0.08], HOLE = [0.01, 0.008, 0.006], STONE = [0.2, 0.2, 0.19];

/** A straw skep: a bell of coiled straw (bands), 0.36 m across, 0.42 m high, the dark entrance at the front foot. */
function skep(b: Buf, c: number[]): void {
  const R = 0.2, H = 0.42, rings = 7, sides = 12;
  const base = b.pos.length / 3;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    const r = R * Math.sqrt(Math.max(0, 1 - t * t * 0.92)) * (j === rings ? 0 : 1) + (j === rings ? 0.02 : 0);
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      // a coil every ring: alternate light and dark straw
      const front = j === 0 && (i === 3 || i === 4);
      b.pos.push(c[0]! + Math.sin(a) * r * (j % 2 ? 1.04 : 1), c[1]! + t * H, c[2]! + Math.cos(a) * r * (j % 2 ? 1.04 : 1));
      b.col.push(...(front ? HOLE : (j % 2 ? STRAW : STRAW_D).map((v) => v * (0.9 + 0.2 * rnd(i + j * 13)))));
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = base + j * sides + i, bb = base + j * sides + ((i + 1) % sides), cc = a + sides, d = bb + sides;
    b.idx.push(a, bb, cc, bb, d, cc);
  }
}

/** A flat board (top at y, `thick` deep) over [x0, x1] × [z0, z1]. */
function slab(b: Buf, y: number, z0: number, z1: number, x0: number, x1: number, c: number[], thick = 0.05): void {
  const s = b.pos.length / 3;
  for (const [x, yy, z] of [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0, y - thick, z0], [x1, y - thick, z0], [x1, y - thick, z1], [x0, y - thick, z1]]) b.pos.push(x!, yy!, z!);
  for (let q = 0; q < 8; q++) b.col.push(...c.map((v) => v * (q < 4 ? 1 : 0.7)));
  b.idx.push(s, s + 2, s + 1, s, s + 3, s + 2, s + 4, s + 5, s + 6, s + 4, s + 6, s + 7, s, s + 1, s + 5, s, s + 5, s + 4, s + 1, s + 2, s + 6, s + 1, s + 6, s + 5, s + 2, s + 3, s + 7, s + 2, s + 7, s + 6, s + 3, s, s + 4, s + 3, s + 4, s + 7);
}

export function shelterGeometry(): THREE.BufferGeometry {
  const b = buf();
  const W = 1.1, D = 0.45;
  // the bench: a thick plank on four short legs
  for (const x of [-W + 0.1, W - 0.1]) for (const z of [-D + 0.08, D - 0.08]) tube(b, [x, -0.05, z], [x, 0.45, z], 0.04, 0.04, 4, 1, () => PLANK, false);
  slab(b, 0.5, -D, D, -W, W, PLANK);
  // the lean-to roof: posts higher at the back, a shingle slab sloping to the front
  for (const x of [-W - 0.05, W + 0.05]) {
  tube(b, [x, -0.05, -D - 0.1], [x, 1.55, -D - 0.1], 0.05, 0.045, 5, 1, () => PLANK);
  tube(b, [x, -0.05, D + 0.25], [x, 1.22, D + 0.25], 0.05, 0.045, 5, 1, () => PLANK);
  }
  {
  const s = b.pos.length / 3, x0 = -W - 0.25, x1 = W + 0.25;
  const back = [-D - 0.35, 1.62], front = [D + 0.55, 1.18];
  for (const [z, y] of [back, front]) for (const x of [x0, x1]) b.pos.push(x, y!, z!);
  for (const [z, y] of [back, front]) for (const x of [x0, x1]) b.pos.push(x, y! - 0.06, z!);
  for (let q = 0; q < 8; q++) b.col.push(...SHINGLE.map((v) => v * (q < 4 ? 1.1 : 0.6)));
  b.idx.push(s, s + 2, s + 1, s + 1, s + 2, s + 3, s + 4, s + 5, s + 6, s + 5, s + 7, s + 6, s + 2, s + 6, s + 3, s + 3, s + 6, s + 7);
  }
  for (const x of [-0.7, 0, 0.7]) skep(b, [x + 0.05 * rnd(x * 9 + 3), 0.5, 0.05]);
  return done(b);
}

export function logHiveGeometry(): THREE.BufferGeometry {
  const b = buf();
  log(b, [0, -0.05, 0], [0, 1.05, 0], 0.24, 33);
  // the flight hole: a dark slot on the front
  const s = b.pos.length / 3;
  b.pos.push(-0.06, 0.5, 0.245, 0.06, 0.5, 0.245, 0.06, 0.6, 0.245, -0.06, 0.6, 0.245);
  for (let q = 0; q < 4; q++) b.col.push(...HOLE);
  b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3, s, s + 2, s + 1, s, s + 3, s + 2);
  // the board roof, a little overhanging, and a stone on it
  slab(b, 1.12, -0.36, 0.38, -0.34, 0.34, PLANK.map((v) => v * 0.8), 0.06);
  tube(b, [0.05, 1.1, 0.02], [0.08, 1.24, 0.04], 0.1, 0.04, 6, 1, () => STONE);
  return done(b);
}

export function windbreakGeometry(R: number, arc: number): THREE.BufferGeometry {
  const b = buf();
  const n = Math.max(6, Math.round((R * arc * 2) / 0.55));
  const at = (t: number, y: number) => {
    const a = Math.PI - arc + 2 * arc * t;
    return [Math.sin(a) * R, y, Math.cos(a) * R];
  };
  for (let i = 0; i <= n; i++) {
    const p = at(i / n, -0.1);
    tube(b, p, [p[0]! * 1.01, 1.15 + 0.1 * rnd(i), p[2]! * 1.01], 0.03, 0.025, 4, 1, () => PLANK);
  }
  // woven withies: wavy rods between the stakes, close courses: a near-solid wattle panel
  for (let c = 0; c < 12; c++) {
    const y = 0.08 + c * 0.085;
    for (let i = 0; i < n; i++) {
      const p0 = at(i / n, y), p1 = at((i + 1) / n, y);
      const w = ((i + c) % 2 ? 1 : -1) * 0.04;
      const k0 = 1 + w / R, k1 = 1 - w / R;
      tube(b, [p0[0]! * k0, y, p0[2]! * k0], [p1[0]! * k1, y + 0.01, p1[2]! * k1], 0.038, 0.038, 3, 1, () => STRAW_D.map((v) => v * (1.1 + 0.4 * rnd(c * 31 + i))), false);
    }
  }
  return done(b);
}

const WATER = [0.05, 0.08, 0.09], ROPE = [0.35, 0.3, 0.2];

export function landingGeometry(reach: number, width: number): THREE.BufferGeometry {
  const b = buf();
  const w = width / 2;
  // posts: two pairs out over the water and one pair at the bank, down into the bed
  for (const z of [-0.6, reach * 0.55, reach - 0.15]) for (const x of [-w + 0.08, w - 0.08]) tube(b, [x, -1.2, z], [x, 0.02, z], 0.07, 0.065, 5, 1, () => BARK_D);
  // stringers along, then the deck planks across with gaps
  for (const x of [-w + 0.1, w - 0.1]) slab(b, 0.0, -1, reach, x - 0.06, x + 0.06, PLANK.map((v) => v * 0.8), 0.1);
  const n = Math.floor((reach + 1) / 0.24);
  for (let i = 0; i < n; i++) {
    const z0 = -1 + i * 0.24 + 0.02;
    slab(b, 0.07, z0, z0 + 0.2, -w - 0.03 * rnd(i), w + 0.03 * rnd(i + 9), PLANK.map((v) => v * (0.8 + 0.4 * rnd(i * 3))), 0.05);
  }
  // the tub: staves round a short wide barrel near the outer end, water inside; the washboard leaning on it
  const tc = [0.2, 0.07, reach - 0.75];
  tube(b, tc, [tc[0]!, tc[1]! + 0.35, tc[2]!], 0.3, 0.33, 12, 1, (_t, i) => (i % 4 === 0 ? BARK_D : PLANK).map((v) => v * 1.2), false);
  const s0 = b.pos.length / 3;
  b.pos.push(tc[0]!, tc[1]! + 0.28, tc[2]!);
  b.col.push(...WATER);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.pos.push(tc[0]! + Math.cos(a) * 0.31, tc[1]! + 0.28, tc[2]! + Math.sin(a) * 0.31);
    b.col.push(...WATER);
  }
  for (let i = 0; i < 12; i++) b.idx.push(s0, s0 + 1 + ((i + 1) % 12), s0 + 1 + i, s0, s0 + 1 + i, s0 + 1 + ((i + 1) % 12));
  // the washboard: a ribbed board leaning against the tub
  for (let k = 0; k < 7; k++) slab(b, 0.12 + k * 0.08, tc[2]! - 0.36 - k * 0.03, tc[2]! - 0.3 - k * 0.03, tc[0]! - 0.18, tc[0]! + 0.18, (k % 2 ? PLANK : CUTW).map((v) => v * 0.9), 0.04);
  // a bucket by the tub
  tube(b, [-0.45, 0.07, reach - 1.1], [-0.45, 0.34, reach - 1.1], 0.13, 0.15, 8, 1, () => PLANK.map((v) => v * 1.1), false);
  return done(b);
}

export function lineGeometry(len: number, back: number): THREE.BufferGeometry {
  const b = buf();
  const H = 1.9;
  for (const x of [-len / 2, len / 2]) {
    tube(b, [x, -0.2, -back], [x, H, -back], 0.05, 0.04, 5, 1, () => BARK_L);
    // the fork
    for (const d of [-1, 1]) tube(b, [x, H - 0.05, -back], [x + d * 0.12, H + 0.2, -back], 0.03, 0.02, 4, 1, () => BARK_L);
  }
  // the rope, sagging (a catenary-ish parabola, 0.25 m in the middle)
  const N = 10;
  for (let i = 0; i < N; i++) {
    const x0 = -len / 2 + (len * i) / N, x1 = -len / 2 + (len * (i + 1)) / N;
    const y = (x: number) => H + 0.05 - 0.25 * (1 - (2 * x / len) ** 2);
    tube(b, [x0, y(x0), -back], [x1, y(x1), -back], 0.012, 0.012, 3, 1, () => ROPE, false);
  }
  return done(b);
}

/** The rope's height above the poles' foot at x along the line (lineGeometry's sag). */
export function lineY(x: number, len: number): number {
  return 1.95 - 0.25 * (1 - (2 * x / len) ** 2);
}

export function clothGeometry(): THREE.BufferGeometry {
  const b = buf();
  const W = 0.25, H = 0.6, R = 4, C = 3;
  for (let j = 0; j <= R; j++) for (let i = 0; i <= C; i++) {
    b.pos.push(-W + (2 * W * i) / C, -(H * j) / R, 0.01 * Math.sin(i * 2.1 + j));
    const k = 0.92 + 0.12 * rnd(i * 5 + j);
    b.col.push(k, k, k);
  }
  for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
    const a = j * (C + 1) + i, bb = a + 1, c = a + C + 1, d = c + 1;
    b.idx.push(a, c, bb, bb, c, d);
  }
  // two pegs on the line
  for (const x of [-W * 0.8, W * 0.8]) tube(b, [x, -0.06, 0.015], [x, 0.04, 0.015], 0.012, 0.012, 3, 1, () => PLANK);
  return done(b);
}

const TAR = [0.035, 0.028, 0.022], TAR_HI = [0.07, 0.055, 0.04], TWINE = [0.16, 0.13, 0.09], CORK = [0.42, 0.3, 0.15], FISHC = [0.38, 0.4, 0.42];

export function boatGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = 2.1, NU = 14, NV = 10;
  const base = b.pos.length / 3;
  for (let i = 0; i <= NU; i++) {
    const u = -1 + (2 * i) / NU;
    const beam = 0.62 * Math.sqrt(Math.max(0.02, 1 - u ** 4)), depth = 0.48 * (1 - 0.25 * u * u);
    for (let j = 0; j <= NV; j++) {
      const v = -1 + (2 * j) / NV;
      // upturned: the gunwales (v ±1) rest at y 0.3, the keel (v 0) on top
      const y = 0.3 + depth * Math.cos((v * Math.PI) / 2);
      const z = beam * Math.sin((v * Math.PI) / 2);
      b.pos.push(u * L, y + 0.12 * u ** 4, z);
      const strake = j % 2 ? TAR : TAR_HI;
      b.col.push(...(j === NV / 2 ? BARK_D : strake).map((c) => c * (0.85 + 0.3 * rnd(i * 7 + j))));
    }
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = base + i * (NV + 1) + j, bb = a + 1, c = a + NV + 1, d = c + 1;
    b.idx.push(a, c, bb, bb, c, d);
  }
  // the two logs under it, across
  for (const x of [-1.2, 1.2]) log(b, [x, 0.12, -0.85], [x + 0.05, 0.12, 0.85], 0.14, 400 + x);
  // an oar leaning against the hull
  tube(b, [0.4, 0.0, 1.05], [-0.9, 0.95, 0.3], 0.025, 0.025, 4, 1, () => PLANK.map((v) => v * 1.3));
  slab(b, 0.18, 0.95, 1.12, 0.35, 0.75, PLANK.map((v) => v * 1.3), 0.03);
  return done(b);
}

export function netRackGeometry(): THREE.BufferGeometry {
  const b = buf();
  const X = 1.8, H = 1.7;
  for (const x of [-X, X]) {
    tube(b, [x, -0.1, -0.7], [x, H + 0.1, 0], 0.045, 0.04, 5, 1, () => BARK_L);
    tube(b, [x, -0.1, 0.7], [x, H + 0.1, 0], 0.045, 0.04, 5, 1, () => BARK_L);
  }
  tube(b, [-X - 0.3, H, 0], [X + 0.3, H, 0], 0.04, 0.04, 5, 1, () => BARK_L);
  // the net over the pole: down both sides, sagging between the frames; vertical and horizontal twines
  const NX = 14, NY = 6;
  const at = (i: number, j: number, side: number) => {
    const x = -X + 0.1 + ((2 * X - 0.2) * i) / NX;
    const t = j / NY;
    const sag = 0.18 * (1 - ((2 * i) / NX - 1) ** 2);
    return [x, H - 0.02 - t * (H - 0.45) - sag * t, side * (0.06 + 0.5 * t)];
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i <= NX; i++) for (let j = 0; j < NY; j++) tube(b, at(i, j, side), at(i, j + 1, side), 0.008, 0.008, 3, 1, () => TWINE, false);
    for (let j = 1; j <= NY; j++) for (let i = 0; i < NX; i++) tube(b, at(i, j, side), at(i + 1, j, side), 0.008, 0.008, 3, 1, () => TWINE, false);
    // cork floats along the bottom edge
    for (let i = 0; i <= NX; i += 2) {
      const p = at(i, NY, side);
      tube(b, [p[0]! - 0.05, p[1]!, p[2]!], [p[0]! + 0.05, p[1]!, p[2]!], 0.035, 0.035, 5, 1, () => CORK);
    }
  }
  return done(b);
}

export function fishRackGeometry(): THREE.BufferGeometry {
  const b = buf();
  const X = 1.3, H = 1.5;
  for (const x of [-X, X]) {
    tube(b, [x, -0.1, 0], [x, H + 0.05, 0], 0.05, 0.045, 5, 1, () => BARK_L);
    for (const d of [-1, 1]) tube(b, [x, H - 0.05, 0], [x, H + 0.15, d * 0.1], 0.03, 0.02, 4, 1, () => BARK_L);
  }
  tube(b, [-X - 0.2, H, 0], [X + 0.2, H, 0], 0.035, 0.035, 5, 1, () => BARK_L);
  // fish in pairs over the pole (a twine through the gills), heads up, silver backs dark
  for (let k = 0; k < 9; k++) {
    const x = -X + 0.25 + ((2 * X - 0.5) * k) / 8;
    for (const side of [-1, 1]) {
      const len = 0.3 + 0.08 * rnd(k * 2 + side), w = len * 0.22;
      const top = [x, H - 0.04, side * 0.05];
      const s0 = b.pos.length / 3;
      // a flat diamond body with a forked tail at the bottom
      b.pos.push(top[0]!, top[1]!, top[2]!, top[0]! - w, top[1]! - len * 0.4, top[2]! + side * 0.02, top[0]! + w, top[1]! - len * 0.4, top[2]! + side * 0.02, top[0]!, top[1]! - len * 0.85, top[2]! + side * 0.03);
      b.pos.push(top[0]! - w * 0.8, top[1]! - len * 1.05, top[2]! + side * 0.03, top[0]! + w * 0.8, top[1]! - len * 1.05, top[2]! + side * 0.03);
      const c = FISHC.map((v) => v * (0.8 + 0.4 * rnd(k * 5 + side)));
      b.col.push(...c.map((v) => v * 0.5), ...c, ...c, ...c.map((v) => v * 0.8), ...c.map((v) => v * 0.6), ...c.map((v) => v * 0.6));
      b.idx.push(s0, s0 + 1, s0 + 2, s0, s0 + 2, s0 + 1, s0 + 1, s0 + 3, s0 + 2, s0 + 1, s0 + 2, s0 + 3, s0 + 3, s0 + 4, s0 + 5, s0 + 3, s0 + 5, s0 + 4);
    }
  }
  return done(b);
}
