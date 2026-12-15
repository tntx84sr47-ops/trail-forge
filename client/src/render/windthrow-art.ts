/**
 * GFX-WINDTHROW art (three.js geometry, vertex colours, no textures): a fallen trunk (unit length along +z, unit base
 * radius, tapering, with broken branch stubs and moss along its top), the root plate torn up on end (a ragged upright
 * disc of soil with roots sticking out of it, its face toward −z where the trunk is gone), and the pit it left (a dark
 * soil disc fading out at the rim).
 */
import * as THREE from 'three';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A trunk lying along +z from z 0 (base, radius 1) to z 1 (tip, radius 0.45); scaled (r, r, len) per instance. */
export function trunkGeometry(): THREE.BufferGeometry {
  const RS = 9, LS = 8;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const bark = [0.3, 0.22, 0.15], grey = [0.4, 0.36, 0.31], moss = [0.27, 0.38, 0.14];
  for (let j = 0; j <= LS; j++) {
    const t = j / LS;
    const rad = 1 - 0.55 * t;
    for (let i = 0; i <= RS; i++) {
      const a = (i / RS) * Math.PI * 2;
      // bark ridges: a little noise round and along
      const n = 1 + 0.07 * (rnd(i * 31 + j * 7) - 0.5);
      const x = Math.cos(a) * rad * n, y = Math.sin(a) * rad * n;
      pos.push(x, y, t);
      const up = Math.max(0, Math.sin(a)); // the top of the log
      const m = Math.min(1, Math.max(0, (up - 0.35) * 1.8)) * (0.6 + 0.4 * rnd(i * 7 + j * 13 + 3));
      const g = 0.3 + 0.4 * rnd(i * 3 + j * 17);
      const c = bark.map((b, k) => (b * (1 - g) + grey[k]! * g) * (1 - m) + moss[k]! * m);
      // underside in its own shadow, darker
      const dark = 0.7 + 0.3 * (y / rad + 1) / 2;
      col.push(c[0]! * dark, c[1]! * dark, c[2]! * dark);
    }
  }
  for (let j = 0; j < LS; j++) for (let i = 0; i < RS; i++) {
    const a = j * (RS + 1) + i, b = a + 1, c = a + RS + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  // the broken tip: a jagged cap
  const tip = pos.length / 3;
  pos.push(0, 0, 1.02);
  col.push(0.55, 0.45, 0.32);
  for (let i = 0; i < RS; i++) idx.push(tip, LS * (RS + 1) + i, LS * (RS + 1) + i + 1);
  // branch stubs: short broken cones off the sides and top, pointing back toward the crown end
  const stubs: [number, number][] = [[0.3, 0.6], [0.4, 2.5], [0.48, 1.3], [0.56, 3.6], [0.63, 0.1], [0.7, 2.0], [0.76, 1.0], [0.82, 2.9], [0.88, 0.4], [0.93, 1.8]];
  for (const [t, a] of stubs) {
    const rad = 1 - 0.55 * t;
    // across the trunk only: the instance scales z by the trunk's length, so any z in a stub would stretch it along the log
    const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0).normalize();
    const base = new THREE.Vector3(Math.cos(a) * rad * 0.9, Math.sin(a) * rad * 0.9, t);
    const len = 1.6 + 1.4 * rnd(t * 99);
    const tipP = base.clone().addScaledVector(dir, len);
    const side = new THREE.Vector3(0, 0, 1).cross(dir).normalize().multiplyScalar(0.36);
    const up = new THREE.Vector3(0, 0, 0.016); // ~0.15–0.2 m along a 10–13 m log
    const s0 = pos.length / 3;
    for (const o of [side, up, side.clone().negate(), up.clone().negate()]) {
      const p = base.clone().add(o);
      pos.push(p.x, p.y, p.z);
      col.push(0.33, 0.28, 0.22);
    }
    pos.push(tipP.x, tipP.y, tipP.z);
    col.push(0.5, 0.44, 0.36);
    for (let k = 0; k < 4; k++) idx.push(s0 + k, s0 + ((k + 1) % 4), s0 + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * The root plate: a ragged upright disc of radius 1 (in the xy plane, centre at the origin), soil on both faces, the
 * torn face toward −z bulging out in a mound of earth, a band of turf along its top rim (the ground it tore up), and
 * roots hanging out of the torn face and the rim: many thin ones, a few thick ones, all drooping.
 */
export function plateGeometry(): THREE.BufferGeometry {
  const N = 18;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const soil = [0.62, 0.4, 0.2], wet = [0.44, 0.28, 0.14], turf = [0.3, 0.44, 0.13], root = [0.5, 0.38, 0.25];
  const rim: number[] = [];
  for (let i = 0; i < N; i++) rim.push(0.72 + 0.4 * rnd(i * 5 + 1));
  const push = (x: number, y: number, z: number, c: readonly number[], k = 1): number => {
    pos.push(x, y, z);
    col.push(c[0]! * k, c[1]! * k, c[2]! * k);
    return pos.length / 3 - 1;
  };
  const ringPts = (f: number, z: number, c: readonly number[], seed: number): number[] =>
    rim.map((r, i) => {
      const a = (i / N) * Math.PI * 2;
      return push(Math.cos(a) * r * f, Math.sin(a) * r * f, z, c, 0.8 + 0.4 * rnd(i * 13 + seed));
    });
  // torn face (−z): centre mound, a middle ring, the rim
  const c0 = push(0, -0.05, -0.42, wet, 0.9);
  const mid = ringPts(0.55, -0.3, soil, 3);
  const outF = ringPts(1, -0.14, soil, 4);
  // the back (+z): flatter, darker
  const c1 = push(0, 0, 0.2, wet, 0.8);
  const outB = ringPts(1, 0.14, wet, 5);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    idx.push(c0, mid[j]!, mid[i]!, mid[i]!, mid[j]!, outF[j]!, mid[i]!, outF[j]!, outF[i]!);
    idx.push(c1, outB[i]!, outB[j]!);
  }
  // the rim band, its own vertices: turf along the top, soil round the rest
  const bandF: number[] = [], bandB: number[] = [];
  rim.forEach((r, i) => {
    const a = (i / N) * Math.PI * 2;
    const c = Math.sin(a) > 0.35 ? turf : soil;
    const k = 0.85 + 0.3 * rnd(i * 17 + 9);
    bandF.push(push(Math.cos(a) * r, Math.sin(a) * r, -0.14, c, k));
    bandB.push(push(Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02 + (c === turf ? 0.05 : 0), 0.14, c, k));
  });
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    idx.push(bandF[i]!, bandF[j]!, bandB[i]!, bandF[j]!, bandB[j]!, bandB[i]!);
  }
  // roots: thin tapering spikes, drooping
  const spike = (base: THREE.Vector3, dir: THREE.Vector3, len: number, w: number, c: readonly number[]): void => {
    const tipP = base.clone().addScaledVector(dir, len);
    const side = new THREE.Vector3(0, 1, 0).cross(dir);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize().multiplyScalar(w);
    const up = dir.clone().cross(side).normalize().multiplyScalar(w);
    const s0 = pos.length / 3;
    for (const o of [side, up, side.clone().negate()]) push(base.x + o.x, base.y + o.y, base.z + o.z, c);
    push(tipP.x, tipP.y, tipP.z, c, 1.15);
    for (let q = 0; q < 3; q++) idx.push(s0 + q, s0 + ((q + 1) % 3), s0 + 3);
  };
  for (let k = 0; k < 52; k++) {
    const onFace = k < 26;
    const thick = k % 8 === 0;
    const a = rnd(k * 3 + 7) * Math.PI * 2;
    const ri = Math.floor((a / (Math.PI * 2)) * N) % N;
    const rr = onFace ? 0.15 + 0.7 * rnd(k * 3 + 8) : rim[ri]! * 0.97;
    const base = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, onFace ? -0.42 + 0.3 * rr : -0.05);
    const out = onFace ? new THREE.Vector3(Math.cos(a) * 0.4, Math.sin(a) * 0.4, -1) : new THREE.Vector3(Math.cos(a), Math.sin(a), -0.25);
    const dir = out.normalize().add(new THREE.Vector3(0, -0.55, 0)).normalize();
    spike(base, dir, (thick ? 0.35 : onFace ? 0.12 : 0.2) + (thick ? 0.25 : 0.3) * rnd(k * 3 + 9), thick ? 0.055 : onFace ? 0.022 : 0.032, root);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The pit: a unit disc on the ground, dark damp soil in the middle fading out at the rim (vertex alpha). */
export function pitGeometry(): THREE.BufferGeometry {
  const N = 18;
  const pos: number[] = [0, 0, 0], col: number[] = [0.16, 0.12, 0.08, 0.95], idx: number[] = [];
  for (const [r, a] of [[0.6, 0.8], [1, 0]] as const) {
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const rr = r * (0.9 + 0.15 * rnd(i * 7 + r * 10));
      pos.push(Math.cos(t) * rr, 0, Math.sin(t) * rr);
      col.push(0.2, 0.15, 0.1, a);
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

/**
 * W2: a snag, the standing stump of a snapped tree: a unit trunk from y 0 (radius 1) to y 1 (radius 0.85) that ends in
 * a jagged break: long splinters of pale broken wood, one side torn higher than the other; scaled (r, height, r).
 */
export function snagGeometry(): THREE.BufferGeometry {
  const RS = 9, LS = 4;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const bark = [0.3, 0.22, 0.15], grey = [0.4, 0.36, 0.31], wood = [0.72, 0.62, 0.45];
  // the break: per side how high the trunk still reaches (0.8 .. 1.05), torn higher on one side
  const top: number[] = [];
  for (let i = 0; i <= RS; i++) {
    const a = (i / RS) * Math.PI * 2;
    top.push(0.84 + 0.12 * Math.max(0, Math.cos(a)) + 0.1 * rnd(i * 19 + 5) * (i % 2));
  }
  top[RS] = top[0]!;
  for (let j = 0; j <= LS; j++) {
    const t = j / LS;
    for (let i = 0; i <= RS; i++) {
      const a = (i / RS) * Math.PI * 2;
      const y = t * top[i]!;
      const rad = 1 - 0.15 * y;
      const n = 1 + 0.06 * (rnd(i * 31 + j * 7) - 0.5);
      pos.push(Math.cos(a) * rad * n, y, Math.sin(a) * rad * n);
      const g = 0.3 + 0.4 * rnd(i * 3 + j * 17);
      // the very top ring is bare broken wood
      const c = j === LS ? wood : bark.map((b, k) => b * (1 - g) + grey[k]! * g);
      const foot = 0.75 + 0.25 * t;
      col.push(c[0]! * foot, c[1]! * foot, c[2]! * foot);
    }
  }
  for (let j = 0; j < LS; j++) for (let i = 0; i < RS; i++) {
    const a = j * (RS + 1) + i, b = a + 1, c = a + RS + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  // the broken face: a low centre, pale wood
  const ctr = pos.length / 3;
  pos.push(0, 0.8, 0);
  col.push(wood[0]! * 0.85, wood[1]! * 0.85, wood[2]! * 0.85);
  for (let i = 0; i < RS; i++) idx.push(ctr, LS * (RS + 1) + i + 1, LS * (RS + 1) + i);
  // splinters standing up from the break
  for (let k = 0; k < 7; k++) {
    const a = rnd(k * 5 + 2) * Math.PI * 2;
    const rr = 0.35 + 0.5 * rnd(k * 5 + 3);
    const y0 = 0.82 + 0.1 * Math.max(0, Math.cos(a));
    const hgt = 0.12 + 0.28 * rnd(k * 5 + 4) * (0.5 + 0.5 * Math.max(0, Math.cos(a)));
    const s0 = pos.length / 3;
    const w = 0.12;
    pos.push(Math.cos(a - w) * rr, y0, Math.sin(a - w) * rr, Math.cos(a + w) * rr, y0, Math.sin(a + w) * rr, Math.cos(a) * rr * 0.6, y0, Math.sin(a) * rr * 0.6);
    pos.push(Math.cos(a) * rr * 0.9, y0 + hgt, Math.sin(a) * rr * 0.9);
    for (let q = 0; q < 4; q++) col.push(wood[0]!, wood[1]!, wood[2]!);
    idx.push(s0, s0 + 1, s0 + 3, s0 + 1, s0 + 2, s0 + 3, s0 + 2, s0, s0 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
