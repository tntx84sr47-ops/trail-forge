/**
 * GFX-MARSH art (three.js geometry, vertex colours): a sedge tussock (a dark mound with a fountain of arching blades,
 * green at the base, straw at the tips — sedge in late summer), and the wet ground (a disc of dark wet moss fading out
 * at its rim, vertex alpha).
 */
import * as THREE from 'three';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A tussock about 1 m across and 0.8 m tall at scale 1: the mound, then blades arching out and over. */
export function tussockGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const push = (x: number, y: number, z: number, c: readonly number[]): number => {
    pos.push(x, y, z);
    col.push(c[0]!, c[1]!, c[2]!);
    return pos.length / 3 - 1;
  };
  // the mound: a low dome of old dead leaves
  const N = 10;
  const top = push(0, 0.2, 0, [0.3, 0.27, 0.15]);
  const ring: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    ring.push(push(Math.cos(a) * 0.34, 0, Math.sin(a) * 0.34, [0.26, 0.24, 0.13]));
  }
  for (let i = 0; i < N; i++) idx.push(top, ring[(i + 1) % N]!, ring[i]!);
  // blades: each a 3-segment strip, rising from the mound and arching outward, narrowing to a point
  const base = [0.2, 0.32, 0.1], mid = [0.36, 0.46, 0.16], tip = [0.66, 0.6, 0.32];
  for (let k = 0; k < 30; k++) {
    const a = rnd(k * 3 + 1) * Math.PI * 2;
    const lean = 0.25 + 0.55 * rnd(k * 3 + 2); // how far it arches over
    const h = 0.55 + 0.35 * rnd(k * 3 + 3);
    const r0 = 0.08 + 0.18 * rnd(k * 3 + 4);
    const ca = Math.cos(a), sa = Math.sin(a);
    const w0 = 0.035;
    const px = -sa, pz = ca; // across the blade
    const at = (t: number): [number, number, number] => {
      const out = r0 + lean * h * t * t * 1.1;
      const y = 0.12 + h * Math.sin(t * Math.PI * 0.42) * (1 - 0.35 * lean * t);
      return [ca * out, y, sa * out];
    };
    const cols = [base, mid, mid, tip];
    let prevL = -1, prevR = -1;
    for (let s = 0; s <= 3; s++) {
      const t = s / 3;
      const [x, y, z] = at(t);
      const w = w0 * (1 - t * 0.85);
      if (s < 3) {
        const l = push(x + px * w, y, z + pz * w, cols[s]!);
        const r = push(x - px * w, y, z - pz * w, cols[s]!);
        if (prevL >= 0) idx.push(prevL, prevR, l, prevR, r, l);
        prevL = l; prevR = r;
      } else {
        const p = push(x, y, z, cols[s]!);
        idx.push(prevL, prevR, p);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The wet ground: a unit disc of dark wet moss and peat, ragged at its rim, fading out (vertex alpha). */
export function wetGroundGeometry(): THREE.BufferGeometry {
  const N = 16;
  const pos: number[] = [0, 0, 0], col: number[] = [0.17, 0.17, 0.08, 0.8], idx: number[] = [];
  for (const [r, a] of [[0.6, 0.68], [1, 0]] as const) {
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const rr = r * (0.85 + 0.25 * rnd(i * 7 + r * 13));
      pos.push(Math.cos(t) * rr, 0, Math.sin(t) * rr);
      const k = 0.9 + 0.2 * rnd(i * 5 + r * 3);
      col.push(0.19 * k, 0.19 * k, 0.09 * k, a);
    }
  }
  for (let i = 0; i < N; i++) idx.push(0, 1 + ((i + 1) % N), 1 + i);
  for (let i = 0; i < N; i++) {
    const a = 1 + i, b = 1 + ((i + 1) % N), c = a + N, d = b + N;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** M2: a tuft of cotton grass: thin stalks out of a few leaves, each with a nodding white tuft of cotton at the top. */
export function cottonGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const push = (x: number, y: number, z: number, c: readonly number[]): number => {
    pos.push(x, y, z);
    col.push(c[0]!, c[1]!, c[2]!);
    return pos.length / 3 - 1;
  };
  const stalk = [0.4, 0.46, 0.22], white = [0.97, 0.97, 0.94];
  for (let k = 0; k < 7; k++) {
    const a = rnd(k * 7 + 41) * Math.PI * 2;
    const r0 = 0.04 + 0.08 * rnd(k * 7 + 42);
    const h = 0.38 + 0.18 * rnd(k * 7 + 43);
    const lean = 0.05 + 0.1 * rnd(k * 7 + 44);
    const bx = Math.cos(a) * r0, bz = Math.sin(a) * r0;
    const tx = bx + Math.cos(a) * lean, tz = bz + Math.sin(a) * lean;
    const px = -Math.sin(a) * 0.008, pz = Math.cos(a) * 0.008;
    const s0 = push(bx + px, 0, bz + pz, stalk), s1 = push(bx - px, 0, bz - pz, stalk), s2 = push(tx, h, tz, stalk);
    idx.push(s0, s1, s2);
    // the tuft: a fluffy white blob (an octahedron, a little longer than wide, nodding)
    const c = push(tx, h + 0.03, tz, white);
    const ring: number[] = [];
    for (let i = 0; i < 5; i++) {
      const b = (i / 5) * Math.PI * 2;
      ring.push(push(tx + Math.cos(b) * 0.04, h - 0.01 + 0.015 * Math.sin(b * 2), tz + Math.sin(b) * 0.04, white));
    }
    const bot = push(tx + Math.cos(a) * 0.02, h - 0.06, tz + Math.sin(a) * 0.02, [0.88, 0.88, 0.84]);
    for (let i = 0; i < 5; i++) {
      idx.push(c, ring[i]!, ring[(i + 1) % 5]!);
      idx.push(bot, ring[(i + 1) % 5]!, ring[i]!);
    }
  }
  // a few low leaves at the foot
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    const l0 = push(Math.cos(a + 0.3) * 0.03, 0, Math.sin(a + 0.3) * 0.03, [0.28, 0.36, 0.14]);
    const l1 = push(Math.cos(a - 0.3) * 0.03, 0, Math.sin(a - 0.3) * 0.03, [0.28, 0.36, 0.14]);
    const l2 = push(Math.cos(a) * 0.18, 0.16, Math.sin(a) * 0.18, [0.5, 0.48, 0.24]);
    idx.push(l0, l1, l2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** M2: a marsh marigold: a low clump of round glossy dark leaves with bright yellow cup flowers over them. */
export function marigoldGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const push = (x: number, y: number, z: number, c: readonly number[]): number => {
    pos.push(x, y, z);
    col.push(c[0]!, c[1]!, c[2]!);
    return pos.length / 3 - 1;
  };
  const disc = (cx: number, cy: number, cz: number, r: number, tilt: number, ang: number, c: readonly number[], rimC: readonly number[], n: number): void => {
    const ctr = push(cx, cy, cz, c);
    const ring: number[] = [];
    for (let i = 0; i < n; i++) {
      const b = (i / n) * Math.PI * 2;
      const x = Math.cos(b) * r, z = Math.sin(b) * r;
      // tilt about the axis perpendicular to `ang`: the leaf faces out and up
      const along = x * Math.cos(ang) + z * Math.sin(ang);
      ring.push(push(cx + x, cy + along * tilt, cz + z, rimC));
    }
    for (let i = 0; i < n; i++) idx.push(ctr, ring[(i + 1) % n]!, ring[i]!);
  };
  // leaves: round, heart-ish, overlapping, tipped up a little
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + rnd(k + 70) * 0.5;
    const d = 0.08 + 0.1 * rnd(k + 71);
    const g = 0.85 + 0.25 * rnd(k + 72);
    disc(Math.cos(a) * d, 0.05 + 0.06 * rnd(k + 73), Math.sin(a) * d, 0.09 + 0.04 * rnd(k + 74), 0.35, a, [0.16 * g, 0.32 * g, 0.1 * g], [0.12 * g, 0.26 * g, 0.08 * g], 8);
  }
  // flowers: five-petalled yellow cups on short stalks
  for (let k = 0; k < 5; k++) {
    const a = rnd(k + 80) * Math.PI * 2;
    const d = 0.03 + 0.12 * rnd(k + 81);
    const y = 0.16 + 0.08 * rnd(k + 82);
    const fx = Math.cos(a) * d, fz = Math.sin(a) * d;
    const s0 = push(fx - 0.006, 0.02, fz, [0.2, 0.35, 0.12]), s1 = push(fx + 0.006, 0.02, fz, [0.2, 0.35, 0.12]), s2 = push(fx, y, fz, [0.2, 0.35, 0.12]);
    idx.push(s0, s1, s2);
    disc(fx, y + 0.01, fz, 0.055, 0.5, a, [0.95, 0.66, 0.08], [1.0, 0.85, 0.16], 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
