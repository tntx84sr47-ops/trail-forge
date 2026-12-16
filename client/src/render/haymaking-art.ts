/**
 * GFX-HAYMAKING art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * - stubbleGeometry: built per meadow by the renderer from the ground heights: the mown swaths, pale short stubble
 *   with a faint darker line where each scythe pass ended (it lies just over the ground, polygon-offset).
 * - windrowGeometry: a windrow WINDROW_L m long along z (scale z by the row's length / WINDROW_L): a low, lumpy,
 *   rounded ridge of cut hay, greener at the base.
 * - haycockGeometry: a haycock (1.4 m across, 1.3 m high), a rounded cone of combed hay with a twist at the top.
 * - hayrickGeometry: the big rick by the village (HAY.rick: 5.2 × 3.4 m, 3.6 m to the ridge), a loaf of hay with
 *   straight sides and a thatched ridge, roped down with stones hanging at the eaves, a ladder leaning on it.
 * - hayRackGeometry (H3): a drying rack, RACK.len m along z: posts, four rails, the hay hung over them.
 * - mowersToolsGeometry (H3): a scythe and a wooden hay rake lying on the stubble.
 */
import * as THREE from 'three';
import { buf, done, tube, type Buf } from './burns-art.ts';
import { box } from './riverworks-art.ts';
import { chunk } from './quarry-art.ts';
import { HAY, RACK } from './haymaking-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 53.3 + 19.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Cured hay (pale green-gold), fresh-cut hay (greener), stubble, thatch, rope, ladder wood. */
const HAY_DRY = [0.56, 0.46, 0.19], HAY_GREEN = [0.36, 0.37, 0.13], STUBBLE = [0.25, 0.31, 0.1], THATCH = [0.24, 0.18, 0.08];
const ROPE = [0.16, 0.13, 0.08], WOOD = [0.2, 0.14, 0.08], STONE = [0.22, 0.21, 0.18];

const mix = (a: number[], b: number[], t: number): number[] => a.map((v, i) => v + (b[i]! - v) * t);

export const WINDROW_L = 10;

/** A lumpy ridge (half-ellipse section) along z, from z0 to z1, base width w, height h. */
function ridge(b: Buf, z0: number, z1: number, w: number, h: number, k: number, colour: (t: number, j: number) => number[]): void {
  const S = 7, N = Math.max(2, Math.round((z1 - z0) / 0.5));
  const base = b.pos.length / 3;
  for (let j = 0; j <= N; j++) {
    const z = z0 + ((z1 - z0) * j) / N;
    const end = Math.min(1, Math.min(j, N - j) / 1.5);
    const lump = 0.8 + 0.4 * rnd(k + j * 3), wob = (rnd(k + j * 5) - 0.5) * 0.12;
    for (let i = 0; i <= S; i++) {
      const a = (i / S) * Math.PI;
      const x = -Math.cos(a) * (w / 2) * (0.6 + 0.4 * end) + wob;
      const y = Math.sin(a) * h * lump * (0.3 + 0.7 * end);
      b.pos.push(x, y, z);
      const c = colour(Math.sin(a), j);
      const v = 0.85 + 0.3 * rnd(k + j * 7 + i);
      b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
    }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < S; i++) {
    const a = base + j * (S + 1) + i, c = a + S + 1;
    b.idx.push(a, c, a + 1, a + 1, c, c + 1);
  }
}

export function windrowGeometry(): THREE.BufferGeometry {
  const b = buf();
  ridge(b, -WINDROW_L / 2, WINDROW_L / 2, 1.0, 0.42, 100, (t) => mix(HAY_GREEN, HAY_DRY, 0.35 + 0.5 * t));
  // stray wisps either side
  for (let i = 0; i < 14; i++) {
    const z = -WINDROW_L / 2 + WINDROW_L * rnd(i + 200), x = (rnd(i + 210) < 0.5 ? -1 : 1) * (0.42 + 0.2 * rnd(i + 220));
    box(b, [x, 0.03, z], [0.25, 0.04, 0.6], HAY_DRY, 230 + i, rnd(i + 240) * 3, 0.3);
  }
  return done(b);
}

/** A rounded cone (rings of S sides), radius profile r(t) for t 0 → 1 up to height H. */
function dome(b: Buf, H: number, prof: (t: number) => number, k: number, colour: (t: number, i: number) => number[], rings = 6, S = 10): void {
  const base = b.pos.length / 3;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings;
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2 + j * 0.3;
      const r = prof(t) * (0.9 + 0.2 * rnd(k + j * S + i));
      b.pos.push(Math.cos(a) * r, t * H, Math.sin(a) * r);
      const c = colour(t, i), v = 0.85 + 0.3 * rnd(k + 300 + j * S + i);
      b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < S; i++) {
    const a = base + j * S + i, a1 = base + j * S + ((i + 1) % S), c = a + S, c1 = a1 + S;
    b.idx.push(a, c, a1, a1, c, c1);
  }
  const top = b.pos.length / 3;
  b.pos.push(0, H + 0.05, 0);
  b.col.push(...colour(1, 0));
  for (let i = 0; i < S; i++) b.idx.push(base + rings * S + i, top, base + rings * S + ((i + 1) % S));
}

export function haycockGeometry(): THREE.BufferGeometry {
  const b = buf();
  dome(b, 1.35, (t) => 0.72 * Math.pow(Math.max(0, 1 - t), 0.75) * (1 + 0.12 * Math.sin(t * Math.PI)) + 0.04, 400, (t) => mix(HAY_GREEN, HAY_DRY, 0.65 + 0.35 * t), 7, 12);
  // the twisted top knot and a skirt of loose hay
  tube(b, [0, 1.25, 0], [0.05, 1.55, 0.03], 0.09, 0.025, 5, 1, () => HAY_DRY);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rnd(i + 450);
    box(b, [Math.cos(a) * 0.72, 0.04, Math.sin(a) * 0.72], [0.35, 0.05, 0.18], HAY_DRY, 460 + i, -a, 0.3);
  }
  return done(b);
}

export function hayrickGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = HAY.rick.len, W = HAY.rick.wid, wall = 2.3, top = 3.6;
  // the body: straight, slightly bellied sides (rows of a rounded box), the hay combed down
  const NZ = 10, rows = 5;
  for (const side of [-1, 1]) {
    const base = b.pos.length / 3;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, y = wall * t, bulge = Math.sin(t * Math.PI) * 0.22 + 0.35 * t - 0.15;
      for (let j = 0; j <= NZ; j++) {
        const z = -L / 2 + (L * j) / NZ;
        b.pos.push(side * (W / 2 + bulge + (rnd(r * 13 + j + side) - 0.5) * 0.06), y, z);
        const c = mix(HAY_DRY, HAY_GREEN, 0.1 + 0.2 * rnd(r * 7 + j * 3 + side)), v = 0.85 + 0.3 * rnd(r + j * 5 + side * 9);
        b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
      }
    }
    for (let r = 0; r < rows; r++) for (let j = 0; j < NZ; j++) {
      const a = base + r * (NZ + 1) + j, c = a + NZ + 1;
      if (side > 0) b.idx.push(a, a + 1, c, c, a + 1, c + 1);
      else b.idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
  }
  // the ends: rounded (half-domes squeezed)
  for (const sz of [-1, 1]) {
    const base = b.pos.length / 3, S = 8;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, y = wall * t, bulge = Math.sin(t * Math.PI) * 0.22 + 0.35 * t - 0.15;
      for (let i = 0; i <= S; i++) {
        const a = (i / S) * Math.PI;
        b.pos.push(-Math.cos(a) * (W / 2 + bulge), y, sz * (L / 2 + Math.sin(a) * (0.5 + bulge)));
        const c = mix(HAY_DRY, HAY_GREEN, 0.1 + 0.2 * rnd(r * 5 + i + sz)), v = 0.85 + 0.3 * rnd(r * 3 + i * 7 + sz);
        b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
      }
    }
    for (let r = 0; r < rows; r++) for (let i = 0; i < S; i++) {
      const a = base + r * (S + 1) + i, c = a + S + 1;
      if (sz > 0) b.idx.push(a, c, a + 1, a + 1, c, c + 1);
      else b.idx.push(a, a + 1, c, c, a + 1, c + 1);
    }
  }
  // the thatched roof: two slopes from the eaves (overhanging) to the ridge, hipped at the ends
  const ov = 0.35, eave = wall - 0.1;
  const P = (x: number, y: number, z: number) => [x, y, z];
  const quad = (p: number[][], c: number[], k: number) => {
    const s = b.pos.length / 3;
    p.forEach((q, i) => {
      b.pos.push(q[0]!, q[1]!, q[2]!);
      const v = 0.85 + 0.3 * rnd(k + i);
      b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
    });
    b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3, s, s + 2, s + 1, s, s + 3, s + 2);
  };
  const ex = W / 2 + 0.2 + ov, ez = L / 2 + 0.5 + ov, rz = L / 2 - 0.6;
  for (let r = 0; r < 4; r++) {
    const t0 = r / 4, t1 = (r + 1) / 4;
    const y0 = eave + (top - eave) * t0, y1 = eave + (top - eave) * t1;
    const x0 = ex * (1 - t0), x1 = ex * (1 - t1), z0 = ez + (rz - ez) * t0, z1 = ez + (rz - ez) * t1;
    for (const sx of [-1, 1]) quad([P(sx * x0, y0, -z0), P(sx * x0, y0, z0), P(sx * x1, y1, z1), P(sx * x1, y1, -z1)], THATCH.map((v) => v * (0.9 + 0.1 * r)), 600 + r * 10 + sx);
    for (const sz of [-1, 1]) quad([P(-x0, y0, sz * z0), P(x0, y0, sz * z0), P(x1, y1, sz * z1), P(-x1, y1, sz * z1)], THATCH.map((v) => v * (0.85 + 0.1 * r)), 650 + r * 10 + sz);
  }
  tube(b, [0, top + 0.05, -rz - 0.1], [0, top + 0.05, rz + 0.1], 0.12, 0.12, 5, 1, () => THATCH, true);
  // ropes over the thatch with stones hanging at the eaves
  for (const z of [-L * 0.3, 0, L * 0.3]) for (const sx of [-1, 1]) {
    tube(b, [0, top + 0.12, z], [sx * ex, eave + 0.05, z], 0.025, 0.025, 3, 1, () => ROPE, false);
    tube(b, [sx * ex, eave + 0.05, z], [sx * ex, eave - 0.6, z], 0.02, 0.02, 3, 1, () => ROPE, false);
    chunk(b, [sx * ex, eave - 0.72, z], 0.15, STONE, 700 + Math.round(z * 10) + sx);
  }
  // a ladder leaning on the side
  const lx = W / 2 + 0.2, ly = 2.6, foot = 1.4;
  for (const dz of [-0.22, 0.22]) tube(b, [lx + foot, 0, -1 + dz], [lx, ly, -1 + dz], 0.04, 0.035, 4, 1, () => WOOD, false);
  for (let i = 1; i < 8; i++) {
    const t = i / 8;
    tube(b, [lx + foot * (1 - t), ly * t, -1.24], [lx + foot * (1 - t), ly * t, -0.76], 0.025, 0.025, 3, 1, () => WOOD, false);
  }
  return done(b);
}

/** The stubble's colour for a point on a mown swath: `u` 0 → 1 across the swath. */
export function stubbleColour(u: number, k: number, swath = 0): [number, number, number] {
  // each swath lies the way its scythe pass laid it: alternate passes catch the light differently
  const edge = Math.min(u, 1 - u) < 0.08 ? 0.82 : 1;
  const v = (0.9 + 0.2 * rnd(k)) * edge * (swath % 2 ? 1.1 : 0.94);
  return [STUBBLE[0]! * v, STUBBLE[1]! * v, STUBBLE[2]! * v];
}

// ==== H3: hay racks and the tools ====
/** A drying rack RACK.len m along z: leaning posts every 2 m, four rails, the hay hung over them in a ragged wall. */
export function hayRackGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = RACK.len, H = 1.75;
  for (let i = 0; i <= 4; i++) {
    const z = -L / 2 + (L * i) / 4, lean = (rnd(i + 900) - 0.5) * 0.12;
    tube(b, [lean, -0.3, z], [-lean, H + 0.15, z + (rnd(i + 910) - 0.5) * 0.08], 0.05, 0.04, 4, 1, () => WOOD, false);
  }
  const rails = [0.45, 0.85, 1.25, 1.65];
  for (const y of rails) tube(b, [0, y, -L / 2 - 0.1], [0, y, L / 2 + 0.1], 0.03, 0.03, 4, 1, () => WOOD, false);
  // the hay: over each rail, bundle by bundle, a bulging fold hanging down both sides with a ragged lower edge and a
  // gap of shadow above the rail below; tufts sticking up along the top rail
  const N = 18;
  for (let r = 0; r < rails.length; r++) {
    const y = rails[r]!, yLow = (r ? rails[r - 1]! : 0.05) + 0.16;
    for (const side of [-1, 1]) {
      const s0 = b.pos.length / 3;
      for (let j = 0; j <= N; j++) {
        const z = -L / 2 + 0.15 + ((L - 0.3) * j) / N;
        const bundle = Math.floor(j / 2), k = bundle * 13 + r * 31 + (side > 0 ? 7 : 0);
        const rag = (rnd(j * 7 + r * 31 + side) - 0.5) * 0.22, bulge = 0.16 + 0.1 * rnd(k);
        const yy = yLow + rag;
        b.pos.push(side * 0.04, y + 0.07, z, side * bulge, (y + yy) / 2 + 0.04, z + (rnd(k + 1) - 0.5) * 0.05, side * (bulge * 0.7), yy, z);
        const c = mix(HAY_DRY, HAY_GREEN, 0.1 + 0.45 * rnd(k + 2));
        b.col.push(...c.map((v) => v * 1.05), ...c, ...c.map((v) => v * 0.75));
      }
      for (let j = 0; j < N; j++) for (let q = 0; q < 2; q++) {
        const a0 = s0 + j * 3 + q, a1 = a0 + 3;
        if (side > 0) b.idx.push(a0, a1, a0 + 1, a0 + 1, a1, a1 + 1);
        else b.idx.push(a0, a0 + 1, a1, a0 + 1, a1 + 1, a1);
      }
    }
  }
  for (let i = 0; i < 22; i++) {
    const z = -L / 2 + 0.3 + (L - 0.6) * rnd(i + 950), lean = (rnd(i + 960) - 0.5) * 0.5;
    tube(b, [0, rails[3]! + 0.05, z], [lean * 0.4, rails[3]! + 0.18 + 0.12 * rnd(i + 970), z + lean * 0.2], 0.06, 0.015, 4, 1, () => HAY_DRY, false);
  }
  return done(b);
}

/** The scythe (snath with two grips, a long curved blade) and a wooden hay rake, lying on the stubble. */
export function mowersToolsGeometry(): THREE.BufferGeometry {
  const b = buf();
  const IRON = [0.11, 0.11, 0.12];
  // the scythe: the snath along z, a little S-bent, the blade curving off its foot along +x
  tube(b, [0, 0.05, -0.9], [0.06, 0.06, 0], 0.025, 0.025, 4, 1, () => WOOD, false);
  tube(b, [0.06, 0.06, 0], [0, 0.07, 0.75], 0.025, 0.022, 4, 1, () => WOOD, false);
  for (const z of [-0.25, 0.35]) tube(b, [0.03, 0.06, z], [0.03, 0.2, z], 0.018, 0.018, 3, 1, () => WOOD, false);
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6, t1 = (i + 1) / 6;
    const p = (t: number) => [0.02 + t * 0.75, 0.04, -0.9 - Math.sin(t * 1.4) * 0.2];
    const a = p(t0), c = p(t1);
    const s = b.pos.length / 3, w0 = 0.07 * (1 - t0 * 0.8), w1 = 0.07 * (1 - t1 * 0.8);
    b.pos.push(a[0]!, a[1]!, a[2]!, c[0]!, c[1]!, c[2]!, c[0]!, c[1]!, c[2]! + w1, a[0]!, a[1]!, a[2]! + w0);
    for (let q = 0; q < 4; q++) b.col.push(...IRON);
    b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3, s, s + 2, s + 1, s, s + 3, s + 2);
  }
  // the rake: a long handle along z beside it, the head across with its wooden teeth
  tube(b, [0.55, 0.04, -0.6], [0.55, 0.04, 1.2], 0.022, 0.022, 4, 1, () => WOOD, false);
  tube(b, [0.25, 0.05, 1.2], [0.85, 0.05, 1.2], 0.03, 0.03, 4, 1, () => WOOD, false);
  for (let i = 0; i < 9; i++) {
    const x = 0.28 + (i * 0.54) / 8;
    tube(b, [x, 0.05, 1.2], [x, 0.04, 1.33], 0.01, 0.008, 3, 1, () => WOOD, false);
  }
  return done(b);
}
