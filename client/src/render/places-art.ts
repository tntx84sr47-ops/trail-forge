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
  rail: 0x84705a, bark: 0x5a4434, barkRed: 0x7a4a32, pine: 0x2f4d2a, pineLight: 0x46683a, oakLeaf: 0x4e6b2b, soil: 0x5a4632,
  sand: 0xd8c79e, shellW: 0xf0e6d6, shellP: 0xe8b8a0, cord: 0xa9a65e, salt: 0xeeeeea, driftwood: 0xa49a8a, rust: 0x8a3b22,
  buoyRed: 0xa8322a, limestone: 0xcfc6ae, pelican: 0xd9d4c4, cypress: 0x8a7a64,
  quartz: 0xeae6ee, quartzPink: 0xdcc6cf, snow: 0xf2f4f6, water: 0x1d3a3c, amber: 0xd98a1f, brass: 0xb08d3c, granite: 0x9c978e, lichen: 0xb7b27a, willow: 0x7f9a3e,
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
  const g2 = painted(g, hex, 0.08);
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

// ---------------------------------------------------------------- L3: the Old pinewood and the Stone Ridge
/** A pine: a reddish trunk and stacked dark cones, the trunk bare for its lower part (old pinewood). */
function pine(h: number, x: number, z: number, lean = 0, leanYaw = 0): THREE.BufferGeometry {
  const gs = [cyl(0.24 * h / 10, 0.1 * h / 10, h, C.barkRed, 0, h / 2, 0, 0, 0, 0, 7)];
  for (let i = 0; i < 4; i++) {
    const y = h * (0.55 + i * 0.12), r = h * (0.2 - i * 0.04);
    gs.push(place(painted(new THREE.ConeGeometry(r, h * 0.22, 7), i % 2 ? C.pine : C.pineLight, 0.08), 0, y, 0, 0, rnd() * 3, 0));
  }
  return place(merge(gs), x, 0, z, lean, leanYaw, 0);
}

function pineArch(): Part[] {
  // two pines grown from either side of the way in, leaning together until their crowns touch: the gate of the pinewood
  const trunk = (s: number): THREE.BufferGeometry => {
    const gs: THREE.BufferGeometry[] = [];
    // a curved trunk: three segments bending toward the other side
    let x = s * 2.4, y = 0;
    for (let k = 0; k < 3; k++) {
      const L = 2.6, a = s * (0.12 + k * 0.2);
      const cx = x - Math.sin(a) * L / 2, cy = y + Math.cos(a) * L / 2;
      gs.push(cyl(0.26 - k * 0.05, 0.22 - k * 0.05, L + 0.1, C.barkRed, cx, cy, 0, 0, 0, a, 7));
      x -= Math.sin(a) * L; y += Math.cos(a) * L;
    }
    for (let i = 0; i < 4; i++) gs.push(place(painted(new THREE.ConeGeometry(1.3 - i * 0.22, 1.5, 7), i % 2 ? C.pine : C.pineLight, 0.08), x + s * 0.1, y + 0.5 + i * 0.7, 0, 0, rnd() * 3, 0));
    return merge(gs);
  };
  return [{ g: merge([trunk(-1), trunk(1), rock(0.4, 0.5, C.stone, C.moss, -2.6, 0.1, 0.6), rock(0.3, 0.5, C.stone, C.moss, 2.8, 0.08, -0.5)]), x: 0, z: 0, sit: 'ground' }];
}

function workbench(): Part[] {
  // Saveliy's workbench: a thick top on splayed legs, a vise, tools, shavings, a half-carved duck; a sawhorse with a log
  const gs: THREE.BufferGeometry[] = [box(2.0, 0.12, 0.7, C.woodPale, 0, 0.86, 0)];
  for (const [x, z] of [[-0.85, -0.28], [0.85, -0.28], [-0.85, 0.28], [0.85, 0.28]] as const) gs.push(box(0.1, 0.84, 0.1, C.woodDark, x, 0.42, z, z > 0 ? 0.06 : -0.06, 0, x > 0 ? -0.06 : 0.06));
  gs.push(box(1.7, 0.05, 0.5, C.wood, 0, 0.25, 0)); // shelf
  gs.push(box(0.16, 0.22, 0.18, C.woodDark, -0.95, 0.86, 0.3), cyl(0.015, 0.015, 0.3, 0x5c5e60, -0.95, 0.85, 0.48, Math.PI / 2, 0, 0, 4));
  gs.push(box(0.35, 0.06, 0.08, 0x8b6b45, 0.3, 0.95, 0.15), cyl(0.04, 0.04, 0.28, C.woodPale, 0.55, 0.96, -0.1, 0, 0.4, Math.PI / 2, 6)); // mallet
  for (let k = 0; k < 3; k++) gs.push(box(0.02, 0.015, 0.24, 0x6d6f70, -0.3 + k * 0.06, 0.93, -0.15), box(0.03, 0.03, 0.1, C.wood, -0.3 + k * 0.06, 0.93, -0.02));
  // the half-carved duck
  gs.push(place(painted(new THREE.SphereGeometry(0.12, 7, 5).scale(1.4, 0.8, 0.9), 0xc9a777), -0.45, 1.0, 0.05), place(painted(new THREE.SphereGeometry(0.06, 6, 4), 0xc9a777), -0.31, 1.1, 0.05));
  // a bow saw hanging on a post at the end
  gs.push(box(0.08, 1.6, 0.08, C.woodDark, 1.25, 0.8, -0.3), box(0.6, 0.03, 0.02, C.woodPale, 1.25, 1.4, -0.25), box(0.6, 0.01, 0.01, 0x8a8c8e, 1.25, 1.2, -0.25), box(0.02, 0.24, 0.02, C.woodPale, 1.0, 1.3, -0.25), box(0.02, 0.24, 0.02, C.woodPale, 1.5, 1.3, -0.25));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  // shavings on the ground
  const sh: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 40; i++) sh.push(place(painted(new THREE.TorusGeometry(0.03, 0.006, 3, 6, Math.PI * 1.3), 0xd8bb8a), (rnd() - 0.5) * 1.8, 0.02, (rnd() - 0.5) * 1.2, rnd() * 3, rnd() * 3, 0));
  parts.push({ g: merge(sh), x: 0, z: 0.4, sit: 'ground' });
  // the sawhorse with a log
  parts.push({ g: merge([box(0.08, 0.8, 0.08, C.woodDark, -0.5, 0.38, 0, 0.35, 0, 0), box(0.08, 0.8, 0.08, C.woodDark, -0.5, 0.38, 0, -0.35, 0, 0), box(0.08, 0.8, 0.08, C.woodDark, 0.5, 0.38, 0, 0.35, 0, 0), box(0.08, 0.8, 0.08, C.woodDark, 0.5, 0.38, 0, -0.35, 0, 0), cyl(0.16, 0.15, 1.6, C.bark, 0, 0.76, 0, 0, 0, Math.PI / 2, 7)]), x: 0.2, z: 1.7, sit: 'ground' });
  return parts;
}

function resinPine(): Part[] {
  // a big old pine tapped for resin: herringbone cuts down the bark face, a clay pot catching the amber, drips on the cuts
  const gs = [pine(14, 0, 0)];
  gs.push(box(0.36, 1.5, 0.04, 0xd3b07a, 0, 1.3, 0.31)); // the bark stripped face
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) gs.push(box(0.2, 0.025, 0.03, 0x8a5a2a, s * 0.08, 0.75 + k * 0.22, 0.34, 0, 0, s * 0.55));
  for (let k = 0; k < 5; k++) gs.push(place(painted(new THREE.SphereGeometry(0.025, 5, 4).scale(1, 1.6, 1), C.amber), (rnd() - 0.5) * 0.2, 0.8 + rnd() * 1.1, 0.35));
  gs.push(cyl(0.1, 0.08, 0.16, C.clay, 0, 0.62, 0.38, 0, 0, 0, 8), cyl(0.085, 0.085, 0.01, C.amber, 0, 0.7, 0.38, 0, 0, 0, 8));
  return [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }, { g: merge([rock(0.25, 0.6, C.stone, C.moss, 0, 0.08, 0)]), x: 0.9, z: 0.6, sit: 'ground' }];
}

function woodpeckerSnag(): Part[] {
  // a dead standing pine snapped at 5 m, woodpecker holes, a great spotted woodpecker on it; a log with bracket fungi
  const gs: THREE.BufferGeometry[] = [cyl(0.3, 0.22, 5, 0x6e6152, 0, 2.5, 0, 0, 0, 0, 7)];
  for (let k = 0; k < 4; k++) gs.push(box(0.1, 0.25, 0.08, 0xa39280, Math.sin(k) * 0.05, 5.0 + rnd() * 0.25, Math.cos(k) * 0.12, 0, k, 0.2)); // splinters
  for (const [y, a] of [[2.4, 0.2], [3.3, 0.9], [3.9, 0.1]] as const) gs.push(place(painted(new THREE.CircleGeometry(0.07, 8), 0x1a1612), Math.sin(a) * 0.27, y, Math.cos(a) * 0.27, 0, a, 0));
  // the woodpecker: black back, white shoulder, red under the tail, clinging to the trunk
  const bird = merge([
    place(painted(new THREE.SphereGeometry(0.07, 6, 5).scale(0.8, 1.6, 0.8), 0x1b1b1d), 0, 0, 0),
    place(painted(new THREE.SphereGeometry(0.05, 6, 4), 0x1b1b1d), 0, 0.12, 0.03),
    box(0.03, 0.02, 0.07, 0x3a3a3a, 0, 0.12, 0.09),
    box(0.1, 0.06, 0.02, 0xf2f0ea, 0, 0.03, 0.06),
    box(0.06, 0.05, 0.03, 0xc0322a, 0, -0.09, 0.05),
  ]);
  gs.push(place(bird, 0.05, 3.1, 0.36, -0.1, 0, 0));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  const log: THREE.BufferGeometry[] = [cyl(0.28, 0.24, 3.4, 0x6e5a44, 0, 0.26, 0, 0, 0.4, Math.PI / 2, 8)];
  for (let k = 0; k < 4; k++) log.push(place(painted(new THREE.CylinderGeometry(0.16, 0.12, 0.04, 8, 1, false, 0, Math.PI), 0xc9a36a), -1 + k * 0.6, 0.35, 0.28, 0, 0.4, 0));
  parts.push({ g: merge(log), x: 1.0, z: 1.5, sit: 'ground' });
  return parts;
}

function fallenOak(): Part[] {
  // a storm-felled oak: the thick trunk lying along the ground, its torn root plate standing up with earth and stones,
  // broken limbs, still some leaves on the crown end
  const gs: THREE.BufferGeometry[] = [cyl(0.62, 0.45, 7.5, C.bark, 0, 0.55, 0, Math.PI / 2, 0, 0, 9)];
  // root plate: an upright disc of soil at the butt end with root stubs
  gs.push(place(painted(new THREE.CylinderGeometry(1.6, 1.6, 0.5, 10), C.soil, 0.1), 0, 1.3, -3.9, Math.PI / 2, 0, 0));
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; gs.push(cyl(0.09, 0.03, 0.9, C.bark, Math.cos(a) * 1.4, 1.3 + Math.sin(a) * 1.4, -4.1, 0.4, 0, a + Math.PI / 2, 4)); }
  for (let k = 0; k < 4; k++) gs.push(rock(0.18, 0.7, C.stone, null, (rnd() - 0.5) * 2, 0.8 + rnd() * 1.2, -4.2));
  // the hole the roots tore out
  gs.push(place(painted(new THREE.CircleGeometry(1.4, 10), 0x3d3024), 0, 0.03, -5.0, -Math.PI / 2, 0, 0));
  // limbs and the crown end
  for (const [z, a, L] of [[0.5, 0.7, 2.6], [1.8, -0.8, 2.2], [2.9, 0.4, 2.8], [3.2, -0.3, 2.0]] as const) gs.push(cyl(0.16, 0.08, L, C.bark, Math.sin(a) * L / 2, 0.8 + Math.cos(a) * 0.3, z, 0.3, 0, a + Math.PI / 2, 6));
  for (let k = 0; k < 7; k++) gs.push(place(painted(new THREE.IcosahedronGeometry(0.6 + rnd() * 0.4, 0), C.oakLeaf, 0.12), (rnd() - 0.5) * 3, 0.9 + rnd() * 0.8, 3.4 + rnd() * 1.4));
  return [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
}

function fernPool(): Part[] {
  // a little dark forest pool: still water ringed by mossy stones and ferns
  const parts: Part[] = [];
  parts.push({ g: merge([place(painted(new THREE.CircleGeometry(1.9, 14), C.water, 0.02), 0, 0.04, 0, -Math.PI / 2, 0, 0), place(painted(new THREE.RingGeometry(1.85, 2.2, 14), 0x3b3a2a), 0, 0.035, 0, -Math.PI / 2, 0, 0)]), x: 0, z: 0, sit: 'ground' });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + rnd() * 0.3; parts.push({ g: rock(0.22 + rnd() * 0.2, 0.55, C.stone, C.moss, 0, 0.06, 0), x: Math.sin(a) * 2.15, z: Math.cos(a) * 2.15, sit: 'ground' }); }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; parts.push({ g: fernClump(0.6 + rnd() * 0.35), x: Math.sin(a) * 2.9, z: Math.cos(a) * 2.9, sit: 'ground' }); }
  // a fallen leaf or two floating
  parts.push({ g: merge([box(0.08, 0.005, 0.05, 0xb8862e, 0.4, 0.05, 0.3, 0, 0.6, 0), box(0.07, 0.005, 0.05, 0x9c7a2a, -0.6, 0.05, -0.2, 0, 1.6, 0)]), x: 0, z: 0, sit: 'ground' });
  return parts;
}

function oldFoundation(): Part[] {
  // the squared stones of an old workshop: a buried rectangle of cut blocks, a grindstone leaning on them, a broken wheel
  const parts: Part[] = [];
  const W = 4.2, D = 3.0;
  const edge = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.62);
    for (let i = 0; i <= n; i++) {
      if (rnd() < 0.15) continue;
      const t = i / n;
      parts.push({ g: box(0.55, 0.25 + rnd() * 0.15, 0.4, rnd() < 0.5 ? C.granite : C.stone, 0, 0.08, 0, (rnd() - 0.5) * 0.1, Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2, (rnd() - 0.5) * 0.1), x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, sit: 'ground' });
    }
  };
  edge(-W / 2, -D / 2, W / 2, -D / 2); edge(W / 2, -D / 2, W / 2, D / 2); edge(W / 2, D / 2, 0.5, D / 2); edge(-W / 2, D / 2, -W / 2, -D / 2);
  parts.push({ g: merge([cyl(0.5, 0.5, 0.14, C.granite, 0, 0.5, 0, Math.PI / 2, 0, 0.25, 12), cyl(0.08, 0.08, 0.16, C.woodDark, 0, 0.5, 0, Math.PI / 2, 0, 0.25, 6)]), x: -W / 2 - 0.4, z: 0.3, sit: 'ground' });
  // a broken cart wheel lying in the grass
  const wh: THREE.BufferGeometry[] = [place(painted(new THREE.TorusGeometry(0.55, 0.05, 4, 14, Math.PI * 1.5), C.woodDark), 0, 0.06, 0, Math.PI / 2, 0, 0), cyl(0.12, 0.12, 0.14, C.woodDark, 0, 0.07, 0, 0, 0, 0, 8)];
  for (let k = 0; k < 5; k++) { const a = (k / 8) * Math.PI * 2; wh.push(box(0.04, 0.04, 0.5, C.wood, Math.sin(a) * 0.3, 0.07, Math.cos(a) * 0.3, 0, a, 0)); }
  parts.push({ g: merge(wh), x: 1.0, z: 0.2, sit: 'ground' });
  // moss and a young birch growing out of the old floor
  parts.push({ g: merge([cyl(0.05, 0.03, 2.4, 0xe8e4da, 0, 1.2, 0, 0.05, 0, 0, 5), place(painted(new THREE.IcosahedronGeometry(0.55, 0), 0x6f8f3a), 0, 2.4, 0)]), x: -0.8, z: -0.4, sit: 'ground' });
  return parts;
}

function measurePole(): Part[] {
  // Boris's measuring staff: a tall pole banded red and white with tick marks, wedged in a cairn, a surveyor's tripod
  // beside it, and a spirit level resting crooked on a stone (the joke about precision)
  const gs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 8; k++) gs.push(box(0.08, 0.3, 0.08, k % 2 ? C.cloth : C.clothRed, 0, 0.45 + k * 0.3, 0));
  for (let k = 0; k < 24; k++) gs.push(box(k % 5 === 0 ? 0.1 : 0.05, 0.012, 0.012, 0x1c1c1c, 0.04, 0.35 + k * 0.1, 0.045));
  for (let k = 0; k < 7; k++) gs.push(rock(0.18 + rnd() * 0.1, 0.65, C.stone, null, Math.sin(k) * 0.25, 0.1 + (k > 4 ? 0.22 : 0), Math.cos(k) * 0.25));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  const tri: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; tri.push(cyl(0.025, 0.02, 1.4, C.woodPale, Math.sin(a) * 0.25, 0.66, Math.cos(a) * 0.25, Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35, 4)); }
  tri.push(box(0.12, 0.1, 0.3, C.brass, 0, 1.38, 0), cyl(0.03, 0.03, 0.08, 0x2a2a2a, 0, 1.38, 0.18, Math.PI / 2, 0, 0, 6));
  parts.push({ g: merge(tri), x: 1.3, z: 0.2, sit: 'ground' });
  parts.push({ g: merge([rock(0.25, 0.55, C.granite, null, 0, 0.08, 0), box(0.6, 0.05, 0.07, C.woodPale, 0, 0.26, 0, 0, 0, 0.18), box(0.12, 0.03, 0.04, 0x86c070, 0.02, 0.29, 0.02, 0, 0, 0.18)]), x: -0.9, z: 0.6, sit: 'ground' });
  return parts;
}

function quartz(): Part[] {
  // white quartz crystals breaking out of the grey rock: pointed six-sided prisms, some pink, leaning every way
  const gs: THREE.BufferGeometry[] = [rock(0.9, 0.5, C.stoneDark, C.stone, 0, 0.2, 0), rock(0.6, 0.55, C.stoneDark, null, 1.0, 0.12, 0.5)];
  for (let i = 0; i < 17; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.8, L = 0.25 + rnd() * 0.7, w = 0.05 + rnd() * 0.08;
    const col = rnd() < 0.3 ? C.quartzPink : C.quartz;
    const g = merge([cyl(w, w, L, col, 0, L / 2, 0, 0, 0, 0, 6), place(painted(new THREE.ConeGeometry(w, w * 2.2, 6), col), 0, L + w * 1.1, 0)]);
    gs.push(place(g, Math.sin(a) * r, 0.35, Math.cos(a) * r, (rnd() - 0.5) * 1.1, rnd() * 3, (rnd() - 0.5) * 1.1));
  }
  return [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
}

function viewParapet(): Part[] {
  // a curved dry-stone parapet at the bend of the switchbacks, a sighting post with a brass direction plate on top
  const parts: Part[] = [];
  for (let i = 0; i < 11; i++) {
    const a = -1.0 + (i / 10) * 2.0;
    parts.push({ g: merge([box(0.62, 0.42, 0.42, rnd() < 0.5 ? C.granite : C.stone, 0, 0.21, 0, 0, a, 0), box(0.6, 0.12, 0.44, C.stoneDark, 0, 0.48, 0, 0, a, 0)]), x: Math.sin(a) * 2.3, z: Math.cos(a) * 2.3, sit: 'ground' });
  }
  parts.push({ g: merge([box(0.3, 1.1, 0.3, C.granite, 0, 0.55, 0), cyl(0.24, 0.24, 0.04, C.brass, 0, 1.12, 0, 0, 0, 0, 14), box(0.03, 0.02, 0.4, 0x3a2e1a, 0, 1.15, 0.05), box(0.12, 0.02, 0.03, 0x3a2e1a, 0, 1.15, 0.24)]), x: 0, z: 1.2, sit: 'ground' });
  return parts;
}

function bridgePier(): Part[] {
  // what is left of the old bridge: a masonry pier with the springing of its arch, fallen voussoirs below
  const gs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) for (let j = 0; j < 3; j++) gs.push(box(0.75, 0.42, 1.5, (k + j) % 3 ? C.granite : C.stone, -0.8 + j * 0.8 + (k % 2) * 0.1, 0.21 + k * 0.43, 0));
  // the arch springing out toward +x, broken off
  for (let k = 0; k < 4; k++) { const a = 0.25 + k * 0.28; gs.push(box(0.5, 0.45, 1.45, C.granite, 1.4 + Math.sin(a) * 1.4 - 0.4, 2.9 + (1 - Math.cos(a)) * -1.4 + k * 0.08, 0, 0, 0, -a)); }
  gs.push(box(2.6, 0.12, 1.6, C.moss, 0, 3.06, 0)); // grass grown on top
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  for (let k = 0; k < 6; k++) parts.push({ g: box(0.5, 0.4, 0.7, rnd() < 0.5 ? C.granite : C.stone, 0, 0.12, 0, rnd() * 0.4, rnd() * 3, rnd() * 0.4), x: 1.8 + rnd() * 2.2, z: (rnd() - 0.5) * 2.4, sit: 'ground' });
  return parts;
}

function logBench(): Part[] {
  // a split-log bench on two stumps, a trail cairn and a small wooden sign pointing down the valley
  const parts: Part[] = [{ g: merge([cyl(0.2, 0.22, 0.45, C.bark, -0.7, 0.22, 0, 0, 0, 0, 8), cyl(0.2, 0.22, 0.45, C.bark, 0.7, 0.22, 0, 0, 0, 0, 8), place(painted(new THREE.CylinderGeometry(0.25, 0.25, 2.0, 9, 1, false, 0, Math.PI), C.woodPale), 0, 0.45, 0, 0, 0, Math.PI / 2)]), x: 0, z: 0, sit: 'ground' }];
  parts.push({ g: merge([rock(0.35, 0.55, C.stone, null, 0, 0.12, 0), rock(0.26, 0.6, C.granite, null, 0, 0.38, 0), rock(0.18, 0.7, C.stone, null, 0, 0.58, 0), rock(0.1, 0.8, C.granite, null, 0, 0.72, 0)]), x: 1.7, z: 0.3, sit: 'ground' });
  parts.push({ g: merge([cyl(0.05, 0.05, 1.4, C.woodDark, 0, 0.7, 0), box(0.55, 0.16, 0.04, C.woodPale, 0.22, 1.2, 0, 0, 0, -0.06), place(painted(new THREE.ConeGeometry(0.08, 0.14, 3), C.woodPale), 0.55, 1.2, 0, 0, 0, -Math.PI / 2)]), x: -1.6, z: 0.4, sit: 'ground' });
  return parts;
}

function echoBowl(): Part[] {
  // a half-ring of big boulders standing like a shell, open toward +z: shout into it and it answers; a flat speaking
  // stone at the mouth
  const parts: Part[] = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.5 + i / 8) ;
    const r = 3.6, h = 1.4 + Math.sin((i / 8) * Math.PI) * 1.4;
    parts.push({ g: rock(0.9 + rnd() * 0.3, h / 1.4, rnd() < 0.5 ? C.granite : C.stone, rnd() < 0.4 ? C.lichen : null, 0, h * 0.42, 0), x: Math.sin(a + Math.PI) * r, z: Math.cos(a + Math.PI) * r * -1, sit: 'ground' });
  }
  parts.push({ g: merge([box(1.1, 0.2, 0.8, C.granite, 0, 0.1, 0, 0, 0.3, 0)]), x: 0, z: 1.2, sit: 'ground' });
  return parts;
}

function snowCairn(): Part[] {
  // up at the snowline: a snow-capped cairn, a wind-bent dwarf pine, an orange snow pole marking the way
  const parts: Part[] = [];
  parts.push({ g: merge([rock(0.55, 0.5, C.stoneDark, C.snow, 0, 0.18, 0), rock(0.4, 0.55, C.stone, C.snow, 0, 0.55, 0), rock(0.28, 0.6, C.stoneDark, C.snow, 0, 0.85, 0), rock(0.17, 0.7, C.stone, C.snow, 0, 1.08, 0)]), x: 0, z: 0, sit: 'ground' });
  const dp: THREE.BufferGeometry[] = [cyl(0.09, 0.05, 1.5, C.barkRed, 0.35, 0.55, 0, 0, 0, -0.75, 6)];
  for (let k = 0; k < 4; k++) dp.push(place(painted(new THREE.ConeGeometry(0.35 - k * 0.05, 0.5, 6).scale(1.5, 0.6, 1), k % 2 ? C.pine : C.pineLight), 0.4 + k * 0.28, 0.6 + k * 0.18, 0, 0, 0, -0.5), place(painted(new THREE.ConeGeometry(0.3 - k * 0.05, 0.12, 6).scale(1.5, 0.6, 1), C.snow), 0.4 + k * 0.28, 0.8 + k * 0.18, 0, 0, 0, -0.5));
  parts.push({ g: merge(dp), x: -1.6, z: 0.5, sit: 'ground' });
  parts.push({ g: merge([cyl(0.025, 0.025, 2.0, 0xe0662a, 0, 1.0, 0, 0, 0, 0, 5), box(0.06, 0.25, 0.06, C.snow, 0, 1.9, 0)]), x: 1.5, z: 0.8, sit: 'ground' });
  // snow drifts in the lee of the stones
  for (let k = 0; k < 4; k++) parts.push({ g: place(painted(new THREE.SphereGeometry(0.6 + rnd() * 0.4, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.6, 0.25, 1), C.snow), 0, -0.02, 0), x: (rnd() - 0.5) * 3, z: -0.6 - rnd() * 1.2, sit: 'ground' });
  return parts;
}

// ---------------------------------------------------------------- L4: the Warm Coast
function railing(L: number, h: number, hex: number, x: number, y: number, z: number, yaw: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const n = Math.max(1, Math.round(L / 1.2));
  for (let i = 0; i <= n; i++) gs.push(box(0.07, h, 0.07, hex, -L / 2 + (L * i) / n, h / 2, 0));
  gs.push(box(L + 0.1, 0.06, 0.08, hex, 0, h, 0), box(L + 0.1, 0.05, 0.05, hex, 0, h * 0.5, 0));
  return place(merge(gs), x, y, z, 0, yaw, 0);
}

function birdPlatform(): Part[] {
  // Rosa's hide: a raised boardwalk platform on piles with railings, steps up the back, a bench along the front, and
  // a brown pelican on the corner post
  const W = 3.2, D = 2.4, F = 1.4;
  const gs: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], [0, -D / 2], [0, D / 2]] as const) gs.push(cyl(0.1, 0.1, F + 0.1, C.cypress, x, (F + 0.1) / 2 - 0.1, z, 0, 0, 0, 7));
  for (let z = -D / 2; z <= D / 2 + 0.01; z += 0.2) gs.push(box(W + 0.1, 0.05, 0.18, rnd() < 0.3 ? C.woodGrey : C.woodPale, 0, F, z));
  gs.push(railing(W, 1.0, C.cypress, 0, F, D / 2, 0), railing(D, 1.0, C.cypress, -W / 2, F, 0, Math.PI / 2), railing(D, 1.0, C.cypress, W / 2, F, 0, Math.PI / 2));
  gs.push(box(W * 0.8, 0.05, 0.3, C.woodPale, 0, F + 0.45, D / 2 - 0.35), box(0.06, 0.45, 0.25, C.cypress, -W * 0.35, F + 0.22, D / 2 - 0.35), box(0.06, 0.45, 0.25, C.cypress, W * 0.35, F + 0.22, D / 2 - 0.35));
  // steps down the back
  for (let k = 0; k < 5; k++) gs.push(box(0.8, 0.05, 0.3, C.woodPale, W * 0.3, F - 0.28 * (k + 1), -D / 2 - 0.3 * (k + 1)));
  gs.push(box(0.06, 1.6, 0.06, C.cypress, W * 0.3 - 0.42, F - 0.8, -D / 2 - 0.8, -0.85), box(0.06, 1.6, 0.06, C.cypress, W * 0.3 + 0.42, F - 0.8, -D / 2 - 0.8, -0.85));
  // the pelican: a pale body, brown back, the long bill with its pouch
  const pel = merge([
    place(painted(new THREE.SphereGeometry(0.22, 7, 5).scale(1, 0.9, 1.5), C.pelican), 0, 0.25, 0),
    place(painted(new THREE.SphereGeometry(0.2, 6, 4).scale(1.05, 0.5, 1.4), 0x6b5a46), 0, 0.36, -0.05),
    cyl(0.05, 0.06, 0.3, C.pelican, 0, 0.5, 0.22, 0.5, 0, 0, 5),
    place(painted(new THREE.SphereGeometry(0.08, 6, 4), 0xe8e0c8), 0, 0.66, 0.3),
    box(0.05, 0.05, 0.42, 0xc89a4a, 0, 0.6, 0.55, 0.35, 0, 0),
    box(0.04, 0.06, 0.3, 0xb08a44, 0, 0.54, 0.5, 0.35, 0, 0),
  ]);
  gs.push(place(pel, W / 2, F + 1.05, D / 2, 0, 0.6, 0));
  return [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
}

/** A clump of grass blades (narrow tapering quads fanned out), the given colour. */
function tuft(h: number, hex: number, n = 9): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd() * 0.4, lean = 0.2 + rnd() * 0.4, hh = h * (0.7 + 0.5 * rnd());
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.025, 0, 0, 0.025, 0, 0, 0, hh, 0], 3));
    g.computeVertexNormals();
    gs.push(place(painted(g, hex, 0.12), 0, 0, 0, lean, a, 0));
  }
  return merge(gs);
}

function saltMarsh(): Part[] {
  // a patch of salt marsh: cordgrass tufts, red-tipped glasswort, white salt crust between them, a museum stake
  const parts: Part[] = [];
  const crust: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) crust.push(place(painted(new THREE.CircleGeometry(0.4 + rnd() * 0.6, 9), C.salt, 0.04), (rnd() - 0.5) * 4.5, 0.03, (rnd() - 0.5) * 4, -Math.PI / 2, 0, 0));
  parts.push({ g: merge(crust), x: 0, z: 0, sit: 'ground' });
  const gr: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 34; i++) gr.push(place(tuft(0.55 + rnd() * 0.4, rnd() < 0.6 ? C.cord : 0x8f9a4e), (rnd() - 0.5) * 5, 0, (rnd() - 0.5) * 4.5));
  for (let i = 0; i < 26; i++) { const x = (rnd() - 0.5) * 4.5, z = (rnd() - 0.5) * 4; gr.push(cyl(0.025, 0.03, 0.18, 0x6e8a3a, x, 0.09, z, 0, 0, 0, 4), cyl(0.026, 0.026, 0.05, 0xa8453a, x, 0.2, z, 0, 0, 0, 4)); }
  parts.push({ g: merge(gr), x: 0, z: 0, sit: 'ground' });
  parts.push({ g: merge([cyl(0.03, 0.03, 0.9, C.woodPale, 0, 0.45, 0, 0, 0, 0, 4), box(0.26, 0.16, 0.02, C.cloth, 0, 0.8, 0.03)]), x: 1.6, z: 1.4, sit: 'ground' });
  return parts;
}

function shellBeach(): Part[] {
  // a pale strip of shell sand, scallop fans and whelk spirals strewn on it, a bleached driftwood log, a tide pole
  const parts: Part[] = [];
  parts.push({ g: merge([place(painted(new THREE.CircleGeometry(3.0, 14).scale(1.4, 1, 1), C.sand, 0.03), 0, 0.03, 0, -Math.PI / 2, 0, 0)]), x: 0, z: 0, sit: 'ground' });
  const sh: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 90; i++) {
    const x = (rnd() - 0.5) * 7, z = (rnd() - 0.5) * 4.6;
    if ((x / 4.2) ** 2 + (z / 3) ** 2 > 1) continue;
    const hex = rnd() < 0.6 ? C.shellW : rnd() < 0.5 ? C.shellP : 0xc9b8a0;
    if (rnd() < 0.7) sh.push(place(painted(new THREE.CircleGeometry(0.09 + rnd() * 0.08, 7, 0, Math.PI), hex), x, 0.06, z, -Math.PI / 2 + 0.25, rnd() * 6, 0));
    else sh.push(place(painted(new THREE.ConeGeometry(0.07, 0.22, 6), hex), x, 0.08, z, Math.PI / 2, rnd() * 6, 0));
  }
  parts.push({ g: merge(sh), x: 0, z: 0, sit: 'ground' });
  parts.push({ g: merge([cyl(0.18, 0.12, 3.2, C.driftwood, 0, 0.14, 0, 0, 0.6, Math.PI / 2, 7), cyl(0.06, 0.04, 1.0, C.driftwood, 0.8, 0.3, 0.3, 0.6, 0.6, 1.0, 5)]), x: -1.2, z: -1.1, sit: 'ground' });
  // the tide pole: marks every 20 cm, the high-water line of weed on it
  const tp: THREE.BufferGeometry[] = [cyl(0.06, 0.06, 2.0, C.cypress, 0, 1.0, 0, 0, 0, 0, 6)];
  for (let k = 0; k < 9; k++) tp.push(box(k % 5 === 0 ? 0.18 : 0.12, 0.02, 0.02, 0x1c1c1c, 0, 0.2 + k * 0.2, 0.06));
  tp.push(cyl(0.07, 0.07, 0.12, 0x4a5a2a, 0, 0.9, 0, 0, 0, 0, 6));
  parts.push({ g: merge(tp), x: 2.6, z: 0.6, sit: 'ground' });
  return parts;
}

function lookoutFrame(): Part[] {
  // the «mangrove window»: a short boardwalk on piles ending in a roofed wooden frame that frames the view, a canoe
  // drawn up beside it
  const gs: THREE.BufferGeometry[] = [];
  for (let z = -2.5; z <= 1.6; z += 0.2) gs.push(box(1.3, 0.05, 0.18, rnd() < 0.3 ? C.woodGrey : C.woodPale, 0, 0.5, z));
  for (let z = -2.4; z <= 1.6; z += 1.3) for (const s of [-1, 1]) gs.push(cyl(0.08, 0.08, 0.7, C.cypress, s * 0.6, 0.25, z, 0, 0, 0, 6));
  // the frame: two posts, a lintel, a sill, a little shingle roof
  gs.push(box(0.12, 2.0, 0.12, C.cypress, -0.75, 1.5, 1.7), box(0.12, 2.0, 0.12, C.cypress, 0.75, 1.5, 1.7));
  gs.push(box(1.7, 0.12, 0.14, C.cypress, 0, 2.5, 1.7), box(1.6, 0.08, 0.25, C.woodPale, 0, 1.45, 1.7));
  gs.push(box(2.0, 0.06, 0.9, 0x6e5a44, 0, 2.7, 1.6, 0.2, 0, 0));
  gs.push(railing(4.2, 0.9, C.cypress, -0.65, 0.5, -0.45, Math.PI / 2), railing(4.2, 0.9, C.cypress, 0.65, 0.5, -0.45, Math.PI / 2));
  const parts: Part[] = [{ g: merge(gs), x: 0, z: 0, sit: 'ground' }];
  // the canoe: a narrow hull (half a stretched sphere) with a paddle across it
  const canoe = merge([
    place(painted(new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.38, 0.3, 2.1), 0x9c4a2a, 0.08), 0, 0.3, 0),
    box(0.04, 0.03, 1.6, C.woodPale, 0.1, 0.32, 0, 0, 0.3, 0), box(0.14, 0.02, 0.32, C.woodPale, 0.33, 0.32, 0.72, 0, 0.3, 0),
  ]);
  parts.push({ g: place(canoe, 0, 0, 0, 0, Math.PI / 2 + 0.2, 0.08), x: 2.2, z: -1.6, sit: 'ground' });
  return parts;
}

function oldBuoy(): Part[] {
  // an old red bell buoy washed up and lying on its side: rusted cage, the bell inside, barnacles, its chain run out to
  // a half-buried anchor
  const b: THREE.BufferGeometry[] = [];
  b.push(place(painted(new THREE.SphereGeometry(0.75, 10, 7).scale(1, 0.8, 1), C.buoyRed, 0.08), 0, 0, 0));
  b.push(cyl(0.55, 0.75, 0.3, C.rust, 0, -0.55, 0, 0, 0, 0, 10));
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; b.push(box(0.06, 1.3, 0.06, C.buoyRed, Math.sin(a) * 0.35, 1.0, Math.cos(a) * 0.35, Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25)); }
  b.push(cyl(0.12, 0.12, 0.06, C.buoyRed, 0, 1.66, 0, 0, 0, 0, 8), place(painted(new THREE.SphereGeometry(0.2, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), C.brass), 0, 1.15, 0, Math.PI, 0, 0));
  for (let k = 0; k < 14; k++) { const a = rnd() * Math.PI * 2, y = -0.6 + rnd() * 0.5; b.push(cyl(0.03, 0.045, 0.04, 0xd7d0c0, Math.sin(a) * 0.72, y, Math.cos(a) * 0.72, Math.cos(a) * 1.5, 0, -Math.sin(a) * 1.5, 5)); }
  const parts: Part[] = [{ g: place(merge(b), 0, 0.62, 0, 0, 0, 1.25), x: 0, z: 0, sit: 'ground' }];
  const ch: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 18; k++) ch.push(place(painted(new THREE.TorusGeometry(0.07, 0.018, 4, 8), C.rust), -1.0 - k * 0.12, 0.05, Math.sin(k * 0.5) * 0.3, k % 2 ? Math.PI / 2 : 0, 0, k % 2 ? 0 : Math.PI / 2));
  // the anchor: shank, stock, flukes half in the sand
  ch.push(box(0.08, 0.08, 1.1, C.rust, -3.4, 0.12, 0.2, 0.15, Math.PI / 2, 0), box(0.07, 0.07, 0.9, 0x5a3a2a, -3.85, 0.2, 0.2), box(0.6, 0.08, 0.1, C.rust, -2.9, 0.05, 0.2, 0, 0, 0.5));
  parts.push({ g: merge(ch), x: 0, z: 0, sit: 'ground' });
  return parts;
}

function karstHole(): Part[] {
  // a karst window: a ring of pale, pitted limestone round a dark hole down to the water table, ferns at its lip, and a
  // safe little platform with a rail on one side
  const parts: Part[] = [];
  // the hole: a dark throat (a short open cone sunk into the ground) under a dark disc, raised enough to clear the slope
  parts.push({ g: merge([place(painted(new THREE.CircleGeometry(1.5, 14), 0x14262a), 0, 0.16, 0, -Math.PI / 2, 0, 0), place(painted(new THREE.RingGeometry(1.45, 2.0, 14), 0x5a5444), 0, 0.17, 0, -Math.PI / 2, 0, 0), place(painted(new THREE.CylinderGeometry(1.5, 1.2, 0.6, 14, 1, true), 0x2c2a22), 0, -0.14, 0)]), x: 0, z: 0, sit: 'ground' });
  for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2 + rnd() * 0.2; parts.push({ g: rock(0.35 + rnd() * 0.25, 0.6, C.limestone, 0xbab190, 0, 0.12, 0), x: Math.sin(a) * 2.05, z: Math.cos(a) * 2.05, sit: 'ground' }); }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.4; parts.push({ g: fernClump(0.5 + rnd() * 0.3), x: Math.sin(a) * 1.7, z: Math.cos(a) * 1.7, sit: 'ground' }); }
  const pl: THREE.BufferGeometry[] = [];
  for (let x = -1.0; x <= 1.01; x += 0.2) pl.push(box(0.18, 0.05, 1.2, C.woodPale, x, 0.35, 0));
  for (const [x, z] of [[-1, -0.55], [1, -0.55], [-1, 0.55], [1, 0.55]] as const) pl.push(cyl(0.07, 0.07, 0.4, C.cypress, x, 0.15, z, 0, 0, 0, 6));
  pl.push(railing(2.1, 0.95, C.cypress, 0, 0.35, 0.6, 0));
  parts.push({ g: merge(pl), x: 0, z: 2.9, sit: 'ground' });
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
    case 'pine_arch': return pineArch();
    case 'workbench': return workbench();
    case 'resin_pine': return resinPine();
    case 'woodpecker_snag': return woodpeckerSnag();
    case 'fallen_oak': return fallenOak();
    case 'fern_pool': return fernPool();
    case 'old_foundation': return oldFoundation();
    case 'measure_pole': return measurePole();
    case 'quartz': return quartz();
    case 'view_parapet': return viewParapet();
    case 'bridge_pier': return bridgePier();
    case 'log_bench': return logBench();
    case 'echo_bowl': return echoBowl();
    case 'snow_cairn': return snowCairn();
    case 'bird_platform': return birdPlatform();
    case 'salt_marsh': return saltMarsh();
    case 'shell_beach': return shellBeach();
    case 'lookout_frame': return lookoutFrame();
    case 'old_buoy': return oldBuoy();
    case 'karst_hole': return karstHole();
  }
}
