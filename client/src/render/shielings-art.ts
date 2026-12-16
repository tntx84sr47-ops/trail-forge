/**
 * GFX-SHIELINGS art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * S1, in metres, the hut's frame (+z down the slope, the door's side; x along the hut):
 * - shielingHutGeometry: the hut centred at its origin (SHIELING.hut, 4.6 × 3.4 m): thick walls of rough field stones
 *   laid in uneven courses (a little below the ground to 1.5 m), stone gable ends, a turf roof — a thick, sagging
 *   green-brown blanket with a ragged edge hanging over the walls, a few stones on ropes weighing it down — a low door
 *   with a stone lintel and a smoke hole at the ridge.
 * - peatStackGeometry: a stack of cut peats drying by the door (1.5 × 0.9 m, 1 m high), the bricks in neat courses.
 */
import * as THREE from 'three';
import { buf, done, tube } from './burns-art.ts';
import { box, patch } from './riverworks-art.ts';
import { chunk } from './quarry-art.ts';
import { PEAT as PEAT_CUT, SHIELING } from './shielings-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 91.7 + 47.3) * 43758.5453;
  return s - Math.floor(s);
};

const FIELD = [0.25, 0.235, 0.2], FIELD_D = [0.15, 0.14, 0.12], LICHEN = [0.2, 0.21, 0.13];
const TURF = [0.062, 0.07, 0.032], TURF_DRY = [0.115, 0.095, 0.05], TURF_MOSS = [0.05, 0.075, 0.03], SOD = [0.07, 0.05, 0.032], DARK = [0.018, 0.016, 0.014];
const BROWN = [0.2, 0.17, 0.12];
/** A field stone's colour: grey, darker, brownish or lichened, each a little different. */
const stone = (k: number): number[] => {
  const r = rnd(k * 3 + 1), v = 0.75 + 0.5 * rnd(k * 7 + 2);
  const c = r < 0.14 ? LICHEN : r < 0.34 ? FIELD_D.map((q) => q * 1.4) : r < 0.5 ? BROWN : FIELD;
  return c.map((q) => q * v);
};
const PEAT = [0.06, 0.04, 0.026], PEAT_DRY = [0.1, 0.07, 0.045], ROPE = [0.16, 0.13, 0.08];

export function shielingHutGeometry(): THREE.BufferGeometry {
  const b = buf();
  const { w: W, d: D, wall: WH, ridge: RH } = SHIELING.hut;
  const T = 0.62; // the walls' thickness
  // the walls: uneven courses of field stones (boxes of different lengths), from 0.35 m below the ground
  const course = 0.3;
  let k = 0;
  for (let row = 0; row * course < WH + 0.35; row++) {
    const y = -0.35 + row * course + course / 2;
    const shrink = row * 0.012; // battered: a little thinner as it rises
    // along x (the long walls, front and back), and along z (the gable ends, between them)
    for (const side of [-1, 1]) {
      let x = -W / 2 + (row % 2) * 0.3 * rnd(row);
      while (x < W / 2 - 0.05) {
        const len = Math.min(0.45 + 0.5 * rnd(k++), W / 2 - x);
        const c = stone(k);
        box(b, [x + len / 2, y + (rnd(k + 2) - 0.5) * 0.05, side * (D / 2 - T / 2 + (rnd(k + 3) - 0.5) * 0.05)], [len - 0.05, course * (0.8 + 0.25 * rnd(k + 4)), T - shrink * 2 + (rnd(k + 5) - 0.5) * 0.1], c, k, (rnd(k + 6) - 0.5) * 0.08, 0.3);
        x += len;
      }
      let z = -D / 2 + T + (row % 2) * 0.2 * rnd(row + 9);
      while (z < D / 2 - T - 0.02) {
        const len = Math.min(0.4 + 0.45 * rnd(k++), D / 2 - T - z);
        box(b, [side * (W / 2 - T / 2 + (rnd(k + 3) - 0.5) * 0.05), y, z + len / 2], [T - shrink * 2, course * (0.92 + 0.1 * rnd(k + 4)), len - 0.03], stone(k), k, 0, 0.3);
        z += len;
      }
    }
  }
  // the gable ends: stone courses narrowing up to the ridge
  for (const side of [-1, 1]) for (let row = 0; ; row++) {
    const y0 = WH + row * course;
    if (y0 >= RH - 0.15) break;
    const t = (y0 + course / 2 - WH) / (RH - WH);
    const half = (D / 2) * (1 - t);
    box(b, [side * (W / 2 - T / 2), y0 + course / 2, 0], [T - 0.08, course * 0.95, half * 2], rnd(k) < 0.2 ? LICHEN : FIELD, k++, 0, 0.3);
  }
  // the door (front, +z) with its lintel stone and the step; a tiny window hole at the back
  const dx = -0.55, dw = 0.85, dh = 1.25;
  patch(b, dx, dh / 2 - 0.02, D / 2 + 0.005, dw, dh, 1, DARK);
  box(b, [dx, dh + 0.1, D / 2 - T / 2 + 0.02], [dw + 0.55, 0.2, T + 0.08], FIELD_D.map((v) => v * 1.6), 900, 0, 0.1);
  box(b, [dx, 0.02, D / 2 + 0.3], [dw + 0.2, 0.08, 0.5], FIELD, 901, 0, 0.2);
  patch(b, 0.9, 1.05, -D / 2 - 0.005, 0.3, 0.25, -1, DARK);
  // the turf roof: a gable along x; each slope a thick blanket in rows that sag a little between the gables, its
  // lower edge ragged and hanging over the wall heads
  const ov = 0.35, eave = WH - 0.05, NX = 12, NZ = 6, thick = 0.3;
  for (const sz of [-1, 1]) {
    const grid: number[] = [];
    const s0 = b.pos.length / 3;
    for (let j = 0; j <= NZ; j++) {
      const t = j / NZ;
      for (let i = 0; i <= NX; i++) {
        const u = i / NX, x = -W / 2 - ov + (W + 2 * ov) * u;
        const sag = Math.sin(u * Math.PI) * 0.2 * (1 - t * 0.5) + Math.sin(u * 9.1 + t * 5.3 + sz) * 0.04;
        const rag = j === 0 ? (rnd(i * 7 + sz) - 0.5) * 0.3 : 0;
        const z = sz * ((D / 2 + ov) * (1 - t)) + sz * rag;
        const y = eave + (RH - eave) * t - sag + thick + (j === 0 ? -0.12 : 0) + (rnd(i * 13 + j * 5 + sz) - 0.5) * (j === NZ ? 0.04 : 0.13);
        b.pos.push(x, y, z);
        const dry = rnd(i * 3 + j * 17 + sz * 5);
        const c = j === NZ ? TURF_DRY : dry < 0.3 ? TURF_DRY : dry > 0.8 ? TURF_MOSS : TURF;
        const v = 0.75 + 0.5 * rnd(i + j * 11 + sz * 3);
        b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
        grid.push(s0 + j * (NX + 1) + i);
      }
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = s0 + j * (NX + 1) + i, c = a + NX + 1;
      if (sz > 0) b.idx.push(a, a + 1, c + 1, a, c + 1, c);
      else b.idx.push(a, c + 1, a + 1, a, c, c + 1);
    }
    // the blanket's thickness: a brown sod edge along the eave and up both verges
    const edge = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      const s = b.pos.length / 3;
      b.pos.push(x0, y0, z0, x1, y1, z1, x1, y1 - thick, z1, x0, y0 - thick, z0);
      for (let q = 0; q < 4; q++) b.col.push(...SOD.map((v) => v * (0.9 + 0.2 * rnd(q + x0 * 3))));
      b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3, s, s + 2, s + 1, s, s + 3, s + 2);
    };
    for (let i = 0; i < NX; i++) {
      const p = (s0 + i) * 3, q = (s0 + i + 1) * 3;
      edge(b.pos[p]!, b.pos[p + 1]!, b.pos[p + 2]!, b.pos[q]!, b.pos[q + 1]!, b.pos[q + 2]!);
    }
    for (const i of [0, NX]) for (let j = 0; j < NZ; j++) {
      const p = (s0 + j * (NX + 1) + i) * 3, q = (s0 + (j + 1) * (NX + 1) + i) * 3;
      edge(b.pos[p]!, b.pos[p + 1]!, b.pos[p + 2]!, b.pos[q]!, b.pos[q + 1]!, b.pos[q + 2]!);
    }
    // weighted down: two ropes over the roof with a stone hanging at each end
    for (const rx of [-W * 0.22, W * 0.25]) {
      const top = [rx, RH + thick - 0.02, 0], low = [rx, eave + thick * 0.4, sz * (D / 2 + ov * 0.8)];
      tube(b, top, low, 0.025, 0.025, 3, 1, () => ROPE, false);
      chunk(b, [rx, eave - 0.15, sz * (D / 2 + ov + 0.05)], 0.17, FIELD, 950 + Math.round(rx * 10) + sz);
    }
  }
  // the ridge: a roll of turf; the smoke hole: a dark gap with a stone rim, toward one end
  tube(b, [-W / 2 - ov, RH + thick - 0.02, 0], [W / 2 + ov, RH + thick - 0.02, 0], 0.13, 0.13, 5, 1, () => TURF_DRY, true);
  const hx = W * 0.28;
  box(b, [hx, RH + thick + 0.1, 0], [0.42, 0.06, 0.42], DARK, 960, 0, 0);
  for (const [ox, oz] of [[-0.26, 0], [0.26, 0], [0, -0.26], [0, 0.26]]) chunk(b, [hx + ox!, RH + thick + 0.08, oz!], 0.11, FIELD_D.map((v) => v * 1.5), 961 + ox! * 10 + oz! * 5);
  // a few loose stones round the foot
  for (let i = 0; i < 9; i++) {
    const a = rnd(i * 5 + 700) * Math.PI * 2;
    const x = Math.cos(a) * (W / 2 + 0.35), z = Math.sin(a) * (D / 2 + 0.35);
    if (z > 0 && Math.abs(x - dx) < 0.8) continue;
    chunk(b, [x, 0.04, z], 0.1 + 0.08 * rnd(i + 710), rnd(i + 720) < 0.3 ? LICHEN : FIELD, 700 + i);
  }
  return done(b);
}

/** S1: a stack of cut peats drying (1.5 m along x, 0.9 m deep, ~1 m high), each brick a small box, the top course thatched with turves. */
export function peatStackGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = 0.32, Hh = 0.13, Dd = 0.18;
  let k = 0;
  for (let row = 0; row < 7; row++) {
    const inset = row * 0.045, y = row * Hh + Hh / 2;
    const half = 0.75 - inset, depth = 0.45 - inset * 0.7;
    for (let x = -half + (row % 2) * L * 0.5; x < half - 0.05; x += L) {
      const len = Math.min(L, half - x);
      for (let z = -depth; z < depth - 0.02; z += Dd) {
        const c = rnd(k + 3) < 0.4 ? PEAT_DRY : PEAT;
        box(b, [x + len / 2, y, z + Dd / 2], [len - 0.02, Hh - 0.01, Dd - 0.015], c, 500 + k++, (rnd(k) - 0.5) * 0.08, 0.35);
      }
    }
  }
  // a cap of old turves against the rain
  box(b, [0, 7 * Hh + 0.04, 0], [1.05, 0.1, 0.5], TURF, 590, 0.03, 0.4);
  return done(b);
}

// ==== S2: peat cuttings; S3: waymark cairns ====
const CUT = [0.042, 0.028, 0.018], CUT_L = [0.06, 0.04, 0.026], FLOOR = [0.04, 0.034, 0.022], POOL = [0.012, 0.014, 0.016];

/** The geometry's length along x (m): scale x by bank.len / BANK_L. */
export const BANK_L = 10;

/**
 * S2: a peat cutting BANK_L m long (x −5..5): the cut-away floor (−z, 2.6 m deep, dark and wet with a black pool or
 * two and peats spread flat to dry), the spade-cut face (z 0, PEAT_CUT.face high, in courses, tapering out at the ends) and
 * the turf lip over it sloping back down to the ground behind (+z).
 */
export function peatBankGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = BANK_L, F = PEAT_CUT.floor, Hf = PEAT_CUT.face, N = 14;
  const hAt = (u: number) => Hf * Math.min(1, Math.min(u, 1 - u) / 0.09);
  // the floor: a thin slab, its top just above y 0, sunk at the sides
  const s0 = b.pos.length / 3;
  for (let j = 0; j <= 3; j++) for (let i = 0; i <= N; i++) {
    const u = i / N, t = j / 3;
    const end = Math.min(1, Math.min(u, 1 - u) / 0.09);
    b.pos.push(-L / 2 + L * u, 0.07 - (j === 3 || i === 0 || i === N ? 0.25 : 0) + (rnd(i * 5 + j) - 0.5) * 0.04, -F * t * (0.75 + 0.25 * end) - 0.02);
    const c = rnd(i * 3 + j * 7) < 0.12 && j > 0 && j < 3 ? POOL : FLOOR;
    const v = 0.8 + 0.4 * rnd(i + j * 13);
    b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
  }
  for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) {
    const a = s0 + j * (N + 1) + i, c = a + N + 1;
    b.idx.push(a, c, a + 1, a + 1, c, c + 1);
  }
  // the face: three courses of spade cuts, then the turf lip and its slope back to the ground
  for (let row = 0; row < 3; row++) {
    const s = b.pos.length / 3;
    for (let i = 0; i <= N; i++) {
      const u = i / N, h = hAt(u), x = -L / 2 + L * u, jz = (rnd(i * 11 + row) - 0.5) * 0.05;
      b.pos.push(x, (h * row) / 3, jz + 0.04 * row, x, (h * (row + 1)) / 3, jz + 0.04 * (row + 1));
      const c = row % 2 ? CUT_L : CUT, v = 0.8 + 0.4 * rnd(i * 7 + row * 3);
      for (let q = 0; q < 2; q++) b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
    }
    for (let i = 0; i < N; i++) {
      const a = s + i * 2;
      b.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const sl = b.pos.length / 3;
  const LIP = [[0.12, 0.04], [0.3, 0.06], [0.9, -0.12], [1.7, -1]];
  for (let i = 0; i <= N; i++) {
    const u = i / N, h = hAt(u), x = -L / 2 + L * u;
    for (const [z, dy] of LIP) {
      b.pos.push(x, dy! < -0.5 ? -0.05 : h + dy! * (h / Hf) + (rnd(i * 3 + z! * 10) - 0.5) * 0.04, z! + (dy! < -0.5 ? 0 : 0.0));
      const c = z! < 0.2 ? SOD : rnd(i + z! * 7) < 0.35 ? TURF_DRY : TURF;
      const v = 0.85 + 0.3 * rnd(i * 5 + z! * 3);
      b.col.push(c[0]! * v, c[1]! * v, c[2]! * v);
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < LIP.length - 1; k++) {
    const a = sl + i * LIP.length + k, c = a + LIP.length;
    b.idx.push(a, a + 1, c, c, a + 1, c + 1);
  }
  // peats spread flat on the floor to dry, in rows
  let k = 0;
  for (let r = 0; r < 2; r++) for (let x = -L / 2 + 1.2; x < L / 2 - 1.2; x += 0.42) {
    if (rnd(k + 400) < 0.3) { k++; continue; }
    box(b, [x + (rnd(k + 401) - 0.5) * 0.1, 0.07, -0.8 - r * 0.9 + (rnd(k + 402) - 0.5) * 0.12], [0.3, 0.08, 0.16], rnd(k + 403) < 0.5 ? PEAT_DRY : PEAT, 400 + k, (rnd(k + 404) - 0.5) * 0.5, 0.3);
    k++;
  }
  return done(b);
}

/** S2: a rickle — peats set criss-cross in a little stack to dry (~0.7 m across, ~0.6 m high). */
export function rickleGeometry(): THREE.BufferGeometry {
  const b = buf();
  let k = 0;
  for (let layer = 0; layer < 5; layer++) {
    const n = Math.max(1, 3 - Math.floor(layer / 2)), yaw = layer % 2 ? Math.PI / 2 : 0, y = 0.06 + layer * 0.115;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 0.2;
      box(b, [Math.sin(yaw) * off + (rnd(k) - 0.5) * 0.04, y, layer % 2 ? 0 : off], [0.34, 0.11, 0.15], rnd(k + 9) < 0.5 ? PEAT_DRY : PEAT, 600 + k, yaw + (rnd(k + 3) - 0.5) * 0.25, 0.35);
      k++;
    }
  }
  return done(b);
}

/** S3: a waymark cairn — field stones piled in narrowing rings to about 1.1 m, a long stone standing on top. */
export function cairnGeometry(): THREE.BufferGeometry {
  const b = buf();
  // a core of big stones, then courses round it, each narrower and smaller: a solid, rounded pile
  const rings: [number, number, number, number][] = [[7, 0.34, 0.14, 0.22], [6, 0.27, 0.38, 0.2], [5, 0.19, 0.6, 0.17], [4, 0.11, 0.8, 0.14]];
  let k = 800;
  const grey = (n: number) => stone(n).map((q) => q * 0.8);
  for (const [y, r] of [[0.15, 0.3], [0.42, 0.25], [0.66, 0.19]] as const) chunk(b, [0, y, 0], r, grey(k), k++);
  for (const [n, r, y, s] of rings) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + y * 3;
    chunk(b, [Math.cos(a) * r, y, Math.sin(a) * r], s * (0.85 + 0.3 * rnd(k)), grey(k), k);
    k++;
  }
  box(b, [0.02, 1.05, 0], [0.14, 0.4, 0.11], grey(k + 1), k + 1, 0.4, 0.2);
  return done(b);
}
