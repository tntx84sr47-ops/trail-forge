/**
 * GFX-QUARRY art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * - rockFaceGeometry(list, h): the cut rock of every quarry in reach, built in world space on the ground: the two
 *   benches of fresh pale stone with darker bedding seams, the weathered grey-green top falling back into the hill,
 *   ragged along the face; vertical skirts down below the ground. Flat-shaded, non-indexed.
 * - floorGeometry(list, h): the trodden floor in front of each face, stone dust and chips (colour with alpha).
 * Props in metres, in the quarry's frame (+z toward the face):
 * - spoilGeometry: the spoil heap, a lumpy mound of broken rubble with loose chunks.
 * - blockStackGeometry: squared blocks stacked ready (three, two on top, one lying askew).
 * - sledgeGeometry: a hauling sledge on two runners turned up in front, a block on it, the rope lying out ahead.
 * - shearLegsGeometry: three barked poles lashed at the top (about 5.2 m), the rope down to a slung block.
 * Q2, the lime kiln (in metres, the draw-hole toward −z):
 * - limeKilnGeometry: a squat tapering tower of rubble stone (3.4 m), the sooty arched draw-hole under a lintel, the
 *   dark pot inside a rim of stones at the top.
 * - limeHeapGeometry: a low heap of white burnt lime lumps. brushGeometry: tied bundles of twigs piled for the fire.
 */
import * as THREE from 'three';
import { buf, done, tube, type Buf } from './burns-art.ts';
import { BLOCK_W, QUARRY, faceBlock, rockTop, type Quarry } from './quarry-model.ts';
import { partAt } from './woodcraft-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const FRESH = [0.44, 0.4, 0.32], WEATHER = [0.2, 0.2, 0.18], MOSS = [0.085, 0.1, 0.05];
const DUST = [0.2, 0.19, 0.165], RUBBLE = [0.16, 0.15, 0.13], ASHLAR = [0.36, 0.33, 0.27];
const POLE = [0.13, 0.1, 0.07], POLE_END = [0.4, 0.31, 0.19], ROPE = [0.24, 0.2, 0.13], RUNNER = [0.2, 0.15, 0.09];

/** The base colour of the stone (vertical faces fresh, tops weathered and mossy); the bedding is drawn by rockMaterial. */
function stone(ny: number, k: number): number[] {
  const v = 0.86 + 0.28 * rnd(k);
  if (ny > 0.55) return (rnd(k * 3 + 1) < 0.18 ? MOSS : WEATHER).map((c) => c * v);
  return FRESH.map((c) => c * v);
}

/**
 * The material of the cut rock: flat-shaded vertex colours, and on the steep faces (world normal near level) the
 * bedding of the stone by world height — broad pale and dark bands, thin dark seams, wavy along the face — and the
 * weather's dark streaks running down from the top. The snow line (three's light chunk) still applies.
 */
export function rockMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTfQw;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvTfQw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTfQw;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    vec3 tfWn = transpose(mat3(viewMatrix)) * normal;
    float tfFace = 1.0 - smoothstep(0.45, 0.7, abs(tfWn.y));
    float tfY = vTfQw.y + 0.3 * sin(vTfQw.x * 0.41 + vTfQw.z * 0.37);
    float tfBand = 0.84 + 0.18 * sin(tfY * 2.3) + 0.08 * sin(tfY * 7.1 + 1.3);
    float tfF = fract(tfY * 0.62);
    float tfSeam = 1.0 - 0.5 * (1.0 - smoothstep(0.0, 0.06, tfF));
    float tfStreak = 0.82 + 0.18 * sin(vTfQw.x * 5.3 + vTfQw.z * 4.1 + sin(vTfQw.x * 1.7) * 2.0);
    diffuseColor.rgb *= mix(1.0, tfBand * tfSeam * tfStreak, tfFace);
  }`);
  };
  m.customProgramCacheKey = () => 'tf-quarry-rock';
  return m;
}

export function rockFaceGeometry(list: readonly Quarry[], h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const W = QUARRY.width / 2;
  list.forEach((q, qi) => {
    const y0 = h(q.x, q.z);
    // columns: three per block (both edges just inside it, so the steps between blocks stand up straight), buried skirts
    const xs: number[] = [-W - 0.02];
    for (let x0 = -W; x0 < W - 1e-6; x0 += BLOCK_W) xs.push(x0 + 0.03, x0 + BLOCK_W / 2, Math.min(W, x0 + BLOCK_W) - 0.03);
    xs.push(W + 0.02);
    const B = QUARRY.benchD;
    const zs = [-0.02, 0, B * 0.5, B - 0.02, B, B + 0.8];
    for (let z = B + 2; z < QUARRY.depth; z += 1.5) zs.push(z);
    zs.push(QUARRY.depth);
    const grid: number[][][] = [];
    for (let r = 0; r < zs.length; r++) {
      const line: number[][] = [];
      for (let c = 0; c < xs.length; c++) {
        const lx = xs[c]!;
        let lz = zs[r]!;
        // the foot of the face and the bench's edge: each block stands a little forward or back
        if (r <= 2) lz += faceBlock(q, Math.max(-W, Math.min(W - 1e-3, lx)), 0).dz;
        else if (r <= 4) lz += faceBlock(q, Math.max(-W, Math.min(W - 1e-3, lx)), 1).dz;
        const p = partAt(q, lx, Math.max(0, lz));
        const g = h(p.x, p.z);
        const buried = r === 0 || c === 0 || c === xs.length - 1 || r === zs.length - 1;
        let y = buried ? g - 0.35 : y0 + rockTop(q, Math.max(-W, Math.min(W - 1e-3, lx)), zs[r]!);
        // the weathered top is lumpy
        if (!buried && r > 5) y += (rnd(qi * 53 + r * 17 + c * 5) - 0.5) * 0.5;
        if (!buried && y < g - 0.25) y = g - 0.25;
        line.push([p.x, y, p.z, lx, qi * 977 + r * 31 + c]);
      }
      grid.push(line);
    }
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c3 = new THREE.Vector3(), n = new THREE.Vector3();
    const tri = (p0: number[], p1: number[], p2: number[]) => {
      a.set(p0[0]!, p0[1]!, p0[2]!);
      b.set(p1[0]!, p1[1]!, p1[2]!);
      c3.set(p2[0]!, p2[1]!, p2[2]!);
      n.subVectors(c3, a).cross(b.clone().sub(a)).normalize();
      for (const p of [p0, p1, p2]) {
        pos.push(p[0]!, p[1]!, p[2]!);
        // colour noise per vertex (shared by its triangles): patches, not a checkerboard
        col.push(...stone(Math.abs(n.y), p[4]!));
      }
    };
    // fallen rubble along the foot of the face
    for (let k = 0; k < 16; k++) {
      const lx = (rnd(qi * 211 + k) - 0.5) * (QUARRY.width - 2), lz = -0.2 - 1.6 * rnd(qi * 223 + k) ** 2;
      const p = partAt(q, lx, lz + faceBlock(q, lx, 0).dz);
      const r = 0.15 + 0.35 * rnd(qi * 227 + k);
      chunkTris(pos, col, [p.x, h(p.x, p.z) + r * 0.25, p.z], r, k % 3 === 0 ? WEATHER : FRESH, qi * 31 + k);
    }
    for (let r = 0; r < zs.length - 1; r++) for (let c = 0; c < xs.length - 1; c++) {
      const p00 = grid[r]![c]!, p01 = grid[r]![c + 1]!, p10 = grid[r + 1]![c]!, p11 = grid[r + 1]![c + 1]!;
      tri(p00, p10, p01);
      tri(p01, p10, p11);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The trodden floor in front of each face: stone dust and chips, fading out at its edge (colour with alpha). */
export function floorGeometry(list: readonly Quarry[], h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const NS = 36, RINGS = 7;
  const ax = QUARRY.width / 2 + 3, az = QUARRY.floorD / 2 + 2.5, cz = -QUARRY.floorD / 2 + 0.6;
  list.forEach((q, qi) => {
    const base = pos.length / 3;
    const c0 = partAt(q, 0, cz);
    pos.push(c0.x, h(c0.x, c0.z) + 0.09, c0.z);
    col.push(...DUST, 0.92);
    for (let j = 1; j <= RINGS; j++) for (let i = 0; i < NS; i++) {
      const t = j / RINGS, an = (i / NS) * Math.PI * 2;
      const wob = j === RINGS ? 1 : 0.9 + 0.2 * rnd(qi * 61 + j * 17 + i);
      const lx = Math.cos(an) * ax * t * wob, lz = cz + Math.sin(an) * az * t * wob;
      const p = partAt(q, lx, lz);
      pos.push(p.x, h(p.x, p.z) + 0.09, p.z);
      const chip = rnd(qi * 7 + j * 101 + i * 3);
      const v = chip < 0.15 ? 1.35 : chip > 0.85 ? 0.7 : 1;
      const e = Math.max(0, (t - 0.5) / 0.5);
      col.push(DUST[0]! * v, DUST[1]! * v, DUST[2]! * v, j === RINGS ? 0 : 0.92 - 0.55 * e);
    }
    for (let i = 0; i < NS; i++) idx.push(base, base + 1 + ((i + 1) % NS), base + 1 + i);
    for (let j = 0; j < RINGS - 1; j++) for (let i = 0; i < NS; i++) {
      const a = base + 1 + j * NS + i, b = base + 1 + j * NS + ((i + 1) % NS), c = a + NS, d = b + NS;
      idx.push(a, b, c, b, d, c);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A box (24 vertices, flat faces) centred at c, size s, turned by yaw about y; the top a little lighter. */
function box(b: Buf, c: number[], s: number[], yaw: number, colour: number[], k: number, tilt = 0): void {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
  const P = (x: number, y: number, z: number): number[] => {
    // tilt about the box's own x, then yaw
    const y2 = y * ct - z * st, z2 = y * st + z * ct;
    return [c[0]! + x * cy + z2 * sy, c[1]! + y2, c[2]! - x * sy + z2 * cy];
  };
  const hx = s[0]! / 2, hy = s[1]! / 2, hz = s[2]! / 2;
  const faces: [number[][], number][] = [
    [[[-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz]], 1.12],
    [[[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], 0.6],
    [[[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]], 0.95],
    [[[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]], 0.9],
    [[[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]], 1],
    [[[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]], 0.88],
  ];
  faces.forEach(([vs, shade], f) => {
    const base = b.pos.length / 3;
    for (const v of vs) {
      b.pos.push(...P(v[0]!, v[1]!, v[2]!));
      const w = shade * (0.9 + 0.2 * rnd(k * 11 + f));
      b.col.push(colour[0]! * w, colour[1]! * w, colour[2]! * w);
    }
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
}

/** A rough chunk of stone as loose triangles (for the non-indexed rock mesh). */
function chunkTris(pos: number[], col: number[], c: number[], r: number, colour: number[], k: number): void {
  const b = buf();
  chunk(b, c, r, colour, k);
  for (const i of b.idx) {
    pos.push(b.pos[i * 3]!, b.pos[i * 3 + 1]!, b.pos[i * 3 + 2]!);
    col.push(b.col[i * 3]!, b.col[i * 3 + 1]!, b.col[i * 3 + 2]!);
  }
}

/** A rough chunk of stone (a squashed, jittered octahedron-ish blob) at c, radius r. */
export function chunk(b: Buf, c: number[], r: number, colour: number[], k: number): void {
  const base = b.pos.length / 3;
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -0.4, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.6, 0.7], [-0.7, 0.5, -0.7]];
  for (let i = 0; i < dirs.length; i++) {
    const d = dirs[i]!, j = 0.75 + 0.5 * rnd(k * 13 + i);
    b.pos.push(c[0]! + d[0]! * r * j, c[1]! + d[1]! * r * 0.7 * j, c[2]! + d[2]! * r * j);
    const v = 0.8 + 0.4 * rnd(k * 5 + i);
    b.col.push(colour[0]! * v, colour[1]! * v, colour[2]! * v);
  }
  const T = [[2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0], [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5], [6, 0, 2], [6, 2, 4], [7, 1, 2], [7, 2, 5]];
  for (const t of T) b.idx.push(base + t[0]!, base + t[1]!, base + t[2]!);
}

export function spoilGeometry(): THREE.BufferGeometry {
  const b = buf();
  // the mound: rings of a lumpy low cone, 3.4 m across, 1.7 m high
  const R = 3.4, Hm = 1.7, S = 14, RINGS = 5;
  const base = b.pos.length / 3;
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS;
    for (let i = 0; i < S; i++) {
      const a = (i / S) * Math.PI * 2;
      const r = R * (1 - t) * (j === 0 ? 1 : 0.85 + 0.3 * rnd(i * 7 + j * 3)) + 0.05;
      const y = Hm * (1 - (1 - t) ** 1.6) * (j === RINGS ? 1 : 0.9 + 0.2 * rnd(i + j * 19)) - 0.15;
      b.pos.push(Math.cos(a) * r * 1.25, y, Math.sin(a) * r);
      const v = 0.8 + 0.4 * rnd(i * 3 + j * 29);
      b.col.push(RUBBLE[0]! * v, RUBBLE[1]! * v, RUBBLE[2]! * v);
    }
  }
  for (let j = 0; j < RINGS; j++) for (let i = 0; i < S; i++) {
    const a = base + j * S + i, bb = base + j * S + ((i + 1) % S), c = a + S, d = bb + S;
    b.idx.push(a, c, bb, bb, c, d);
  }
  // loose chunks on it and rolled off round its foot
  for (let k = 0; k < 26; k++) {
    const a = rnd(k * 3 + 1) * Math.PI * 2, t = rnd(k * 3 + 2);
    const r = R * (0.2 + 1.05 * t);
    const y = Math.max(0, Hm * (1 - Math.min(1, r / R)) ** 0.9) - 0.05;
    chunk(b, [Math.cos(a) * r * 1.25, y + 0.08, Math.sin(a) * r], 0.16 + 0.22 * rnd(k * 7), k % 4 === 0 ? FRESH : RUBBLE, k);
  }
  return done(b);
}

export function blockStackGeometry(): THREE.BufferGeometry {
  const b = buf();
  const s = [1.2, 0.55, 0.65];
  // two sleepers under the stack
  tube(b, [-1.9, 0.07, -0.25], [1.9, 0.07, -0.25], 0.08, 0.08, 6, 1, () => POLE);
  tube(b, [-1.9, 0.07, 0.25], [1.9, 0.07, 0.25], 0.08, 0.08, 6, 1, () => POLE);
  for (let i = 0; i < 3; i++) box(b, [-1.26 + i * 1.26, 0.14 + s[1]! / 2, 0], s, (rnd(i) - 0.5) * 0.06, ASHLAR, i);
  for (let i = 0; i < 2; i++) box(b, [-0.63 + i * 1.26, 0.14 + s[1]! * 1.5 + 0.01, 0.02], s, (rnd(i + 5) - 0.5) * 0.08, ASHLAR, i + 5);
  // one lying askew on the ground, and a rough one not yet dressed
  box(b, [0.4, s[1]! / 2 - 0.02, 1.15], s, 0.5, ASHLAR, 9);
  chunk(b, [-1.3, 0.3, 1.2], 0.5, FRESH, 77);
  return done(b);
}

export function sledgeGeometry(): THREE.BufferGeometry {
  const b = buf();
  // the runners along z, turned up at the front (+z)
  for (const x of [-0.45, 0.45]) {
    tube(b, [x, 0.08, -1.2], [x, 0.08, 0.9], 0.08, 0.08, 5, 1, () => RUNNER);
    tube(b, [x, 0.08, 0.9], [x, 0.4, 1.3], 0.08, 0.06, 5, 1, () => RUNNER);
  }
  // cross slats
  for (let i = 0; i < 4; i++) box(b, [0, 0.19, -1 + i * 0.62], [1.12, 0.05, 0.22], 0, RUNNER.map((c) => c * 1.3), 20 + i);
  // the block on it
  box(b, [0, 0.21 + 0.28, -0.25], [0.95, 0.56, 1.2], 0.04, ASHLAR, 31);
  // the rope from the upturned front, lying out ahead on the ground
  tube(b, [-0.45, 0.4, 1.3], [0, 0.04, 2.3], 0.025, 0.025, 4, 1, () => ROPE, false);
  tube(b, [0.45, 0.4, 1.3], [0, 0.04, 2.3], 0.025, 0.025, 4, 1, () => ROPE, false);
  tube(b, [0, 0.04, 2.3], [0.6, 0.03, 4.4], 0.03, 0.03, 4, 1, () => ROPE, false);
  return done(b);
}

/** The apex height of the shear legs (m). */
export const LEGS_H = 5.2;

export function shearLegsGeometry(): THREE.BufferGeometry {
  const b = buf();
  const top = [0, LEGS_H, 0];
  // three poles from feet round a 2.2 m circle up to the lashing (a little past it, crossing)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const foot = [Math.cos(a) * 2.2, -0.1, Math.sin(a) * 2.2];
    const past = [top[0]! - foot[0]! * 0.12, top[1]! + 0.55, top[2]! - foot[2]! * 0.12];
    tube(b, foot, past, 0.11, 0.075, 6, 3, (t) => (t > 0.97 ? POLE_END : POLE.map((c) => c * (0.9 + 0.2 * rnd(i * 5 + Math.round(t * 3))))));
  }
  // the lashing
  tube(b, [0, LEGS_H - 0.18, 0], [0, LEGS_H + 0.16, 0], 0.17, 0.17, 7, 1, () => ROPE);
  // the rope down to the sling, the block in it
  tube(b, [0, LEGS_H - 0.1, 0], [0, 1.75, 0], 0.03, 0.03, 4, 1, () => ROPE, false);
  tube(b, [0, 1.75, 0], [-0.5, 1.3, 0], 0.025, 0.025, 4, 1, () => ROPE, false);
  tube(b, [0, 1.75, 0], [0.5, 1.3, 0], 0.025, 0.025, 4, 1, () => ROPE, false);
  box(b, [0, 1.02, 0], [1.1, 0.55, 0.62], 0, ASHLAR, 41);
  // the hauling line from the top down to a stake out on the floor
  tube(b, [0.05, LEGS_H - 0.05, 0.05], [0.9, 0.05, -3.6], 0.025, 0.025, 4, 1, () => ROPE, false);
  tube(b, [0.9, -0.1, -3.6], [0.9, 0.45, -3.6], 0.06, 0.05, 5, 1, () => POLE_END);
  return done(b);
}

const KILN_STONE = [0.25, 0.23, 0.19], MORTAR = [0.13, 0.12, 0.1], SOOT = [0.03, 0.028, 0.026], LIME = [0.62, 0.62, 0.57];
const TWIG = [0.12, 0.085, 0.05];

/** Q2: the lime kiln's height and the draw-hole's arch (m), for the glow and the smoke. */
export const LIME_KILN = { h: 3.4, r0: 2.0, r1: 1.45, archW: 0.95, archH: 1.15 } as const;

/**
 * Q2: a lime kiln (in metres, the draw-hole facing −z): a squat tapering tower of rubble stone in courses with dark
 * mortar, a soot-blackened arched draw-hole at its foot under a lintel stone, a rim of bigger stones at the top round
 * the dark pot, soot streaks up from the arch.
 */
export function limeKilnGeometry(): THREE.BufferGeometry {
  const b = buf();
  const { h: H, r0, r1, archW, archH } = LIME_KILN;
  const S = 16, C = 9;
  const R = (t: number) => r0 + (r1 - r0) * t;
  const base = b.pos.length / 3;
  for (let j = 0; j <= C; j++) {
    const t = j / C, y = t * H - 0.12;
    for (let i = 0; i < S; i++) {
      // the front (−z, angle −π/2) is the draw-hole side
      const a = (i / S) * Math.PI * 2;
      const r = R(t) * (j === 0 || j === C ? 1 : 0.96 + 0.08 * rnd(i * 5 + j * 11));
      b.pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const front = Math.max(0, -Math.sin(a));
      const soot = front ** 6 * Math.max(0, 1 - Math.abs(t - 0.55) * 1.6);
      const c = (j % 2 === 0 ? MORTAR : KILN_STONE).map((v) => v * (0.85 + 0.3 * rnd(i * 13 + j * 7)));
      b.col.push(...c.map((v, k) => v * (1 - soot) + SOOT[k]! * soot));
    }
  }
  for (let j = 0; j < C; j++) for (let i = 0; i < S; i++) {
    const a = base + j * S + i, bb = base + j * S + ((i + 1) % S), c = a + S, d = bb + S;
    b.idx.push(a, c, bb, bb, c, d);
  }
  // the courses as proud stones: a few rough chunks bulging from the wall
  for (let k = 0; k < 34; k++) {
    const t = rnd(k * 3 + 50), a = rnd(k * 3 + 51) * Math.PI * 2;
    if (-Math.sin(a) > 0.8 && t < 0.45) continue; // keep the arch clear
    const r = R(t) + 0.02;
    chunk(b, [Math.cos(a) * r, t * H, Math.sin(a) * r], 0.18 + 0.1 * rnd(k), KILN_STONE, k + 300);
  }
  // the pot: a dark disc just inside the top, the rim of bigger stones round it
  const top = b.pos.length / 3;
  b.pos.push(0, H - 0.35, 0);
  b.col.push(...SOOT);
  for (let i = 0; i < S; i++) {
    const a = (i / S) * Math.PI * 2;
    b.pos.push(Math.cos(a) * r1 * 0.98, H - 0.12, Math.sin(a) * r1 * 0.98);
    b.col.push(...SOOT.map((v) => v * 2));
  }
  for (let i = 0; i < S; i++) b.idx.push(top, top + 1 + ((i + 1) % S), top + 1 + i);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    chunk(b, [Math.cos(a) * r1, H - 0.02, Math.sin(a) * r1], 0.26, KILN_STONE, 400 + i);
  }
  // the draw-hole: a black arch on the front, a little proud of the wall, under a lintel stone
  const zf = -(R(archH / H * 0.5) + 0.04);
  const arch = b.pos.length / 3;
  b.pos.push(0, -0.05, zf);
  b.col.push(...SOOT.map((v) => v * 0.5));
  const AN = 10;
  for (let i = 0; i <= AN; i++) {
    const u = i / AN, a = Math.PI * u;
    const x = -Math.cos(a) * archW / 2, y = archH - archW / 2 + Math.sin(a) * archW / 2;
    b.pos.push(x, y, zf - 0.02);
    b.col.push(...SOOT.map((v) => v * 0.5));
  }
  b.pos.push(-archW / 2, -0.05, zf, archW / 2, -0.05, zf);
  b.col.push(...SOOT.map((v) => v * 0.5), ...SOOT.map((v) => v * 0.5));
  const bl = arch + AN + 2, br = arch + AN + 3;
  // the fan from the bottom centre over the arch, then the two legs
  for (let i = 0; i < AN; i++) b.idx.push(arch, arch + 1 + i, arch + 2 + i);
  b.idx.push(arch, bl, arch + 1, arch, arch + 1 + AN, br);
  box(b, [0, archH + 0.18, zf + 0.12], [archW + 0.7, 0.32, 0.45], 0, KILN_STONE.map((v) => v * 1.15), 77);
  return done(b);
}

/** Q2: the heap of burnt lime: white lumps in a low pile, a few grey unburnt stones among them. */
export function limeHeapGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (let k = 0; k < 30; k++) {
    const a = rnd(k * 3 + 600) * Math.PI * 2, t = rnd(k * 3 + 601);
    const r = 1.3 * Math.sqrt(t);
    chunk(b, [Math.cos(a) * r, Math.max(0, 0.65 * (1 - r / 1.4)) + 0.05, Math.sin(a) * r * 0.8], 0.14 + 0.14 * rnd(k + 602), k % 6 === 0 ? FRESH : LIME, k + 600);
  }
  return done(b);
}

/** Q2: brushwood for the kiln: bundles (faggots) of twigs tied in the middle, piled crosswise. */
export function brushGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (let n = 0; n < 7; n++) {
    const row = n < 4 ? 0 : 1, i = row === 0 ? n : n - 4;
    const cx = -1.05 + i * 0.7 + row * 0.35, cy = 0.22 + row * 0.38, yaw = (rnd(n + 700) - 0.5) * 0.25;
    for (let k = 0; k < 9; k++) {
      const ox = (rnd(n * 17 + k) - 0.5) * 0.36, oy = (rnd(n * 19 + k) - 0.5) * 0.3, spread = 0.12 + 0.1 * rnd(n * 23 + k);
      const l = 1.6;
      tube(b, [cx + ox * 0.5, cy + oy * 0.5, -l / 2], [cx + ox * (1 + spread * 4), cy + oy * (1 + spread * 3), l / 2 + yaw], 0.025, 0.012, 3, 1, () => TWIG.map((v) => v * (0.8 + 0.4 * rnd(n * 29 + k))), false);
    }
    tube(b, [cx - 0.2, cy, 0], [cx + 0.2, cy, 0], 0.17, 0.17, 6, 1, () => ROPE, false);
  }
  return done(b);
}

const WALL_STONE = [0.28, 0.265, 0.22], WALL_DARK = [0.1, 0.092, 0.078], LICHEN = [0.22, 0.23, 0.15], GATE_WOOD = [0.26, 0.2, 0.13];

/**
 * Q3: a 2 m piece of dry-stone wall along x (x −1..1, 0.85 m high, 0.72 m at the foot, 0.48 at the top): the battered
 * body mottled stone by stone with dark gaps between, the coping of upright stones along its top. Scaled along x for a
 * short last piece.
 */
export function wallPieceGeometry(): THREE.BufferGeometry {
  const b = buf();
  const prof = [[-0.36, -0.1], [-0.33, 0.3], [-0.27, 0.62], [-0.24, 0.72], [0.24, 0.72], [0.27, 0.62], [0.33, 0.3], [0.36, -0.1]];
  const NX = 6;
  const base = b.pos.length / 3;
  for (let i = 0; i <= NX; i++) {
    const x = -1 + (2 * i) / NX;
    prof.forEach(([z, y], k) => {
      const end = i === 0 || i === NX;
      const bulge = end || k === 0 || k === prof.length - 1 ? 0 : (rnd(i * 17 + k * 5) - 0.5) * 0.05;
      b.pos.push(x, y! + (end ? 0 : (rnd(i * 7 + k) - 0.5) * 0.04), z! + Math.sign(z!) * bulge);
      const r = rnd(i * 31 + k * 13);
      const c = r < 0.22 ? WALL_DARK : r > 0.85 ? LICHEN : WALL_STONE;
      b.col.push(...c.map((v) => v * (0.85 + 0.3 * rnd(i * 3 + k * 11))));
    });
  }
  const P = prof.length;
  for (let i = 0; i < NX; i++) for (let k = 0; k < P - 1; k++) {
    const a = base + i * P + k, bb = a + 1, c = a + P, d = c + 1;
    b.idx.push(a, c, bb, bb, c, d);
  }
  // end caps (seen at the gates and where a road cuts the wall)
  for (const i of [0, NX]) for (let k = 1; k < P - 2; k++) b.idx.push(base + i * P, base + i * P + k, base + i * P + k + 1);
  // the coping: upright stones on edge along the top, leaning a little
  for (let s = 0; s < 8; s++) {
    const x = -0.88 + s * 0.25 + (rnd(s + 90) - 0.5) * 0.05;
    const ch = 0.17 + 0.08 * rnd(s + 91);
    box(b, [x, 0.72 + ch / 2 - 0.02, 0], [0.13, ch, 0.44 + 0.08 * rnd(s + 95)], 0, (rnd(s + 92) < 0.3 ? LICHEN : WALL_STONE).map((v) => v * 1.2), s + 93, (rnd(s + 94) - 0.5) * 0.3);
  }
  return done(b);
}

/** Q3: a field gate (in metres, along x): two stone gateposts 3.2 m apart, a five-bar wooden gate hung on the left one, standing a little open. */
export function gateGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (const x of [-1.72, 1.72]) box(b, [x, 0.58, 0], [0.32, 1.3, 0.36], 0, WALL_STONE.map((v) => v * 1.15), Math.round(x * 10) + 200);
  // the gate: hinged at x −1.52, swung 0.55 rad into the field (+z)
  const a = 0.55, L = 3.0, ca = Math.cos(a), sa = Math.sin(a);
  const at = (u: number, y: number): number[] => [-1.52 + u * ca, y, u * sa];
  for (const u of [0.05, L - 0.05]) tube(b, at(u, 0.15), at(u, 1.15), 0.05, 0.05, 4, 1, () => GATE_WOOD);
  for (let k = 0; k < 5; k++) {
    const y = 0.28 + k * 0.2;
    tube(b, at(0, y), at(L, y), 0.035, 0.035, 4, 1, () => GATE_WOOD.map((v) => v * (0.9 + 0.2 * rnd(k + 210))), false);
  }
  // the brace, from the hinge foot up to the far top
  tube(b, at(0.1, 0.25), at(L - 0.15, 1.1), 0.035, 0.035, 4, 1, () => GATE_WOOD, false);
  return done(b);
}

/** Q3: a heap of stones picked off the field (about 1.2 m across, 0.5 m high). */
export function stoneHeapGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (let k = 0; k < 16; k++) {
    const a = rnd(k * 3 + 800) * Math.PI * 2, r = 0.6 * Math.sqrt(rnd(k * 3 + 801));
    chunk(b, [Math.cos(a) * r, Math.max(0, 0.42 * (1 - r / 0.7)) + 0.04, Math.sin(a) * r], 0.13 + 0.12 * rnd(k + 802), k % 5 === 0 ? LICHEN : WALL_STONE, k + 800);
  }
  return done(b);
}

/** Q4: a stone water trough (1.6 m along x): a hollowed block with dark water in it, on two flat stones. */
export function troughGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (const x of [-0.55, 0.55]) box(b, [x, 0.06, 0], [0.4, 0.14, 0.62], 0, WALL_STONE, Math.round(x * 10) + 900);
  const H = 0.48, y0 = 0.12;
  box(b, [0, y0 + 0.05, 0], [1.6, 0.1, 0.56], 0, ASHLAR.map((v) => v * 0.8), 910);
  for (const z of [-0.23, 0.23]) box(b, [0, y0 + H / 2, z], [1.6, H, 0.1], 0, ASHLAR.map((v) => v * 0.8), 911 + z * 10);
  for (const x of [-0.75, 0.75]) box(b, [x, y0 + H / 2, 0], [0.1, H, 0.36], 0, ASHLAR.map((v) => v * 0.8), 913 + x * 10);
  box(b, [0, y0 + H - 0.1, 0], [1.4, 0.02, 0.36], 0, [0.03, 0.05, 0.06], 915);
  return done(b);
}
