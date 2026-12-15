/**
 * GFX-BURNS art: low-poly geometries with vertex colours (linear values: keep them dark, they render lighter).
 * - charSnagGeometry: a fire-killed tree left standing: a tall tapering black trunk, a few stubby burnt branch stumps,
 *   a ragged burnt-off top, charred all the way up with a grey-brown bark band left near the foot (SNAG_H m tall, in metres).
 * - fireweedGeometry: a fireweed (rosebay willowherb) stand of a few stems: narrow leaves up the stem and a long pink
 *   flower spike, buds darker at the tip (about 1 m tall).
 * - saplingGeometry: a young birch: a thin white trunk with dark marks and three tiers of small light-green leaf
 *   clumps (about 1.6 m tall).
 */
import * as THREE from 'three';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Buf { pos: number[]; col: number[]; idx: number[] }
export const buf = (): Buf => ({ pos: [], col: [], idx: [] });

export function done(b: Buf): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  return g;
}

/** A tapered tube from p0 to p1 (radii r0 → r1), `sides` sides, colour per ring by `paint(t)`. */
export function tube(b: Buf, p0: number[], p1: number[], r0: number, r1: number, sides: number, rings: number, paint: (t: number, i: number) => number[], cap = true): void {
  const d = [p1[0]! - p0[0]!, p1[1]! - p0[1]!, p1[2]! - p0[2]!];
  const l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1;
  const ax = new THREE.Vector3(d[0]! / l, d[1]! / l, d[2]! / l);
  const u = new THREE.Vector3(1, 0, 0);
  if (Math.abs(ax.x) > 0.9) u.set(0, 0, 1);
  const n1 = new THREE.Vector3().crossVectors(ax, u).normalize(), n2 = new THREE.Vector3().crossVectors(ax, n1);
  const base = b.pos.length / 3;
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, r = r0 + (r1 - r0) * t;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
      b.pos.push(p0[0]! + d[0]! * t + n1.x * c + n2.x * s, p0[1]! + d[1]! * t + n1.y * c + n2.y * s, p0[2]! + d[2]! * t + n1.z * c + n2.z * s);
      b.col.push(...paint(t, i));
    }
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = base + j * sides + i, bb = base + j * sides + ((i + 1) % sides), c = a + sides, dd = bb + sides;
    b.idx.push(a, c, bb, bb, c, dd);
  }
  if (!cap) return;
  const tip = b.pos.length / 3;
  b.pos.push(p1[0]!, p1[1]!, p1[2]!);
  b.col.push(...paint(1, 0));
  for (let i = 0; i < sides; i++) b.idx.push(base + rings * sides + i, base + rings * sides + ((i + 1) % sides), tip);
}

/** Two-sided flat quad strip (a leaf or a petal): from p0 toward dir, width w, length l. */
export function leaf(b: Buf, p0: number[], dir: number[], side: number[], l: number, w: number, c: number[]): void {
  const s = b.pos.length / 3;
  const m = [p0[0]! + dir[0]! * l * 0.45, p0[1]! + dir[1]! * l * 0.45, p0[2]! + dir[2]! * l * 0.45];
  b.pos.push(p0[0]!, p0[1]!, p0[2]!);
  b.pos.push(m[0]! + side[0]! * w, m[1]! + side[1]! * w, m[2]! + side[2]! * w);
  b.pos.push(m[0]! - side[0]! * w, m[1]! - side[1]! * w, m[2]! - side[2]! * w);
  b.pos.push(p0[0]! + dir[0]! * l, p0[1]! + dir[1]! * l, p0[2]! + dir[2]! * l);
  for (let q = 0; q < 4; q++) b.col.push(c[0]! * (q === 0 ? 0.7 : 1), c[1]! * (q === 0 ? 0.7 : 1), c[2]! * (q === 0 ? 0.7 : 1));
  b.idx.push(s, s + 1, s + 3, s, s + 3, s + 2);
}

/** The snag's height in the geometry (m): scale y by height / SNAG_H. */
export const SNAG_H = 6;

const CHAR = [0.018, 0.016, 0.015], CHAR_HI = [0.05, 0.045, 0.04], BARK = [0.12, 0.09, 0.065], ASH = [0.16, 0.15, 0.14];

export function charSnagGeometry(): THREE.BufferGeometry {
  const b = buf();
  const H = SNAG_H, R = 0.24;
  const paint = (t: number, i: number): number[] => {
    const k = 0.75 + 0.5 * rnd(i * 13 + Math.round(t * 20));
    // a grey-brown band of bark that escaped the fire near the foot on one side; ash-grey bleached char up high
    if (t < 0.12 && i % 7 < 2) return BARK.map((v) => v * k);
    const c = t > 0.8 ? CHAR_HI : CHAR;
    return c.map((v, n) => (v + (ASH[n]! - v) * 0.15 * t) * k);
  };
  // the trunk: a flared foot, then a long taper to a thin broken top leaning a little
  tube(b, [0, -0.1, 0], [0, 0.5, 0], R * 1.35, R, 7, 1, (t, i) => paint(t * 0.08, i), false);
  tube(b, [0, 0.5, 0], [0.03, H * 0.75, 0.01], R, R * 0.55, 7, 5, (t, i) => paint(0.08 + t * 0.67, i), false);
  tube(b, [0.03, H * 0.75, 0.01], [0.15, H, 0.06], R * 0.55, R * 0.15, 6, 2, (t, i) => paint(0.75 + 0.25 * t, i));
  // the burnt-off top: two splinters
  for (let k = 0; k < 2; k++) {
    const a = rnd(k * 3 + 1) * Math.PI * 2;
    const p0 = [0.15 + Math.cos(a) * 0.03, H - 0.05, 0.06 + Math.sin(a) * 0.03];
    tube(b, p0, [p0[0]! + Math.cos(a) * 0.06, H + 0.25 + 0.2 * k, p0[2]! + Math.sin(a) * 0.06], 0.04, 0.005, 3, 1, () => CHAR_HI);
  }
  // branch stumps: short, angled up a little, burnt to stubs
  for (let k = 0; k < 6; k++) {
    const y = H * (0.4 + 0.5 * (k / 5)) + 0.3 * rnd(k * 7);
    const a = k * 2.4 + rnd(k * 7 + 1) * 1.2;
    const reach = 0.35 + 0.5 * rnd(k * 7 + 2) * (1.2 - y / H);
    const p0 = [Math.cos(a) * R * 0.5, y, Math.sin(a) * R * 0.5];
    tube(b, p0, [Math.cos(a) * (R + reach), y + 0.12 + 0.15 * rnd(k * 7 + 3), Math.sin(a) * (R + reach)], 0.045, 0.012, 4, 1, (t) => (t > 0.8 ? CHAR_HI : CHAR));
  }
  return done(b);
}

const FW_LEAF = [0.035, 0.07, 0.025], FW_STEM = [0.09, 0.035, 0.04], FW_PINK = [0.75, 0.1, 0.35], FW_BUD = [0.3, 0.05, 0.13];

export function fireweedGeometry(): THREE.BufferGeometry {
  const b = buf();
  for (let s = 0; s < 4; s++) {
    const a = s * 1.7 + rnd(s * 11) * 1.2, d = s ? 0.12 + 0.1 * rnd(s * 11 + 1) : 0;
    const x0 = Math.cos(a) * d, z0 = Math.sin(a) * d;
    const H = 0.75 + 0.4 * rnd(s * 11 + 2), lean = 0.05 * (rnd(s * 11 + 3) - 0.5);
    const top = [x0 + lean, H, z0 + lean * 0.6];
    tube(b, [x0, 0, z0], top, 0.012, 0.007, 3, 1, () => FW_STEM, false);
    // narrow leaves up the lower 60% of the stem, spiralling
    for (let k = 0; k < 6; k++) {
      const t = 0.12 + 0.48 * (k / 5), ang = k * 2.4 + s;
      const p0 = [x0 + (top[0]! - x0) * t, H * t, z0 + (top[2]! - z0) * t];
      const dir = [Math.cos(ang) * 0.85, 0.5, Math.sin(ang) * 0.85];
      const side = [-Math.sin(ang), 0, Math.cos(ang)];
      leaf(b, p0, dir, side, 0.16 - 0.06 * (k / 5), 0.018, FW_LEAF);
    }
    // the spike: the upper 40%, flowers as small pink cross quads, opening from below, the top in dark buds
    for (let k = 0; k < 12; k++) {
      const t = 0.55 + 0.45 * (k / 11), ang = k * 2.1 + s * 0.7;
      const p = [x0 + (top[0]! - x0) * t, H * t, z0 + (top[2]! - z0) * t];
      const bud = k >= 9;
      const sz = bud ? 0.03 : 0.075 - 0.025 * (k / 11);
      const c = bud ? FW_BUD : FW_PINK.map((v) => v * (0.85 + 0.3 * rnd(s * 50 + k)));
      const dir = [Math.cos(ang), 0.35, Math.sin(ang)];
      const side = [-Math.sin(ang) * 0.7, 0.7, Math.cos(ang) * 0.7];
      leaf(b, p, dir, side, sz * 1.4, sz, c);
      leaf(b, p, [-dir[0]!, 0.35, -dir[2]!], [side[2]!, 0.7, -side[0]!], sz * 1.2, sz * 0.9, c);
    }
  }
  return done(b);
}

const BIRCH = [0.62, 0.6, 0.55], BIRCH_MARK = [0.04, 0.035, 0.03], BIRCH_LEAF = [0.12, 0.25, 0.04];

export function saplingGeometry(): THREE.BufferGeometry {
  const b = buf();
  const H = 1.6;
  tube(b, [0, -0.05, 0], [0.03, H, 0.02], 0.028, 0.008, 5, 6, (t, i) => ((Math.round(t * 6) + i) % 4 === 0 ? BIRCH_MARK : BIRCH.map((v) => v * (0.9 + 0.15 * rnd(i + t * 9)))));
  // three tiers of leaf clumps on short twigs, each a small fan of leaves
  for (let k = 0; k < 9; k++) {
    const t = 0.45 + 0.55 * (k / 8), ang = k * 2.4;
    const p0 = [0.03 * t, H * t, 0.02 * t];
    const reach = 0.28 * (1.1 - 0.6 * (k / 8));
    const tip = [p0[0]! + Math.cos(ang) * reach, p0[1]! + 0.08, p0[2]! + Math.sin(ang) * reach];
    tube(b, p0, tip, 0.008, 0.004, 3, 1, () => BIRCH_MARK, false);
    for (let q = 0; q < 5; q++) {
      const la = ang + (q - 2) * 0.7, c = BIRCH_LEAF.map((v) => v * (0.8 + 0.45 * rnd(k * 9 + q)));
      leaf(b, tip, [Math.cos(la) * 0.8, -0.25 + 0.2 * rnd(k * 9 + q + 3), Math.sin(la) * 0.8], [-Math.sin(la), 0.25, Math.cos(la)], 0.085, 0.035, c);
    }
  }
  return done(b);
}

/** B2: the log's length in the geometry (m): scale z by length / LOG_L. */
export const LOG_L = 5;

/**
 * B2: a fire-felled log, lying along +z from −LOG_L/2 to +LOG_L/2 (the middle at the origin, its underside at y 0):
 * a charred trunk (radius 0.2–0.26 m, tapering to the top end) with cracked black char in blocks, burnt branch stubs
 * and a burnt-through broken end.
 */
export function charLogGeometry(): THREE.BufferGeometry {
  const b = buf();
  const R = 0.24;
  tube(b, [0, R, -LOG_L / 2], [0, R * 0.75, LOG_L / 2], R, R * 0.62, 7, 8, (t, i) => {
    // alligator char: alternate rings and sides a little lighter, like the cracked blocks of burnt wood
    const blk = (Math.floor(t * 16) + i) % 2 ? 1 : 1.6;
    return (t > 0.96 ? CHAR_HI : CHAR).map((v) => v * blk * (0.8 + 0.4 * rnd(i * 5 + Math.round(t * 40))));
  });
  // the foot end: a cap of charred wood
  const c0 = b.pos.length / 3;
  b.pos.push(0, R, -LOG_L / 2 - 0.02);
  b.col.push(...CHAR_HI);
  for (let i = 0; i < 7; i++) b.idx.push(c0, i, (i + 1) % 7);
  for (let k = 0; k < 4; k++) {
    const z = -LOG_L / 2 + LOG_L * (0.35 + 0.15 * k) + 0.2 * rnd(k * 9);
    const a = k * 2.2 + rnd(k * 9 + 1) - Math.PI / 2;
    const ry = R * (0.9 - 0.06 * k);
    const reach = 0.25 + 0.3 * rnd(k * 9 + 2);
    // stubs point up and out (not into the ground)
    const ca = Math.cos(a), sa = Math.abs(Math.sin(a)) + 0.3;
    tube(b, [ca * R * 0.5, ry + sa * R * 0.5, z], [ca * (R + reach), ry + sa * (R + reach), z + 0.1], 0.04, 0.012, 4, 1, (t) => (t > 0.8 ? CHAR_HI : CHAR));
  }
  return done(b);
}

/**
 * B2: a black stump left where a tree burnt off near the ground: a short flared charred stub (about 0.25 m across,
 * 0.4–0.6 m high) with a hollow burnt-out top ring.
 */
export function stumpGeometry(): THREE.BufferGeometry {
  const b = buf();
  const R = 0.27;
  tube(b, [0, -0.1, 0], [0, 0.12, 0], R * 1.4, R, 8, 1, (_t, i) => (i % 4 === 0 ? BARK : CHAR).map((v) => v * (0.8 + 0.4 * rnd(i))), false);
  const top: number[][] = [];
  for (let i = 0; i < 8; i++) top.push([0, 0.35 + 0.25 * rnd(i * 3 + 7), 0]);
  // the wall: a ring of 8 jagged upright staves, each a little quad, hollow inside
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
    const h0 = top[i]![1]!, h1 = top[(i + 1) % 8]![1]!;
    for (const rr of [R, R * 0.7]) {
      const s = b.pos.length / 3;
      b.pos.push(Math.cos(a0) * rr, 0.1, Math.sin(a0) * rr, Math.cos(a1) * rr, 0.1, Math.sin(a1) * rr, Math.cos(a1) * rr, h1, Math.sin(a1) * rr, Math.cos(a0) * rr, h0, Math.sin(a0) * rr);
      const c = rr === R ? CHAR : CHAR_HI;
      for (let q = 0; q < 4; q++) b.col.push(...c.map((v) => v * (q > 1 ? 1.3 : 0.9)));
      b.idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
    }
    // the rim between the walls
    const s = b.pos.length / 3;
    b.pos.push(Math.cos(a0) * R, h0, Math.sin(a0) * R, Math.cos(a1) * R, h1, Math.sin(a1) * R, Math.cos(a1) * R * 0.7, h1, Math.sin(a1) * R * 0.7, Math.cos(a0) * R * 0.7, h0, Math.sin(a0) * R * 0.7);
    for (let q = 0; q < 4; q++) b.col.push(...ASH.map((v) => v * 0.5));
    b.idx.push(s, s + 2, s + 1, s, s + 3, s + 2);
  }
  // ash in the hollow
  const c = b.pos.length / 3;
  b.pos.push(0, 0.16, 0);
  b.col.push(...ASH);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.pos.push(Math.cos(a) * R * 0.72, 0.18, Math.sin(a) * R * 0.72);
    b.col.push(...ASH.map((v) => v * 0.7));
  }
  for (let i = 0; i < 8; i++) b.idx.push(c, c + 1 + ((i + 1) % 8), c + 1 + i);
  return done(b);
}
