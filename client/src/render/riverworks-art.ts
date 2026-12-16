/**
 * GFX-RIVERWORKS art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * R1, the watermill (in metres; +z toward the water):
 * - millHouseGeometry: the mill house centred at its origin (7 × 5.4 m): a rubble-stone ground storey, a plank upper
 *   storey, a shingled gable roof along x (ridge 6.6 m), a door and a small window landward (−z), a shuttered window
 *   and the axle's hole on the water side (+z), a spare millstone leaning by the door.
 * - millWheelGeometry: the undershot wheel (radius 2.1 m, 1 m wide) in the x–y plane, its axle along z: two rims,
 *   eight spokes a side, sixteen paddles; turned in the vertex shader (millWheelMaterial).
 * - wheelFrameGeometry: what holds it (static): the axle from the house wall out to a stone pier in the water, the
 *   wheel pit's two low stone walls.
 * - foamGeometry: the white water churned by the paddles (colour with alpha), flat at the surface.
 */
import * as THREE from 'three';
import { buf, done, tube, type Buf } from './burns-art.ts';
import { MILL } from './riverworks-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const STONE = [0.24, 0.225, 0.19], STONE_D = [0.12, 0.11, 0.095], PLANK = [0.2, 0.135, 0.075], PLANK_L = [0.28, 0.2, 0.11];
const SHINGLE = [0.085, 0.07, 0.06], DARK = [0.02, 0.018, 0.016], WET = [0.1, 0.085, 0.06], IRON = [0.05, 0.05, 0.055];

/** A box (24 vertices) centred at c, size s, turned by yaw about y; shades per face. */
export function box(b: Buf, c: number[], s: number[], colour: number[], k: number, yaw = 0, mottle = 0.2): void {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const P = (x: number, y: number, z: number): number[] => [c[0]! + x * cy + z * sy, c[1]! + y, c[2]! - x * sy + z * cy];
  const hx = s[0]! / 2, hy = s[1]! / 2, hz = s[2]! / 2;
  const faces: [number[][], number][] = [
    [[[-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz]], 1.1],
    [[[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], 0.6],
    [[[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], 0.95],
    [[[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], 0.9],
    [[[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], 1],
    [[[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], 0.88],
  ];
  faces.forEach(([vs, shade], f) => {
    const base = b.pos.length / 3;
    vs.forEach((v, j) => {
      b.pos.push(...P(v[0]!, v[1]!, v[2]!));
      const w = shade * (1 - mottle / 2 + mottle * rnd(k * 11 + f * 4 + j));
      b.col.push(colour[0]! * w, colour[1]! * w, colour[2]! * w);
    });
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
}

/** A flat quad on a wall (a door, a window), facing +z (nz = 1) or −z (nz = −1). */
export function patch(b: Buf, cx: number, cy: number, z: number, w: number, h: number, nz: number, colour: number[]): void {
  const s = b.pos.length / 3;
  b.pos.push(cx - w / 2, cy - h / 2, z, cx + w / 2, cy - h / 2, z, cx + w / 2, cy + h / 2, z, cx - w / 2, cy + h / 2, z);
  for (let i = 0; i < 4; i++) b.col.push(...colour);
  if (nz > 0) b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
  else b.idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
}

export function millHouseGeometry(): THREE.BufferGeometry {
  const b = buf();
  const W = MILL.house.w, D = MILL.house.d;
  // the stone storey: courses of slightly different stones (rows of boxes), from below the ground up to 2.3 m
  for (let row = 0; row < 6; row++) {
    const y = -0.9 + row * 0.55, h = 0.56;
    box(b, [0, y + h / 2, 0], [W, h, D], row % 2 ? STONE : STONE.map((v) => v * 0.9), row * 7, 0, 0.35);
  }
  // corner quoins, a little proud
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) {
    box(b, [sx * (W / 2 - 0.15), 0.1 + k * 0.55 + (k % 2) * 0.05, sz * (D / 2 - 0.15)], [0.36 + (k % 2) * 0.2, 0.5, 0.36 + ((k + 1) % 2) * 0.2], STONE.map((v) => v * 1.25), 40 + k + sx * 3 + sz * 5, 0, 0.1);
  }
  // the timber storey: planks in courses, overhanging a hand
  for (let row = 0; row < 7; row++) {
    const y = 2.35 + row * 0.3;
    box(b, [0, y + 0.15, 0], [W + 0.2, 0.3, D + 0.2], row % 2 ? PLANK : PLANK_L, 60 + row, 0, 0.25);
  }
  // the gables (triangles at ±x) and the roof: two slopes of shingle along x, a ridge board
  const eave = 4.45, ridge = 6.6, ov = 0.55;
  for (const sx of [-1, 1]) {
    const s = b.pos.length / 3, x = sx * (W / 2 + 0.1);
    b.pos.push(x, eave, -D / 2 - 0.1, x, eave, D / 2 + 0.1, x, ridge - 0.08, 0);
    for (let i = 0; i < 3; i++) b.col.push(...PLANK);
    if (sx > 0) b.idx.push(s, s + 2, s + 1);
    else b.idx.push(s, s + 1, s + 2);
  }
  const roofRows = 6;
  for (const sz of [-1, 1]) for (let r = 0; r < roofRows; r++) {
    const t0 = r / roofRows, t1 = (r + 1) / roofRows;
    const z0 = sz * (D / 2 + ov) * (1 - t0), z1 = sz * (D / 2 + ov) * (1 - t1);
    const y0 = eave - 0.25 + (ridge - eave + 0.25) * t0, y1 = eave - 0.25 + (ridge - eave + 0.25) * t1;
    const s = b.pos.length / 3;
    // each course a little lifted at its lower edge (the shingles overlap)
    b.pos.push(-W / 2 - ov, y0 + 0.05, z0, W / 2 + ov, y0 + 0.05, z0, W / 2 + ov, y1, z1, -W / 2 - ov, y1, z1);
    const c = SHINGLE.map((v) => v * (0.85 + 0.3 * rnd(r * 3 + sz)));
    for (let i = 0; i < 4; i++) b.col.push(...c);
    if (sz > 0) b.idx.push(s, s + 1, s + 2, s, s + 2, s + 3);
    else b.idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
  }
  box(b, [0, ridge + 0.02, 0], [W + 2 * ov, 0.14, 0.2], PLANK, 80);
  // landward: the door and a window; water side: a shuttered window and the axle's hole
  patch(b, -1.2, 1.0, -D / 2 - 0.02, 1.1, 2.0, -1, DARK);
  box(b, [-1.2, 2.07, -D / 2 - 0.08], [1.4, 0.16, 0.2], PLANK, 81);
  patch(b, 1.6, 3.2, -D / 2 - 0.12, 0.7, 0.6, -1, DARK);
  patch(b, -1.8, 3.2, D / 2 + 0.12, 0.7, 0.6, 1, DARK);
  box(b, [-2.3, 3.2, D / 2 + 0.16], [0.35, 0.65, 0.05], PLANK_L, 82);
  patch(b, MILL.wheel.x, 1.0, D / 2 + 0.02, 0.5, 0.5, 1, DARK);
  // a spare millstone leaning by the door
  const ms = b.pos.length / 3, S = 14, R = 0.62, th = 0.22;
  const mx = 1.3, mz = -D / 2 - 0.5, lean = 0.25;
  for (const side of [0, 1]) for (let i = 0; i < S; i++) {
    const a = (i / S) * Math.PI * 2;
    const x = Math.cos(a) * R, y = Math.sin(a) * R + R;
    const zz = side * th - th / 2;
    b.pos.push(mx + x, y * Math.cos(lean), mz + zz - y * Math.sin(lean));
    b.col.push(...STONE.map((v) => v * (1.15 + 0.15 * rnd(i))));
  }
  for (let i = 0; i < S; i++) {
    const a = ms + i, c = ms + ((i + 1) % S);
    b.idx.push(a, c, a + S, c, c + S, a + S);
    if (i > 0 && i < S - 1) { b.idx.push(ms, ms + i + 1, ms + i); b.idx.push(ms + S, ms + S + i, ms + S + i + 1); }
  }
  return done(b);
}

export function millWheelGeometry(): THREE.BufferGeometry {
  const b = buf();
  const R = MILL.wheel.r, Wd = MILL.wheel.w, N = 16;
  const wood = (k: number) => () => WET.map((v) => v * (0.85 + 0.3 * rnd(k)));
  for (const z of [-Wd / 2, Wd / 2]) {
    // the rim: a ring of short straight pieces
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      tube(b, [Math.cos(a0) * R * 0.86, Math.sin(a0) * R * 0.86, z], [Math.cos(a1) * R * 0.86, Math.sin(a1) * R * 0.86, z], 0.07, 0.07, 4, 1, wood(i), false);
    }
    // spokes
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      tube(b, [0, 0, z], [Math.cos(a) * R * 0.86, Math.sin(a) * R * 0.86, z], 0.06, 0.05, 4, 1, wood(20 + i), false);
    }
  }
  // the hub
  tube(b, [0, 0, -Wd / 2 - 0.15], [0, 0, Wd / 2 + 0.15], 0.24, 0.24, 8, 1, () => WET.map((v) => v * 0.8));
  // the paddles: boards across the width, standing out radially past the rim
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * Math.PI * 2, rm = R * 0.93;
    const cx = Math.cos(a) * rm, cy = Math.sin(a) * rm;
    const s = b.pos.length / 3, l = R * 0.16, t = 0.04;
    const ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux;
    for (const [dl, dt] of [[-l, -t], [l, -t], [l, t], [-l, t]] as const) for (const z of [-Wd / 2 - 0.05, Wd / 2 + 0.05]) {
      b.pos.push(cx + ux * dl + vx * dt, cy + uy * dl + vy * dt, z);
      b.col.push(...PLANK.map((v) => v * (0.8 + 0.4 * rnd(i + 40))));
    }
    // vertices: (corner k, z0/z1) at s + k*2 + zi
    const q = (k: number, zi: number) => s + k * 2 + zi;
    for (let k = 0; k < 4; k++) {
      const k1 = (k + 1) % 4;
      b.idx.push(q(k, 0), q(k1, 0), q(k1, 1), q(k, 0), q(k1, 1), q(k, 1));
    }
  }
  return done(b);
}

/** The wheel turns: in the vertex shader, about its axle (local z), one turn in `period` seconds. */
export function millWheelMaterial(time: { value: number }, period = 7): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTfTime = time;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTfTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    float tfA = uTfTime * ${(2 * Math.PI / period).toFixed(5)};
    float tfC = cos(tfA), tfS = sin(tfA);
    transformed.xy = vec2(tfC * transformed.x - tfS * transformed.y, tfS * transformed.x + tfC * transformed.y);
  }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  {
    float tfA = uTfTime * ${(2 * Math.PI / period).toFixed(5)};
    float tfC = cos(tfA), tfS = sin(tfA);
    objectNormal.xy = vec2(tfC * objectNormal.x - tfS * objectNormal.y, tfS * objectNormal.x + tfC * objectNormal.y);
  }`);
  };
  m.customProgramCacheKey = () => 'tf-riverworks-wheel';
  return m;
}

/** What holds the wheel, in the mill's frame relative to the axle's centre: the axle back to the house, the pier, the pit walls. */
export function wheelFrameGeometry(toHouse: number): THREE.BufferGeometry {
  const b = buf();
  const Wd = MILL.wheel.w;
  tube(b, [0, 0, -toHouse], [0, 0, Wd / 2 + 0.6], 0.12, 0.12, 6, 1, () => WET, true);
  for (const z of [-Wd / 2 - 0.25, Wd / 2 + 0.25]) tube(b, [0, 0, z], [0, 0, z + 0.08], 0.2, 0.2, 6, 1, () => IRON, false);
  // the outer pier: a stone block in the water carrying the axle's end
  box(b, [0, -1.2, Wd / 2 + 0.6], [0.9, 2.2, 0.7], STONE_D, 90, 0, 0.3);
  // the pit walls: low stone walls along x either side of the wheel, from the bank out into the stream
  // their tops just above the water (the axle stands r − 0.5 above it)
  const top = -(MILL.wheel.r - 0.5) + 0.35;
  for (const z of [-Wd / 2 - 0.45, Wd / 2 + 1.05]) box(b, [0, top - 0.95, z], [MILL.wheel.r * 2.6, 1.9, 0.4], STONE_D, 91 + z, 0, 0.35);
  return done(b);
}

/** White water where the paddles dip (colour with alpha), flat at y 0, centred under the axle, longer downstream (+x). */
export function foamGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const S = 24, RINGS = 4;
  pos.push(0.8, 0, 0);
  col.push(0.75, 0.78, 0.78, 0.8);
  for (let j = 1; j <= RINGS; j++) for (let i = 0; i < S; i++) {
    const a = (i / S) * Math.PI * 2, t = j / RINGS;
    const rx = (Math.cos(a) > 0 ? 3.4 : 1.6) * t * (0.85 + 0.3 * rnd(i * 5 + j)), rz = 0.75 * t;
    pos.push(0.8 + Math.cos(a) * rx, 0, Math.sin(a) * rz);
    const al = j === RINGS ? 0 : 0.75 * (1 - t) + 0.1 * rnd(i + j * 9);
    col.push(0.75, 0.78, 0.78, al);
  }
  for (let i = 0; i < S; i++) idx.push(0, 1 + ((i + 1) % S), 1 + i);
  for (let j = 0; j < RINGS - 1; j++) for (let i = 0; i < S; i++) {
    const a = 1 + j * S + i, c = 1 + j * S + ((i + 1) % S);
    idx.push(a, c, a + S, c, c + S, a + S);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const RIVER_STONE = [0.2, 0.19, 0.165], MOSS_W = [0.06, 0.085, 0.035], TROD = [0.09, 0.07, 0.045];

/**
 * R2: a stepping stone (radius ~0.4 m): a rounded boulder with a flat, worn top (paler, at y 0) and wet dark sides
 * reaching 0.9 m down into the riverbed, a little moss at the waterline.
 */
export function steppingStoneGeometry(): THREE.BufferGeometry {
  const b = buf();
  const S = 10;
  const rings: [number, number, number[]][] = [[0, 0.02, RIVER_STONE.map((v) => v * 1.5)], [0.3, 0, RIVER_STONE.map((v) => v * 1.35)], [0.4, -0.08, RIVER_STONE], [0.44, -0.22, MOSS_W], [0.42, -0.5, WET], [0.36, -0.9, WET]];
  const base = b.pos.length / 3;
  rings.forEach(([r, y, c], j) => {
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2, n = j === 0 ? 0 : 0.88 + 0.24 * rnd(i * 7 + j);
      b.pos.push(Math.cos(a) * r * n * 1.12, y, Math.sin(a) * r * n * 0.9);
      b.col.push(...c.map((v) => v * (0.85 + 0.3 * rnd(i * 3 + j * 5))));
    }
  });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < S; i++) {
    const a = base + j * S + i, c = base + j * S + ((i + 1) % S);
    b.idx.push(a, a + S, c, c, a + S, c + S);
  }
  return done(b);
}

/** R2: the trodden path up each bank from the ford (colour with alpha), draped on the ground. */
export function fordPathGeometry(list: readonly { x: number; z: number; yaw: number; width: number }[], h: (x: number, z: number) => number, len: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const at = (f: { x: number; z: number; yaw: number }, lx: number, lz: number) => {
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw);
    return { x: f.x + lx * c + lz * s, z: f.z - lx * s + lz * c };
  };
  list.forEach((f, fi) => {
    for (const sgn of [-1, 1]) {
      const R = Math.round(len / 0.5);
      const base = pos.length / 3;
      for (let j = 0; j <= R; j++) {
        const t = j / R, lz = sgn * (f.width / 2 - 0.2 + len * t);
        // it wanders a little and narrows as it goes
        const lx = Math.sin(t * 2.6 + fi + sgn) * 0.35;
        for (const side of [-1, 0, 1]) {
          const w = side * (0.55 - 0.2 * t) * (0.9 + 0.2 * rnd(fi * 31 + j * 3 + side));
          const p = at(f, lx + w, lz);
          pos.push(p.x, h(p.x, p.z) + 0.07, p.z);
          const a = side === 0 ? 0.85 * (1 - t * t) : 0;
          col.push(TROD[0]!, TROD[1]!, TROD[2]!, j === R ? 0 : a);
        }
      }
      for (let j = 0; j < R; j++) for (let k = 0; k < 2; k++) {
        const a = base + j * 3 + k, c = a + 3;
        idx.push(a, c, a + 1, a + 1, c, c + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const WITHY = [0.17, 0.12, 0.065], STAKE = [0.1, 0.075, 0.05];

/** R3: a wattle panel of a fish weir, 1.5 m along x (scaled to fit): stakes driven into the bed every 0.3 m, rising 0.7 m above the water (y 0 = surface), withies woven between them from below the water up to 0.45 m. */
export function wattlePanelGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = 1.5, N = 6;
  for (let i = 0; i <= N; i++) {
    const x = -L / 2 + (L * i) / N;
    tube(b, [x, -1.3, 0], [x + 0.02, 0.62 + 0.12 * rnd(i + 300), 0.01], 0.035, 0.028, 4, 1, () => STAKE, true);
  }
  // the weave: each withy passes in front of one stake and behind the next
  for (let row = 0; row < 9; row++) {
    const y = -0.6 + row * 0.13, ph = row % 2;
    const pts: number[][] = [];
    for (let i = 0; i <= N * 2; i++) {
      const x = -L / 2 + (L * i) / (N * 2);
      pts.push([x, y + 0.02 * Math.sin(i + row), ((i + ph) % 2 ? 1 : -1) * (i % 2 ? 0.045 : 0)]);
    }
    for (let i = 0; i < pts.length - 1; i++) tube(b, pts[i]!, pts[i + 1]!, 0.018, 0.018, 3, 1, () => WITHY.map((v) => v * (0.85 + 0.3 * rnd(row * 13 + i))), false);
  }
  return done(b);
}

/** R3: the basket trap at the weir's apex: a long tapering basket of withies lying along +x (mouth at −x, 1.7 m), half under the water (y 0), on two stakes. */
export function basketTrapGeometry(): THREE.BufferGeometry {
  const b = buf();
  const L = 1.7, R0 = 0.42, R1 = 0.1, S = 10;
  // ribs along it
  for (let i = 0; i < S; i++) {
    const a = (i / S) * Math.PI * 2;
    tube(b, [-L / 2, Math.sin(a) * R0 - 0.05, Math.cos(a) * R0], [L / 2, Math.sin(a) * R1 - 0.05, Math.cos(a) * R1], 0.016, 0.014, 3, 1, () => WITHY, false);
  }
  // hoops round it
  for (let k = 0; k < 5; k++) {
    const t = k / 4, x = -L / 2 + L * t, r = R0 + (R1 - R0) * t;
    for (let i = 0; i < S; i++) {
      const a0 = (i / S) * Math.PI * 2, a1 = ((i + 1) / S) * Math.PI * 2;
      tube(b, [x, Math.sin(a0) * r - 0.05, Math.cos(a0) * r], [x, Math.sin(a1) * r - 0.05, Math.cos(a1) * r], 0.02, 0.02, 3, 1, () => WITHY.map((v) => v * 0.9), false);
    }
  }
  // the tie at the tail, the two stakes holding it
  tube(b, [L / 2 - 0.02, -0.05, 0], [L / 2 + 0.15, -0.05, 0], 0.07, 0.03, 5, 1, () => STAKE, true);
  for (const x of [-L / 2 + 0.1, L / 2 - 0.2]) tube(b, [x, -1.2, R0 * 0.9], [x, 0.7, R0 * 0.9 + 0.03], 0.04, 0.03, 4, 1, () => STAKE, true);
  return done(b);
}
