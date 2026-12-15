/**
 * GFX-PLACES art: every landmark is built from a few low-poly, vertex-coloured parts in its local frame (origin on
 * the ground, +z toward the water or the road). Each part says how it sits: on the ground under it, at the top of a post
 * that reaches up from the lake bed, or on a deck over the water — render/landmarks.ts places and merges the parts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PlaceArt } from './places-model.ts';

export interface Part {
  g: THREE.BufferGeometry;
  /** local position of the part's origin */
  x: number;
  z: number;
  /** 'ground': origin on the ground there; 'top': origin `top` m above the ground or the water surface, whichever is
   *  higher (a post reaching up from the bed); 'deck': origin on a deck 0.45 m over the water or 0.2 m over the bank */
  sit: 'ground' | 'top' | 'deck';
  top?: number;
}

// ---- palette (sRGB hex, as the other procedural art) ----
const C = {
  wood: 0x6b5238, woodDark: 0x463627, woodGrey: 0x8f8574, woodPale: 0x9a8566, rope: 0xa58f62, ropeDark: 0x5e5038,
  reed: 0xb59a5a, reedDark: 0x7c6838, stone: 0x8a857c, stoneDark: 0x5d5a55, moss: 0x4f6a2c, fern: 0x3d6b22, fernTip: 0x7aa244,
  hay: 0xc9ad62, hayDark: 0x9c8443, petalW: 0xf1ede0, petalY: 0xe6c23a, petalP: 0x9a5fb0, petalB: 0x5876c8, petalR: 0xc0392b, stem: 0x4b6e2a,
  rail: 0x84705a, granite: 0x9c978e, lichen: 0xb7b27a, willow: 0x7f9a3e,
  cloth: 0xe9e2d0, clothRed: 0xa8362c, clay: 0x9c5a37, bread: 0xb07a3a, boat: 0x4f7a78, tar: 0x2a2622, net: 0x8a8576,
};

let seedN = 1;
const rnd = (): number => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };

function painted(g: THREE.BufferGeometry, hex: number, jitter = 0.06): THREE.BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  const n = g2.attributes.position!.count;
  const c = new THREE.Color(hex);
  const k = 1 + (rnd() - 0.5) * 2 * jitter;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r * k, c.g * k, c.b * k], i * 3);
  g2.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const key of Object.keys(g2.attributes)) if (key !== 'position' && key !== 'normal' && key !== 'color') g2.deleteAttribute(key);
  return g2;
}
const place = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
const box = (w: number, h: number, d: number, hex: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry =>
  place(painted(new THREE.BoxGeometry(w, h, d), hex), x, y, z, rx, ry, rz);
const cyl = (r0: number, r1: number, h: number, hex: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, seg = 6): THREE.BufferGeometry =>
  place(painted(new THREE.CylinderGeometry(r1, r0, h, seg), hex), x, y, z, rx, ry, rz);
const merge = (gs: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(gs, false)!;

/** A rounded stone, squashed, with moss (or a paler top) on its upward faces. */
function rock(r: number, squash: number, hex: number, topHex: number | null, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const k = 0.85 + 0.3 * rnd();
    p.setXYZ(i, p.getX(i) * k * (1.15), p.getY(i) * k * squash, p.getZ(i) * k);
  }
  const g2 = painted(g.toNonIndexed(), hex, 0.08);
  g2.computeVertexNormals();
  if (topHex !== null) {
    const col = g2.attributes.color!, nrm = g2.attributes.normal!;
    const t = new THREE.Color(topHex);
    for (let i = 0; i < col.count; i++) if (nrm.getY(i) > 0.55) col.setXYZ(i, t.r, t.g, t.b);
  }
  return place(g2, x, y, z, 0, rnd() * 6.28, 0);
}

/** A fern frond: a strip rising then drooping, serrated (alternate wide / narrow), dark at the base, paler at the tip. */
function frond(len: number, yaw: number, lift: number): THREE.BufferGeometry {
  const seg = 7;
  const pos: number[] = [], col: number[] = [];
  const a = new THREE.Color(C.fern), b = new THREE.Color(C.fernTip);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    pts.push(new THREE.Vector3(0, Math.sin(t * Math.PI * 0.8) * len * lift, t * len));
  }
  for (let i = 0; i < seg; i++) {
    const t0 = i / seg, t1 = (i + 1) / seg;
    const w0 = (i % 2 ? 0.09 : 0.16) * len * (1 - t0 * 0.8), w1 = ((i + 1) % 2 ? 0.09 : 0.16) * len * (1 - t1 * 0.8);
    const p0 = pts[i]!, p1 = pts[i + 1]!;
    const c0 = a.clone().lerp(b, t0), c1 = a.clone().lerp(b, t1);
    const quad = [[p0.x - w0, p0.y, p0.z, c0], [p0.x + w0, p0.y, p0.z, c0], [p1.x + w1, p1.y, p1.z, c1], [p1.x - w1, p1.y, p1.z, c1]] as const;
    for (const k of [0, 1, 2, 0, 2, 3]) { const q = quad[k]!; pos.push(q[0], q[1], q[2]); col.push(q[3].r, q[3].g, q[3].b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return place(g, 0, 0, 0, 0, yaw, 0);
}

function fernClump(s: number): THREE.BufferGeometry {
  const n = 6 + Math.floor(rnd() * 3);
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) gs.push(frond(s * (0.75 + 0.4 * rnd()), (i / n) * Math.PI * 2 + rnd() * 0.5, 0.55 + 0.3 * rnd()));
  return merge(gs);
}

// ---------------------------------------------------------------- the landmarks
function fernCircle(): Part[] {
  const parts: Part[] = [];
  // the flat mossy stone at the heart of the circle (a seat for the first family photo) and a fallen log beside it
  parts.push({ g: rock(0.75, 0.42, C.stone, C.moss, 0, 0.12, 0), x: 0, z: 0, sit: 'ground' });
  parts.push({ g: merge([cyl(0.2, 0.18, 2.1, C.woodDark, 0, 0.17, 0, 0, 0, Math.PI / 2, 7), rock(0.16, 0.6, C.moss, C.moss, 0.9, 0.3, 0.05)]), x: -0.3, z: -1.3, sit: 'ground' });
  const N = 15;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rnd() * 0.2;
    const r = 2.3 + rnd() * 0.6;
    parts.push({ g: fernClump(0.75 + rnd() * 0.45), x: Math.sin(a) * r, z: Math.cos(a) * r, sit: 'ground' });
  }
  return parts;
}

function pebbles(): Part[] {
  const parts: Part[] = [];
  const tones = [C.stone, 0x9b9488, 0x7f7a73, 0xa08f74, 0x6f7479, 0xb0a99b];
  for (let i = 0; i < 46; i++) {
    const u = (rnd() - 0.5) * 3.2, v = (rnd() - 0.3) * 2.4;
    const r = 0.05 + 0.13 * rnd() ** 1.5;
    parts.push({ g: rock(r, 0.5 + 0.2 * rnd(), tones[Math.floor(rnd() * tones.length)]!, null, 0, r * 0.25, 0), x: u, z: v, sit: 'ground' });
  }
  // three big smooth stones at the back: the «museum sample» ones
  for (const [x, z, r] of [[-0.9, -1.2, 0.42], [0.4, -1.4, 0.34], [1.3, -0.9, 0.28]] as const) parts.push({ g: rock(r, 0.62, 0x8c8780, 0xa5a198, 0, r * 0.3, 0), x, z, sit: 'ground' });
  return parts;
}

function reedHide(): Part[] {
  const W = 2.3, D = 1.7, F = 0.45, H = 1.35;
  const gs: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]] as const) gs.push(cyl(0.07, 0.07, F + H + 0.1, C.woodDark, x, (F + H + 0.1) / 2 - 0.1, z));
  gs.push(box(W, 0.06, D, C.wood, 0, F, 0)); // floor
  // back wall with a door gap, side walls, and the front wall with the long viewing slot toward the water
  gs.push(box(W * 0.3, H, 0.05, C.woodPale, -W * 0.35, F + H / 2, -D / 2), box(W * 0.3, H, 0.05, C.woodPale, W * 0.35, F + H / 2, -D / 2));
  gs.push(box(0.05, H, D, C.woodPale, -W / 2, F + H / 2, 0), box(0.05, H, D, C.woodPale, W / 2, F + H / 2, 0));
  gs.push(box(W, 0.8, 0.05, C.woodPale, 0, F + 0.4, D / 2), box(W, 0.28, 0.05, C.woodPale, 0, F + H - 0.14, D / 2));
  // reed screening tied over the lower walls: the hide disappears into the reedbed
  for (const [x, z, w, d] of [[-W / 2 - 0.04, 0, 0.04, D], [W / 2 + 0.04, 0, 0.04, D], [0, D / 2 + 0.04, W, 0.04]] as const) gs.push(box(w, 0.75, d, C.reed, x, F + 0.36, z));
  gs.push(box(W * 0.9, 0.04, 0.22, C.wood, 0, F + 0.82, D / 2 - 0.12)); // elbow board under the slot
  // reed-thatched roof, ridge along x, deep eaves; a darker ridge roll
  const rw = D / 2 + 0.45;
  gs.push(box(W + 0.6, 0.16, rw * 1.08, C.reed, 0, F + H + 0.32, -rw / 2 + 0.04, -0.55));
  gs.push(box(W + 0.6, 0.16, rw * 1.08, C.reed, 0, F + H + 0.32, rw / 2 - 0.04, 0.55));
  // the darker, weathered eaves of the thatch
  gs.push(box(W + 0.62, 0.17, 0.2, C.reedDark, 0, F + H + 0.04, -rw + 0.08, -0.55), box(W + 0.62, 0.17, 0.2, C.reedDark, 0, F + H + 0.04, rw - 0.08, 0.55));
  gs.push(cyl(0.11, 0.11, W + 0.7, C.reedDark, 0, F + H + 0.6, 0, 0, 0, Math.PI / 2));
  // steps up to the door
  gs.push(box(0.6, 0.06, 0.3, C.wood, 0, 0.22, -D / 2 - 0.3));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  // cut reed bundles leaning on the side walls
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const b: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) b.push(cyl(0.012, 0.008, 1.7 + rnd() * 0.3, C.reed, (rnd() - 0.5) * 0.14, 0.85, (rnd() - 0.5) * 0.14, 0, 0, 0, 3));
    b.push(cyl(0.09, 0.09, 0.05, C.ropeDark, 0, 0.9, 0));
    parts.push({ g: place(merge(b), 0, 0, 0, 0, 0, s * 0.28), x: s * (W / 2 + 0.3), z: -0.5 + i * 0.5, sit: 'ground' });
  }
  return parts;
}

function longTable(): Part[] {
  const L = 4.6, T = 0.78;
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) gs.push(box(L, 0.05, 0.3, [C.wood, C.woodPale, C.wood][i]!, 0, T, -0.31 + i * 0.31));
  for (const x of [-1.9, 0, 1.9]) for (const s of [-1, 1]) gs.push(box(0.07, 1.02, 0.07, C.woodDark, x, T / 2, 0, s * 0.62, 0, 0));
  gs.push(box(L * 0.9, 0.05, 0.05, C.woodDark, 0, 0.32, 0)); // stretcher
  // benches both sides
  for (const s of [-1, 1]) {
    gs.push(box(L * 0.95, 0.05, 0.28, C.woodPale, 0, 0.45, s * 0.8));
    for (const x of [-1.9, -0.6, 0.6, 1.9]) gs.push(box(0.06, 0.45, 0.22, C.woodDark, x, 0.22, s * 0.8));
  }
  // Marta's things: a runner, a jug, bowls, a loaf, a basket of apples
  gs.push(box(L * 0.75, 0.012, 0.36, C.cloth, 0, T + 0.03, 0), box(L * 0.75, 0.013, 0.05, C.clothRed, 0, T + 0.035, 0.12), box(L * 0.75, 0.013, 0.05, C.clothRed, 0, T + 0.035, -0.12));
  gs.push(cyl(0.08, 0.06, 0.24, C.clay, -0.4, T + 0.15, 0.02, 0, 0, 0, 8), cyl(0.04, 0.045, 0.06, C.clay, -0.4, T + 0.3, 0.02, 0, 0, 0, 8));
  for (const x of [-1.6, -0.9, 0.5, 1.3]) for (const s of [-1, 1]) gs.push(cyl(0.05, 0.09, 0.05, 0xb88a5a, x + s * 0.12, T + 0.055, s * 0.2, 0, 0, 0, 8));
  gs.push(place(painted(new THREE.SphereGeometry(0.16, 8, 6).scale(1.5, 0.55, 0.9), C.bread), 0.1, T + 0.1, 0));
  gs.push(cyl(0.14, 0.17, 0.14, C.reedDark, 1.9, T + 0.1, 0.02, 0, 0, 0, 8));
  for (let i = 0; i < 5; i++) gs.push(place(painted(new THREE.SphereGeometry(0.045, 6, 4), i % 2 ? 0xa83a24 : 0x9aa83a), 1.9 + (rnd() - 0.5) * 0.14, T + 0.19, (rnd() - 0.5) * 0.14));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  // a lantern post at the end of the table
  parts.push({ g: merge([cyl(0.06, 0.05, 2.1, C.woodDark, 0, 1.05, 0), box(0.5, 0.05, 0.05, C.woodDark, 0.22, 2.0, 0), box(0.16, 0.24, 0.16, 0x3a3328, 0.42, 1.8, 0), box(0.11, 0.16, 0.11, 0xf2d28a, 0.42, 1.8, 0)]), x: L / 2 + 0.6, z: 0, sit: 'ground' });
  return parts;
}

function boatUpturned(): THREE.BufferGeometry {
  // hull: the top half of a stretched sphere turned keel up, faded paint, a tarred rim and keel
  const hull = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.62, 0.38, 1.9);
  const gs = [place(painted(hull, C.boat, 0.1), 0, 0.02, 0), cyl(0.035, 0.035, 3.7, C.tar, 0, 0.4, 0, Math.PI / 2, 0, 0, 4), box(1.28, 0.05, 3.6, C.tar, 0, 0.02, 0)];
  return merge(gs);
}

function netRack(): THREE.BufferGeometry {
  const gs = [cyl(0.05, 0.04, 1.9, C.woodDark, -1.1, 0.95, 0), cyl(0.05, 0.04, 1.9, C.woodDark, 1.1, 0.95, 0), cyl(0.035, 0.035, 2.5, C.woodGrey, 0, 1.82, 0, 0, 0, Math.PI / 2)];
  // the drying net: a coarse mesh of thin twine (verticals sagging a little, a few rows across), cork floats on top
  for (let i = 0; i < 13; i++) { const h = 0.9 + rnd() * 0.35; gs.push(box(0.018, h, 0.018, C.net, -0.96 + i * 0.16, 1.8 - h / 2, 0, 0, 0, (rnd() - 0.5) * 0.12)); }
  for (let j = 0; j < 4; j++) gs.push(box(1.95, 0.016, 0.016, C.net, 0, 1.62 - j * 0.24 - (j > 1 ? 0.05 : 0), 0, 0, 0, (rnd() - 0.5) * 0.04));
  for (let i = 0; i < 5; i++) gs.push(cyl(0.05, 0.05, 0.08, 0xc8a46a, -0.8 + i * 0.4, 1.75, 0.02, Math.PI / 2, 0, 0, 6));
  return merge(gs);
}

function jetty(reach: boolean): Part[] {
  const parts: Part[] = [];
  if (reach) {
    // the deck runs from the bank (z -1) out over the water (z 7); its posts reach down to the bed
    const deck: THREE.BufferGeometry[] = [];
    for (let z = -1; z <= 7.01; z += 0.24) {
      if (rnd() < 0.05) continue; // a missing plank or two: an old jetty
      deck.push(box(1.4 + (rnd() - 0.5) * 0.08, 0.05, 0.2, rnd() < 0.3 ? C.woodGrey : C.wood, (rnd() - 0.5) * 0.04, 0, z, 0, (rnd() - 0.5) * 0.04, 0));
    }
    deck.push(box(0.1, 0.1, 8.2, C.woodDark, -0.6, -0.1, 3), box(0.1, 0.1, 8.2, C.woodDark, 0.6, -0.1, 3));
    parts.push({ g: merge(deck), x: 0, z: 0, sit: 'deck' });
    for (let z = 0; z <= 7; z += 2.3) for (const s of [-1, 1]) {
      const h = z > 6 ? 0.75 : 0.05; // the last pair stand up as mooring bollards
      parts.push({ g: cyl(0.09, 0.08, 4, C.woodDark, 0, -2, 0), x: s * 0.72, z, sit: 'top', top: 0.45 + h });
    }
    // a rope coil on the end of the jetty
    parts.push({ g: place(painted(new THREE.TorusGeometry(0.18, 0.035, 5, 12), C.rope), 0, 0.05, 0, Math.PI / 2, 0, 0), x: 0.3, z: 6.4, sit: 'deck' });
  }
  // on the bank: the old upturned boat («traces of an old boat») and the net rack
  parts.push({ g: place(boatUpturned(), 0, 0, 0, 0, 0.5, 0.05), x: -2.4, z: reach ? -1.6 : 0.4, sit: 'ground' });
  parts.push({ g: netRack(), x: 2.1, z: reach ? -2.2 : -0.6, sit: 'ground' });
  return parts;
}

function viewBench(): Part[] {
  const gs: THREE.BufferGeometry[] = [];
  gs.push(box(1.7, 0.05, 0.36, C.woodPale, 0, 0.46, 0));
  for (const x of [-0.7, 0.7]) gs.push(box(0.08, 0.46, 0.36, C.woodDark, x, 0.23, 0), box(0.08, 0.9, 0.06, C.woodDark, x, 0.68, -0.2, -0.18));
  for (let i = 0; i < 3; i++) gs.push(box(1.7, 0.1, 0.03, C.woodPale, 0, 0.62 + i * 0.16, -0.21 - i * 0.03, -0.18));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  // worn flagstones in front, a little cairn beside
  for (const [x, z] of [[-0.5, 0.6], [0.45, 0.65], [0, 1.25], [-0.3, -0.4], [0.5, -0.45]] as const) parts.push({ g: place(painted(new THREE.CylinderGeometry(0.34, 0.36, 0.06, 7), rnd() < 0.5 ? C.stone : 0x9a958b), 0, 0.02, 0, 0, rnd(), 0), x, z, sit: 'ground' });
  parts.push({ g: merge([rock(0.26, 0.6, C.stoneDark, null, 0, 0.1, 0), rock(0.18, 0.7, C.stone, null, 0, 0.3, 0), rock(0.11, 0.8, 0x9a958b, null, 0, 0.45, 0)]), x: 1.35, z: 0.2, sit: 'ground' });
  return parts;
}

function mooring(reach: boolean): Part[] {
  const parts: Part[] = [];
  // a line of weathered posts walking toward the water (or where the water once was), each leaning its own way
  for (let i = 0; i < 5; i++) {
    const z = -1.2 + i * 2.2;
    const top = 1.35 + 0.6 * rnd();
    const g = merge([cyl(0.17, 0.14, 4, C.woodGrey, 0, -2, 0, 0, 0, 0, 7), cyl(0.14, 0.08, 0.1, C.woodDark, 0, 0.03, 0, 0, 0, 0, 7)]);
    const gs = [place(g, 0, 0, 0, (rnd() - 0.5) * 0.18, 0, (rnd() - 0.5) * 0.18)];
    if (i % 2 === 0 || i === 3) gs.push(place(painted(new THREE.TorusGeometry(0.2, 0.045, 5, 12), i === 3 ? C.ropeDark : C.rope), 0, -0.45, 0, Math.PI / 2, 0, 0));
    parts.push({ g: merge(gs), x: (rnd() - 0.5) * 0.3, z, sit: 'top', top: reach ? top : top * 0.9 });
  }
  // what is left of the planking on the first two posts, one board broken and hanging
  parts.push({ g: merge([box(0.26, 0.06, 2.4, C.woodGrey, -0.2, 0.9, 0), box(0.26, 0.06, 1.3, C.woodGrey, 0.08, 0.9, -0.5), box(0.26, 0.06, 1.1, C.woodDark, 0.36, 0.6, 0.55, 0.55, 0, 0)]), x: 0, z: -0.1, sit: 'ground' });
  // a frayed rope end lying in the grass
  const rope: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) rope.push(cyl(0.025, 0.025, 0.42, C.rope, 0.6 + Math.sin(i * 0.9) * 0.2, 0.03, -0.9 + i * 0.36, Math.PI / 2, 0, Math.sin(i) * 0.4, 4));
  parts.push({ g: merge(rope), x: 0, z: 0, sit: 'ground' });
  return parts;
}

// ---------------------------------------------------------------- L2: the Hay Meadow
/** A flower: a thin stem with a small head (flat star of petals) of the given colour. */
function flower(h: number, hex: number, x: number, z: number, head = 0.06): THREE.BufferGeometry {
  const lean = (rnd() - 0.5) * 0.25;
  return merge([
    cyl(0.008, 0.006, h, C.stem, x, h / 2, z, lean, 0, 0, 3),
    place(painted(new THREE.CylinderGeometry(head, head * 0.6, 0.02, 6), hex, 0.1), x, h, z + Math.sin(lean) * h * 0.5, lean, rnd() * 6, 0),
  ]);
}

function paddock(): Part[] {
  // a round post-and-rail corral, 9 m across, a gate on the near side, a trough and a hay rack inside
  const R = 4.5, N = 14;
  const parts: Part[] = [];
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
    const x0 = Math.sin(a0) * R, z0 = Math.cos(a0) * R, x1 = Math.sin(a1) * R, z1 = Math.cos(a1) * R;
    parts.push({ g: cyl(0.08, 0.07, 1.45, C.woodDark, 0, 0.72, 0, 0, 0, 0, 6), x: x0, z: z0, sit: 'ground' });
    if (i === 0) continue; // the gate gap toward +z
    const L = Math.hypot(x1 - x0, z1 - z0), yaw = Math.atan2(x1 - x0, z1 - z0);
    parts.push({ g: merge([box(0.07, 0.09, L + 0.1, C.rail, 0, 1.2, 0, 0, yaw, 0), box(0.07, 0.09, L + 0.1, C.rail, 0, 0.72, 0, 0, yaw, 0)]), x: (x0 + x1) / 2, z: (z0 + z1) / 2, sit: 'ground' });
  }
  // the gate, swung half open
  const ga = Math.PI / N;
  parts.push({ g: merge([box(1.8, 0.08, 0.06, C.rail, 0.9, 1.15, 0), box(1.8, 0.08, 0.06, C.rail, 0.9, 0.7, 0), box(1.9, 0.07, 0.06, C.rail, 0.9, 0.93, 0, 0, 0, 0.27), box(0.08, 1.0, 0.08, C.woodDark, 1.75, 0.9, 0)]), x: Math.sin(0) * R, z: Math.cos(0) * R, sit: 'ground' });
  void ga;
  // water trough (a hollowed log on legs) and a hay rack with hay
  parts.push({ g: merge([box(1.6, 0.35, 0.5, C.woodDark, 0, 0.35, 0), box(1.45, 0.05, 0.36, 0x355a66, 0, 0.5, 0)]), x: -2.2, z: -1.2, sit: 'ground' });
  parts.push({ g: merge([box(0.08, 1.4, 0.08, C.woodDark, -0.6, 0.7, 0), box(0.08, 1.4, 0.08, C.woodDark, 0.6, 0.7, 0), box(1.3, 0.06, 0.6, C.woodDark, 0, 0.7, 0), place(painted(new THREE.BoxGeometry(1.1, 0.5, 0.55), C.hay, 0.1), 0, 1.0, 0, 0.1, 0, 0.05)]), x: 2.0, z: -1.8, sit: 'ground' });
  // a horseshoe nailed on the gatepost (luck), a bucket by the trough
  parts.push({ g: place(painted(new THREE.TorusGeometry(0.07, 0.015, 4, 8, Math.PI * 1.4), 0x56585c), 0, 1.3, 0.09, 0, 0, Math.PI * 0.8), x: 0, z: R, sit: 'ground' });
  parts.push({ g: cyl(0.14, 0.12, 0.28, 0x7c6a4f, 0, 0.14, 0, 0, 0, 0, 8), x: -1.2, z: -0.7, sit: 'ground' });
  return parts;
}

function flowerPicnic(): Part[] {
  const parts: Part[] = [];
  // a long strip of meadow flowers: ox-eye daisies, buttercups, cornflowers, knapweed, poppies
  const tones = [C.petalW, C.petalW, C.petalY, C.petalB, C.petalP, C.petalR];
  const fl: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 260; i++) {
    const u = (rnd() - 0.5) * 9, v = (rnd() - 0.5) * 2.2 * (1 - Math.abs(u) / 11);
    fl.push(flower(0.25 + rnd() * 0.35, tones[Math.floor(rnd() * tones.length)]!, u, v - 1.6));
  }
  parts.push({ g: merge(fl), x: 0, z: 0, sit: 'ground' });
  // the picnic: a checked blanket, a basket, two cups and an apple
  const cl: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) cl.push(box(0.3, 0.015, 0.3, (i + j) % 2 ? 0xb33a33 : C.cloth, -0.75 + i * 0.3, 0.02, -0.6 + j * 0.3));
  cl.push(merge([cyl(0.22, 0.25, 0.26, C.reedDark, 0.55, 0.15, 0.1, 0, 0, 0, 8), place(painted(new THREE.TorusGeometry(0.2, 0.02, 4, 10, Math.PI), C.reedDark), 0.55, 0.28, 0.1, 0, Math.PI / 2, 0)]));
  cl.push(cyl(0.04, 0.035, 0.08, C.cloth, -0.3, 0.06, 0.2, 0, 0, 0, 8), cyl(0.04, 0.035, 0.08, C.cloth, -0.1, 0.06, 0.3, 0, 0, 0, 8));
  cl.push(place(painted(new THREE.SphereGeometry(0.045, 6, 4), 0xa83a24), 0.1, 0.06, -0.2));
  parts.push({ g: merge(cl), x: 0.3, z: 0.9, sit: 'ground' });
  return parts;
}

function hayStack(): Part[] {
  const parts: Part[] = [];
  // small square bales stacked three-two-one, one tumbled off (the «domestic comedy»), a pitchfork in it
  const bale = (x: number, y: number, z: number, yaw: number, roll = 0): THREE.BufferGeometry => merge([
    place(painted(new THREE.BoxGeometry(0.9, 0.38, 0.46), C.hay, 0.1), x, y + 0.19, z, roll, yaw, 0),
    place(painted(new THREE.BoxGeometry(0.02, 0.39, 0.47), C.ropeDark), x - 0.22 * Math.cos(yaw), y + 0.19, z + 0.22 * Math.sin(yaw), roll, yaw, 0),
    place(painted(new THREE.BoxGeometry(0.02, 0.39, 0.47), C.ropeDark), x + 0.22 * Math.cos(yaw), y + 0.19, z - 0.22 * Math.sin(yaw), roll, yaw, 0),
  ]);
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) gs.push(bale(-0.95 + i * 0.95, 0, 0, 0), bale(-0.95 + i * 0.95, 0, 0.5, 0));
  for (let i = 0; i < 2; i++) gs.push(bale(-0.48 + i * 0.95, 0.38, 0.25, 0.04 * (i ? 1 : -1)));
  gs.push(bale(0, 0.76, 0.25, 0.12));
  parts.push({ g: merge(gs), x: 0, z: 0, sit: 'ground' });
  parts.push({ g: bale(0, 0, 0, 0.9, 0.25), x: 1.7, z: 1.2, sit: 'ground' });
  // loose hay scattered round the tumbled bale
  const loose: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 40; i++) loose.push(box(0.25 + rnd() * 0.2, 0.01, 0.015, C.hay, (rnd() - 0.5) * 1.6, 0.02, (rnd() - 0.5) * 1.2, 0, rnd() * 6, 0));
  parts.push({ g: merge(loose), x: 1.5, z: 1.2, sit: 'ground' });
  // the pitchfork stuck in the top bale
  parts.push({ g: merge([cyl(0.022, 0.022, 1.5, C.woodPale, 0, 0.75, 0, 0.25, 0, 0.12, 5), box(0.22, 0.03, 0.03, 0x5c5e60, 0.1, 0.02, -0.2, 0.25, 0, 0.12), box(0.015, 0.26, 0.015, 0x5c5e60, 0.03, -0.1, -0.22, 0.25, 0, 0.12), box(0.015, 0.26, 0.015, 0x5c5e60, 0.12, -0.1, -0.22, 0.25, 0, 0.12), box(0.015, 0.26, 0.015, 0x5c5e60, 0.21, -0.1, -0.22, 0.25, 0, 0.12)]), x: 0.1, z: 0.2, sit: 'ground', });
  parts[parts.length - 1]!.g.translate(0, 1.05, 0);
  return parts;
}

function butterflyPatch(): Part[] {
  const parts: Part[] = [];
  // tall flowering stands (purple knapweed and thistle, white yarrow) round a low resting log, butterflies on the heads
  const fl: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 140; i++) {
    const a = rnd() * Math.PI * 2, r = 1.0 + rnd() * 2.0;
    const tone = rnd() < 0.55 ? C.petalP : rnd() < 0.6 ? C.petalW : C.petalY;
    fl.push(flower(0.5 + rnd() * 0.45, tone, Math.sin(a) * r, Math.cos(a) * r, 0.05 + rnd() * 0.04));
  }
  parts.push({ g: merge(fl), x: 0, z: 0, sit: 'ground' });
  parts.push({ g: merge([cyl(0.22, 0.2, 1.8, C.woodDark, 0, 0.2, 0, 0, 0, Math.PI / 2, 7), cyl(0.2, 0.2, 0.02, C.woodPale, 0.9, 0.2, 0, 0, 0, Math.PI / 2, 7)]), x: 0, z: -0.3, sit: 'ground' });
  // butterflies: two little wings each, opened at different angles (peacock red, brimstone yellow, common blue)
  const bf: THREE.BufferGeometry[] = [];
  const wings = [0xc0502c, 0xe8d24a, 0x6a8ee0, 0xf0ece0];
  for (let i = 0; i < 12; i++) {
    const a = rnd() * Math.PI * 2, r = 1.0 + rnd() * 2.0, y = 0.55 + rnd() * 1.0, open = 0.3 + rnd() * 0.9, hex = wings[i % 4]!;
    const yaw = rnd() * 6.28;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    bf.push(place(painted(new THREE.PlaneGeometry(0.07, 0.06).translate(0.035, 0, 0), hex), x, y, z, 0, yaw, open));
    bf.push(place(painted(new THREE.PlaneGeometry(0.07, 0.06).translate(-0.035, 0, 0), hex), x, y, z, 0, yaw, -open));
  }
  parts.push({ g: merge(bf), x: 0, z: 0, sit: 'ground' });
  return parts;
}

function sunsetRock(): Part[] {
  // a big flat-topped granite boulder looking west, lichen on top, smaller stones at its foot, a worn step to climb it
  const parts: Part[] = [];
  parts.push({ g: rock(1.75, 0.5, 0x8f8a82, 0xb9b4a8, 0, 0.5, 0), x: 0, z: 0, sit: 'ground' });
  parts.push({ g: rock(0.7, 0.6, 0x8f8a82, 0xa7a294, 0, 0.2, 0), x: 1.4, z: -1.5, sit: 'ground' });
  // a few rusty-orange lichen rosettes on the sunny top
  const li: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) li.push(place(painted(new THREE.CircleGeometry(0.1 + rnd() * 0.12, 7), rnd() < 0.5 ? 0xc78a3c : C.lichen), (rnd() - 0.5) * 1.6, 0.97, (rnd() - 0.5) * 1.4, -Math.PI / 2, 0, 0));
  parts.push({ g: merge(li), x: 0, z: 0, sit: 'ground' });
  parts.push({ g: rock(0.45, 0.55, C.stoneDark, null, 0, 0.12, 0), x: -0.6, z: -1.9, sit: 'ground' });
  parts.push({ g: rock(0.4, 0.4, C.granite, C.moss, 0, 0.12, 0), x: 0.2, z: -1.7, sit: 'ground' }); // the step
  return parts;
}

function gateposts(): Part[] {
  // two old stone gateposts with notched sides (the old fence level), a fallen gate rotting between them,
  // and the tumbled remains of the dry-stone wall running off both ways
  const parts: Part[] = [];
  for (const s of [-1, 1]) {
    const gs = [box(0.38, 1.55, 0.38, C.granite, 0, 0.77, 0), box(0.4, 0.06, 0.4, C.lichen, 0, 1.56, 0)];
    for (let k = 0; k < 4; k++) gs.push(box(0.06, 0.05, 0.4, C.stoneDark, -s * 0.18, 0.4 + k * 0.28, 0));
    parts.push({ g: merge(gs), x: s * 1.3, z: 0, sit: 'ground' });
    for (let i = 0; i < 9; i++) {
      const u = s * (1.8 + i * 0.55);
      parts.push({ g: rock(0.18 + rnd() * 0.12, 0.6, rnd() < 0.5 ? C.granite : C.stone, rnd() < 0.4 ? C.moss : null, 0, 0.1 + (i < 4 ? 0.12 : 0), 0), x: u, z: (rnd() - 0.5) * 0.3, sit: 'ground' });
      if (i < 4) parts.push({ g: rock(0.16 + rnd() * 0.1, 0.6, C.stone, null, 0, 0.36, 0), x: u + 0.1, z: (rnd() - 0.5) * 0.2, sit: 'ground' });
    }
  }
  parts.push({ g: merge([box(2.2, 0.07, 0.08, C.woodGrey, 0, 0.05, -0.4), box(2.2, 0.07, 0.08, C.woodGrey, 0, 0.05, 0.4), box(0.08, 0.07, 0.9, C.woodGrey, -0.9, 0.06, 0), box(0.08, 0.07, 0.9, C.woodGrey, 0.9, 0.06, 0), box(2.3, 0.07, 0.07, C.woodDark, 0, 0.07, 0, 0, 0.36, 0)]), x: 0, z: 0.8, sit: 'ground' });
  return parts;
}

function moonBench(): Part[] {
  // a bench whose backrest board has a crescent moon cut through it, a low stump table, a lantern on a hook
  const back = new THREE.Shape();
  back.moveTo(-0.85, 0); back.lineTo(0.85, 0); back.lineTo(0.85, 0.42); back.lineTo(-0.85, 0.42); back.lineTo(-0.85, 0);
  const moon = new THREE.Path();
  for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + (i / 16) * Math.PI; moon.lineTo(Math.cos(a) * 0.15, 0.21 + Math.sin(a) * 0.15); }
  for (let i = 16; i >= 0; i--) { const a = -Math.PI / 2 + (i / 16) * Math.PI; moon.lineTo(0.06 + Math.cos(a) * 0.1, 0.21 + Math.sin(a) * 0.12); }
  back.holes.push(moon);
  const backG = new THREE.ExtrudeGeometry(back, { depth: 0.04, bevelEnabled: false });
  const gs: THREE.BufferGeometry[] = [
    box(1.8, 0.05, 0.38, C.woodPale, 0, 0.46, 0),
    place(painted(backG, C.woodPale), 0, 0.55, -0.24, -0.12, 0, 0),
  ];
  for (const x of [-0.75, 0.75]) gs.push(box(0.08, 0.46, 0.36, C.woodDark, x, 0.23, 0), box(0.08, 1.0, 0.06, C.woodDark, x, 0.7, -0.23, -0.12));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  parts.push({ g: merge([cyl(0.32, 0.36, 0.5, C.woodDark, 0, 0.25, 0, 0, 0, 0, 9), cyl(0.31, 0.31, 0.02, C.woodPale, 0, 0.51, 0, 0, 0, 0, 9), cyl(0.06, 0.05, 0.12, C.clay, 0.08, 0.58, 0.05, 0, 0, 0, 8)]), x: 0.2, z: 0.85, sit: 'ground' });
  parts.push({ g: merge([cyl(0.05, 0.04, 1.9, C.woodDark, 0, 0.95, 0), box(0.35, 0.04, 0.04, C.woodDark, 0.15, 1.85, 0), box(0.14, 0.2, 0.14, 0x3a3328, 0.3, 1.65, 0), box(0.09, 0.13, 0.09, 0xf2d28a, 0.3, 1.65, 0)]), x: 1.25, z: -0.1, sit: 'ground' });
  return parts;
}

function memoryStone(): Part[] {
  // a standing stone with a carved willow leaf and lines (Willow's pages), a ring of white pebbles, a young weeping willow
  const parts: Part[] = [];
  const st: THREE.BufferGeometry[] = [place(painted(new THREE.CylinderGeometry(0.32, 0.42, 1.7, 6).scale(1, 1, 0.55), C.granite, 0.04), 0, 0.85, 0, 0.04, 0, 0.03)];
  // the carving: a pale leaf outline and three lines below it on the face toward +z
  st.push(box(0.04, 0.42, 0.02, 0xd9d4c6, 0, 1.18, 0.2, 0, 0, 0.35), box(0.04, 0.42, 0.02, 0xd9d4c6, 0.03, 1.18, 0.2, 0, 0, -0.35));
  for (let k = 0; k < 3; k++) st.push(box(0.36 - k * 0.06, 0.025, 0.02, 0xd9d4c6, 0, 0.82 - k * 0.1, 0.21));
  parts.push({ g: merge(st), x: 0, z: 0, sit: 'ground' });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; parts.push({ g: rock(0.07 + rnd() * 0.04, 0.6, 0xe3dfd4, null, 0, 0.03, 0), x: Math.sin(a) * 0.9, z: Math.cos(a) * 0.9, sit: 'ground' }); }
  // the young willow: a leaning trunk, a crown, long hanging strands
  const wl: THREE.BufferGeometry[] = [cyl(0.09, 0.06, 2.4, 0x5b4a36, 0, 1.2, 0, 0.08, 0, 0.06, 6)];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.2, r = 0.5 + rnd() * 0.45, L = 1.2 + rnd() * 0.7;
    wl.push(box(0.05, L, 0.015, rnd() < 0.5 ? C.willow : 0x92ab52, Math.sin(a) * r + 0.12, 2.45 - L / 2, Math.cos(a) * r, 0, a, 0));
  }
  wl.push(place(painted(new THREE.IcosahedronGeometry(0.75, 0).scale(1, 0.45, 1), C.willow), 0.12, 2.5, 0));
  parts.push({ g: merge(wl), x: -1.8, z: -0.9, sit: 'ground' });
  return parts;
}

/** The parts of a landmark (deterministic per id). */
export function placeParts(art: PlaceArt, reach: boolean, id: string): Part[] {
  seedN = 1;
  for (let i = 0; i < id.length; i++) seedN = (seedN * 31 + id.charCodeAt(i)) % 2147483647 || 1;
  switch (art) {
    case 'fern_circle': return fernCircle();
    case 'pebbles': return pebbles();
    case 'reed_hide': return reedHide();
    case 'long_table': return longTable();
    case 'jetty': return jetty(reach);
    case 'view_bench': return viewBench();
    case 'mooring': return mooring(reach);
    case 'paddock': return paddock();
    case 'flower_picnic': return flowerPicnic();
    case 'hay_stack': return hayStack();
    case 'butterfly_patch': return butterflyPatch();
    case 'sunset_rock': return sunsetRock();
    case 'gateposts': return gateposts();
    case 'moon_bench': return moonBench();
    case 'memory_stone': return memoryStone();
  }
}
