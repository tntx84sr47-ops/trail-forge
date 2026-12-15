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
  }
}
