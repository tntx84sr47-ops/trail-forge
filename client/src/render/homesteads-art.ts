/**
 * GFX-HOMESTEADS art: each lot is built from low-poly, vertex-coloured parts in its local frame (origin on the ground
 * at the lot centre, local x along the lot's long side, +z away from the village, the gate on −z). Every part sits on
 * the ground under its own origin (render/homesteads.ts drops it there and merges them). Cloth on a washing line is
 * returned apart: each piece hangs from its peg point and swings in the wind on its own.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LotKind, WallKind } from './homesteads-model.ts';

export interface HomePart {
  g: THREE.BufferGeometry;
  x: number;
  z: number;
}

export interface Cloth {
  /** hangs down from its origin (the line), local x along the line */
  g: THREE.BufferGeometry;
  x: number;
  z: number;
  /** height of the line above the ground here */
  y: number;
  /** 0..1: a sheet is heavy, a child's dress or a scarf is light */
  light: number;
}

export interface LotArt {
  parts: HomePart[];
  cloths: Cloth[];
  /** hive mouths (local x, z; height over the ground) the bees fly from */
  hives?: { x: number; z: number; y: number }[];
}

const C = {
  post: 0x6b5238, postDark: 0x4a3a2a, wattle: 0x8a6c45, wattleDark: 0x6a5233, soil: 0x4a3626, soilDry: 0x6a5240, path: 0xa8946a,
  cabbage: 0x6f9460, cabbageOut: 0x4f7448, onion: 0x6a9a3a, carrot: 0x5f9632, bean: 0x3f7a2c, beanPod: 0x7aa24a, potato: 0x3d6a2a,
  pepper: 0xb8321e, pepperG: 0x3f7a2c, tomato: 0xc23a22, stake: 0x9a8566,
  barrel: 0x6e5236, hoop: 0x3a3632, water: 0x2a4048, can: 0x7c8a8c, straw: 0xc9ad62, burlap: 0xa48b62, coat: 0x5a4e6a, hat: 0x6a5838,
  rope: 0xb3a27a, basket: 0x9c7c48,
  bark: 0x5a4434, barkGrey: 0x6f665a, leaf: 0x4f7a2e, leafDark: 0x3b5f24, leafCitrus: 0x2f5a26, apple: 0xb8352a, appleY: 0xc9b03c, pear: 0xb7b040,
  orange: 0xe08a1c, grass: 0x5d7d34, skep: 0xc8a75a, skepDark: 0x8a6c38, plank: 0x7a6044, lavender: 0x8a6cc0, clover: 0xe8e2f0,
  wallA: 0xa29d91, wallB: 0x8c877c, wallC: 0xb3ac9e, wallLichen: 0xa9a77a, wallMoss: 0x5e6e38, hedge: 0x3f6a2a, hedgeB: 0x4d7a30, hedgeDark: 0x2f5020,
  blossom: 0xf1eee4, haw: 0x8e1f1a,
  linen: 0xeeeadf, sheetB: 0xc6d4e0, red: 0xa8362c, yellow: 0xe2c044, green: 0x6a8a4a, stripe: 0x2f4a7a, shirt: 0xd9d2bd, peg: 0xb89a6a,
};

let seedN = 1;
const rnd = (): number => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };

function painted(g: THREE.BufferGeometry, hex: number, jitter = 0.06): THREE.BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  if (g2 !== g) g.dispose();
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
const merge = (gs: THREE.BufferGeometry[]): THREE.BufferGeometry => { const m = mergeGeometries(gs, false)!; for (const g of gs) g.dispose(); return m; };

/** A rough ball (a cabbage head, a bush), squashed, darker underneath. */
function lump(r: number, squash: number, hex: number, under: number, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const k = 0.85 + 0.3 * rnd();
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * squash, p.getZ(i) * k);
  }
  const g2 = painted(g, hex, 0.1);
  g2.computeVertexNormals();
  const col = g2.attributes.color!, nrm = g2.attributes.normal!;
  const u = new THREE.Color(under);
  for (let i = 0; i < col.count; i++) if (nrm.getY(i) < -0.2) col.setXYZ(i, u.r, u.g, u.b);
  return place(g2, x, y, z, 0, rnd() * 6.28, 0);
}

/** A tuft of thin blades (onion tops, carrot leaves). */
function tuft(h: number, hex: number, n: number, spread: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rnd();
    const lean = spread * (0.5 + rnd() * 0.5);
    gs.push(place(painted(new THREE.ConeGeometry(0.018, h * (0.75 + rnd() * 0.4), 3), hex, 0.12), Math.sin(a) * 0.03, h / 2, Math.cos(a) * 0.03, Math.cos(a) * lean, 0, -Math.sin(a) * lean));
  }
  return merge(gs);
}

// ---- the kitchen garden ----

/** A wattle fence (stakes with hazel woven between) from a to b along the ground, at most one woven band per span. */
function wattle(ax: number, az: number, bx: number, bz: number): HomePart[] {
  const L = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.round(L / 1.1));
  const yaw = Math.atan2(bx - ax, bz - az);
  const out: HomePart[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    out.push({ g: cyl(0.045, 0.035, 0.95 + rnd() * 0.12, C.post, 0, 0.47, 0, (rnd() - 0.5) * 0.08, 0, (rnd() - 0.5) * 0.08), x: ax + (bx - ax) * t, z: az + (bz - az) * t });
  }
  // the woven band: three courses, a little uneven, between the stakes
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const seg = L / n + 0.08;
    const gs: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 3; k++) gs.push(box(0.05, 0.17, seg, k % 2 ? C.wattleDark : C.wattle, (rnd() - 0.5) * 0.02, 0.2 + k * 0.19, 0, 0, yaw, 0));
    out.push({ g: merge(gs), x: ax + (bx - ax) * t, z: az + (bz - az) * t });
  }
  return out;
}

type Crop = 'cabbage' | 'onion' | 'carrot' | 'beans' | 'potato' | 'pepper' | 'tomato';

/** One bed (soil ridge) along local x at depth z, with its crop in a row or two. */
function bed(crop: Crop, len: number, z: number): HomePart[] {
  const out: HomePart[] = [{ g: box(len, 0.14, 0.9, C.soil, 0, 0.04, 0), x: 0, z }];
  const step = crop === 'cabbage' ? 0.55 : crop === 'beans' ? 1.2 : crop === 'potato' ? 0.6 : crop === 'tomato' || crop === 'pepper' ? 0.7 : 0.22;
  const rows = crop === 'beans' || crop === 'tomato' ? 1 : 2;
  const n = Math.floor((len - 0.4) / step);
  for (let r = 0; r < rows; r++) {
    const rz = rows === 1 ? 0 : r ? 0.22 : -0.22;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + 0.2 + step * (i + 0.5) + (rows === 2 && r ? step * 0.4 : 0);
      if (x > len / 2 - 0.15) continue;
      const jx = x + (rnd() - 0.5) * 0.05, jz = z + rz + (rnd() - 0.5) * 0.05;
      if (crop === 'cabbage') out.push({ g: merge([lump(0.2, 0.75, C.cabbage, C.cabbageOut, 0, 0.24, 0), lump(0.25, 0.3, C.cabbageOut, C.soil, 0, 0.14, 0)]), x: jx, z: jz });
      else if (crop === 'onion') out.push({ g: tuft(0.38, C.onion, 5, 0.12), x: jx, z: jz });
      else if (crop === 'carrot') out.push({ g: tuft(0.26, C.carrot, 7, 0.5), x: jx, z: jz });
      else if (crop === 'potato') out.push({ g: lump(0.28, 0.6, C.potato, C.soil, 0, 0.22, 0), x: jx, z: jz });
      else if (crop === 'pepper') out.push({ g: merge([lump(0.22, 0.9, C.pepperG, C.soil, 0, 0.3, 0), lump(0.05, 1.4, C.pepper, C.pepper, 0.12, 0.3, 0.05), lump(0.05, 1.4, C.pepper, C.pepper, -0.08, 0.38, -0.1)]), x: jx, z: jz });
      else if (crop === 'tomato') {
        const gs = [cyl(0.02, 0.015, 1.3, C.stake, 0, 0.65, 0)];
        for (let k = 0; k < 4; k++) gs.push(lump(0.16, 1.1, C.bean, C.bean, (rnd() - 0.5) * 0.14, 0.3 + k * 0.25, (rnd() - 0.5) * 0.14));
        for (let k = 0; k < 4; k++) gs.push(lump(0.055, 1, C.tomato, C.tomato, (rnd() - 0.5) * 0.24, 0.35 + rnd() * 0.6, (rnd() - 0.5) * 0.24));
        out.push({ g: merge(gs), x: jx, z: jz });
      } else {
        // beans: a tepee of four poles, the vines climbing it
        const gs: THREE.BufferGeometry[] = [];
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + 0.4;
          gs.push(cyl(0.022, 0.016, 2.05, C.stake, Math.sin(a) * 0.22, 0.98, Math.cos(a) * 0.22, Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22));
          for (let j = 0; j < 5; j++) {
            const h = 0.25 + j * 0.3, s = 0.36 - h * 0.15;
            gs.push(lump(0.1 + rnd() * 0.04, 1.3, j % 2 ? C.bean : C.beanPod, C.bean, Math.sin(a) * s, h, Math.cos(a) * s));
          }
        }
        out.push({ g: merge(gs), x: jx, z: jz });
      }
    }
  }
  return out;
}

function barrel(): THREE.BufferGeometry {
  return merge([
    cyl(0.3, 0.33, 0.8, C.barrel, 0, 0.4, 0, 0, 0, 0, 10),
    cyl(0.335, 0.335, 0.05, C.hoop, 0, 0.15, 0, 0, 0, 0, 10),
    cyl(0.335, 0.335, 0.05, C.hoop, 0, 0.65, 0, 0, 0, 0, 10),
    cyl(0.29, 0.29, 0.02, C.water, 0, 0.77, 0, 0, 0, 0, 10),
  ]);
}

function wateringCan(): THREE.BufferGeometry {
  return merge([
    cyl(0.12, 0.12, 0.26, C.can, 0, 0.13, 0, 0, 0, 0, 8),
    cyl(0.02, 0.025, 0.36, C.can, 0.2, 0.2, 0, 0, 0, -0.9),
    box(0.02, 0.12, 0.2, C.can, -0.02, 0.32, 0, 0, 0, 0),
  ]);
}

function scarecrow(): THREE.BufferGeometry {
  return merge([
    cyl(0.04, 0.035, 1.9, C.postDark, 0, 0.95, 0),
    cyl(0.03, 0.03, 1.3, C.postDark, 0, 1.45, 0, 0, 0, Math.PI / 2),
    box(0.5, 0.6, 0.22, C.coat, 0, 1.25, 0),
    box(1.0, 0.16, 0.18, C.coat, 0, 1.45, 0),
    lump(0.15, 1.1, C.burlap, C.burlap, 0, 1.75, 0),
    cyl(0.24, 0.24, 0.04, C.hat, 0, 1.87, 0, 0, 0, 0, 10),
    cyl(0.13, 0.1, 0.16, C.hat, 0, 1.95, 0, 0, 0, 0, 8),
    tuft(0.18, C.straw, 6, 1.2).translate(0.52, 1.42, 0),
    tuft(0.18, C.straw, 6, 1.2).translate(-0.52, 1.42, 0),
  ]);
}

function garden(w: number, d: number, warm: boolean): LotArt {
  const hw = w / 2, hd = d / 2;
  const parts: HomePart[] = [];
  // fence round, a gate gap (1 m) in the middle of the side toward the village, the gate swung open
  parts.push(...wattle(-hw, -hd, -0.55, -hd), ...wattle(0.55, -hd, hw, -hd), ...wattle(hw, -hd, hw, hd), ...wattle(hw, hd, -hw, hd), ...wattle(-hw, hd, -hw, -hd));
  parts.push({ g: merge([box(0.05, 0.75, 0.95, C.wattle, 0, 0.48, 0.47), box(0.06, 0.06, 0.95, C.postDark, 0.02, 0.72, 0.47), box(0.06, 0.06, 0.95, C.postDark, 0.02, 0.24, 0.47)]), x: -0.55, z: -hd - 0.02 });
  parts[parts.length - 1]!.g.rotateY(-1.1);
  // beds across the lot, paths between
  const crops: Crop[] = warm ? ['pepper', 'tomato', 'beans', 'onion', 'pepper'] : ['cabbage', 'onion', 'beans', 'carrot', 'potato', 'cabbage'];
  const off = Math.floor(rnd() * crops.length);
  const n = Math.max(2, Math.floor((d - 0.9) / 1.35));
  const len = w - 1.4;
  for (let i = 0; i < n; i++) {
    const z = -hd + 0.95 + i * 1.35 + 0.45;
    if (z > hd - 0.5) break;
    parts.push(...bed(crops[(i + off) % crops.length]!, len, z).map((p) => ({ ...p, x: p.x + 0.15 })));
  }
  // a path of beaten straw from the gate
  parts.push({ g: box(0.7, 0.03, d - 0.6, C.path, 0, 0.015, 0), x: -hw + 0.55, z: 0 });
  parts.push({ g: barrel(), x: hw - 0.5, z: -hd + 0.5 });
  parts.push({ g: wateringCan().rotateY(rnd() * 6), x: hw - 1.05, z: -hd + 0.45 });
  if (!warm && w > 7) parts.push({ g: scarecrow().rotateY(rnd() - 0.5), x: hw * 0.35, z: hd - 0.6 });
  return { parts, cloths: [] };
}

// ---- the washing line ----

/** A cloth hanging from its top edge at the origin: w wide, h deep, vertex colours from `paint(u, v)` (u across, v down). */
function clothGeo(w: number, h: number, paint: (u: number, v: number) => number, cut?: (u: number, v: number) => number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 4, 4);
  g.translate(0, -h / 2, 0);
  const p = g.attributes.position!;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5, v = -p.getY(i) / h;
    if (cut) p.setX(i, p.getX(i) * cut(u, v));
    // a soft fold: alternate columns sit a little in front / behind
    p.setZ(i, Math.sin(u * Math.PI * 4) * 0.025 * v);
    c.setHex(paint(u, v));
    const shade = 0.92 + 0.08 * Math.cos(u * Math.PI * 4);
    col.set([c.r * shade, c.g * shade, c.b * shade], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const g2 = g.toNonIndexed();
  g.dispose();
  return g2;
}

function washing(w: number, outNow: boolean): LotArt {
  const half = w / 2 - 0.3;
  const top = 2.05;
  const parts: HomePart[] = [];
  for (const sx of [-1, 1]) {
    parts.push({ g: merge([cyl(0.06, 0.05, top + 0.1, C.postDark, 0, (top + 0.1) / 2, 0, 0, 0, sx * 0.04), box(0.5, 0.07, 0.07, C.postDark, 0, top, 0)]), x: sx * half, z: 0 });
  }
  // the line sags in a shallow curve between the posts
  const sag = (x: number) => top - 0.04 - 0.26 * (1 - (x / half) ** 2);
  const segs = 10;
  const rope: THREE.BufferGeometry[] = [];
  for (let i = 0; i < segs; i++) {
    const x0 = -half + (2 * half * i) / segs, x1 = -half + (2 * half * (i + 1)) / segs;
    const y0 = sag(x0), y1 = sag(x1);
    const L = Math.hypot(x1 - x0, y1 - y0);
    rope.push(cyl(0.011, 0.011, L, C.rope, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0, 0, Math.PI / 2 + Math.atan2(y1 - y0, x1 - x0), 4));
  }
  parts.push({ g: merge(rope), x: 0, z: 0 });
  // the wicker basket under the line, a folded pile in it when the washing is in
  const basket = [cyl(0.3, 0.36, 0.34, C.basket, 0, 0.17, 0, 0, 0, 0, 10), cyl(0.37, 0.37, 0.04, C.wattleDark, 0, 0.34, 0, 0, 0, 0, 10)];
  if (!outNow) basket.push(box(0.46, 0.16, 0.36, C.linen, 0, 0.4, 0), box(0.4, 0.1, 0.3, C.sheetB, 0.02, 0.52, 0.01, 0, 0.2, 0));
  else basket.push(box(0.4, 0.06, 0.3, C.linen, 0, 0.33, 0));
  parts.push({ g: merge(basket), x: half - 0.9, z: 0.75 });
  const cloths: Cloth[] = [];
  if (outNow) {
    const kinds = [
      { w: 1.25, h: 1.0, light: 0.15, paint: () => C.linen },
      { w: 0.75, h: 0.55, light: 0.6, paint: (u: number) => (Math.floor(u * 6) % 2 ? C.stripe : C.linen) },
      { w: 0.62, h: 0.72, light: 0.45, paint: () => C.shirt, cut: (_u: number, v: number) => (v < 0.3 ? 1 : 0.72) },
      { w: 0.5, h: 0.62, light: 0.9, paint: () => C.yellow, cut: (_u: number, v: number) => 0.7 + v * 0.5 },
      { w: 1.1, h: 0.9, light: 0.2, paint: () => C.sheetB },
      { w: 0.38, h: 0.3, light: 1, paint: () => C.red },
      { w: 0.7, h: 0.5, light: 0.55, paint: (u: number, v: number) => ((Math.floor(u * 4) + Math.floor(v * 3)) % 2 ? C.green : C.linen) },
    ];
    const start = Math.floor(rnd() * kinds.length);
    let x = -half + 0.35;
    for (let i = 0; i < kinds.length; i++) {
      const k = kinds[(start + i) % kinds.length]!;
      if (x + k.w > half - 0.25) break;
      const cx = x + k.w / 2;
      const g = clothGeo(k.w, k.h, k.paint, k.cut);
      // pegs at both top corners
      const pegs = merge([box(0.025, 0.08, 0.03, C.peg, -k.w / 2 + 0.06, 0.01, 0), box(0.025, 0.08, 0.03, C.peg, k.w / 2 - 0.06, 0.01, 0)]);
      const pegsPainted = pegs;
      const both = mergeGeometries([g, pegsPainted], false)!;
      g.dispose(); pegsPainted.dispose();
      cloths.push({ g: both, x: cx, z: 0, y: sag(cx) - 0.01, light: k.light });
      x += k.w + 0.12 + rnd() * 0.2;
    }
  }
  return { parts, cloths };
}

// ---- the orchard ----

/** A fruit tree: a short trunk splitting into a rounded open crown, fruit hung on the outside of it. */
function fruitTree(h: number, warm: boolean, fruitHex: number, fruitN: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const lean = (rnd() - 0.5) * 0.12;
  gs.push(cyl(0.14, 0.1, h * 0.45, warm ? C.barkGrey : C.bark, 0, h * 0.22, 0, lean, 0, 0, 7));
  // three or four scaffold limbs
  const limbs = 3 + Math.floor(rnd() * 2);
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rnd();
    gs.push(cyl(0.07, 0.045, h * 0.35, warm ? C.barkGrey : C.bark, Math.sin(a) * 0.22, h * 0.5, Math.cos(a) * 0.22, Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7, 5));
  }
  // the crown: overlapping lumps, darker inside and underneath
  const cr = h * 0.36;
  const cy = h * 0.68;
  const lumps: [number, number, number, number][] = [[0, cy + cr * 0.25, 0, cr]];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rnd();
    lumps.push([Math.sin(a) * cr * 0.6, cy + (rnd() - 0.3) * cr * 0.4, Math.cos(a) * cr * 0.6, cr * (0.6 + rnd() * 0.2)]);
  }
  for (const [x, y, z, r] of lumps) gs.push(lump(r, 0.78, warm ? C.leafCitrus : rnd() < 0.5 ? C.leaf : C.leafDark, C.leafDark, x, y, z));
  // fruit on the outside of the crown, more on the sunny top half
  for (let i = 0; i < fruitN; i++) {
    const a = rnd() * Math.PI * 2, e = (rnd() - 0.35) * 1.2;
    const rr = cr * 1.02;
    gs.push(lump(warm ? 0.095 : 0.085, 1, fruitHex, fruitHex, Math.sin(a) * Math.cos(e) * rr * 1.15, cy + cr * 0.15 + Math.sin(e) * rr * 0.8, Math.cos(a) * Math.cos(e) * rr * 1.15));
  }
  return merge(gs);
}

function ladder(len: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (const sx of [-0.2, 0.2]) gs.push(box(0.05, len, 0.05, C.plank, sx, len / 2, 0));
  for (let y = 0.3; y < len - 0.1; y += 0.32) gs.push(box(0.42, 0.035, 0.04, C.plank, 0, y, 0));
  return merge(gs);
}

function orchard(w: number, d: number, warm: boolean): LotArt {
  const parts: HomePart[] = [];
  const cols = Math.max(2, Math.floor(w / 3.8));
  const step = w / cols;
  const fruit = warm ? C.orange : rnd() < 0.6 ? C.apple : C.pear;
  const ladderAt = Math.floor(rnd() * cols);
  for (let r = 0; r < 2; r++) {
    const z = r ? d * 0.24 : -d * 0.24;
    for (let i = 0; i < cols; i++) {
      // the rows are offset (quincunx), as an orchard is planted
      const x = -w / 2 + step * (i + 0.5) + (r ? step * 0.25 : -step * 0.25);
      const h = 3 + rnd() * 0.9;
      const hex = !warm && fruit === C.apple && rnd() < 0.3 ? C.appleY : fruit;
      parts.push({ g: fruitTree(h, warm, hex, 10 + Math.floor(rnd() * 8)).rotateY(rnd() * 6.28), x, z });
      // windfalls in the grass under the crown
      const falls = Math.floor(rnd() * 4);
      for (let k = 0; k < falls; k++) {
        const a = rnd() * 6.28, rr = 0.4 + rnd() * 0.9;
        parts.push({ g: lump(0.08, 0.9, hex, hex, 0, 0.06, 0), x: x + Math.sin(a) * rr, z: z + Math.cos(a) * rr });
      }
      if (r === 0 && i === ladderAt) {
        // a picker's ladder leaning into the crown, a basket of fruit at its foot
        parts.push({ g: ladder(2.9).rotateX(-0.32).rotateY(rnd() - 0.5), x: x + 0.1, z: z - 1.15 });
        const basket = [cyl(0.24, 0.29, 0.3, C.basket, 0, 0.15, 0, 0, 0, 0, 10)];
        for (let k = 0; k < 7; k++) basket.push(lump(0.065, 1, hex, hex, (rnd() - 0.5) * 0.3, 0.3 + rnd() * 0.05, (rnd() - 0.5) * 0.3));
        parts.push({ g: merge(basket), x: x + 0.8, z: z - 1.4 });
      }
    }
  }
  return { parts, cloths: [] };
}

// ---- the bee yard ----

/** A straw skep: coils of straw rope, narrowing to a domed top, a dark entrance at the foot. */
function skep(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const rings = 7;
  for (let i = 0; i < rings; i++) {
    const t = i / rings;
    const r = 0.3 * Math.cos(t * Math.PI * 0.48) + 0.02;
    gs.push(place(painted(new THREE.TorusGeometry(r, 0.045, 4, 12), i % 2 ? C.skep : C.skepDark, 0.05), 0, 0.05 + i * 0.075, 0, Math.PI / 2));
    gs.push(cyl(r, r, 0.08, C.skep, 0, 0.05 + i * 0.075, 0, 0, 0, 0, 12));
  }
  gs.push(box(0.12, 0.06, 0.06, 0x231a12, 0, 0.04, 0.29));
  return merge(gs);
}

function bees(w: number, d: number): LotArt {
  const parts: HomePart[] = [];
  // a plank bench on two log stumps, the skeps on it facing the morning side (+z, away from the houses)
  parts.push({ g: merge([cyl(0.16, 0.16, 0.42, C.bark, -1.3, 0.21, 0, 0, 0, 0, 8), cyl(0.16, 0.16, 0.42, C.bark, 1.3, 0.21, 0, 0, 0, 0, 8), box(3.3, 0.07, 0.5, C.plank, 0, 0.45, 0)]), x: 0, z: -0.2 });
  const hives: { x: number; z: number; y: number }[] = [];
  for (const sx of [-1, 0, 1]) {
    parts.push({ g: skep().translate(0, 0.48, 0).rotateY((rnd() - 0.5) * 0.3), x: sx * 1.05, z: -0.2 });
    hives.push({ x: sx * 1.05, z: 0.15, y: 0.55 });
  }
  // a little roof of boards over the bench against the rain
  parts.push({ g: merge([box(0.06, 1.3, 0.06, C.postDark, -1.6, 0.65, -0.5), box(0.06, 1.3, 0.06, C.postDark, 1.6, 0.65, -0.5), box(0.06, 1.1, 0.06, C.postDark, -1.6, 0.55, 0.3), box(0.06, 1.1, 0.06, C.postDark, 1.6, 0.55, 0.3), box(3.5, 0.05, 1.15, C.plank, 0, 1.25, -0.1, 0.18)]), x: 0, z: -0.2 });
  // lavender and clover round it: forage close by
  for (let i = 0; i < 14; i++) {
    const x = (rnd() - 0.5) * (w - 0.4), z = 0.6 + rnd() * (d / 2 - 0.7);
    parts.push({ g: tuft(0.34, rnd() < 0.6 ? C.lavender : C.clover, 7, 0.35), x, z });
  }
  return { parts, cloths: [], hives };
}

// ---- H3: dry-stone walls and hedgerows ----

/** One metre (or so) of dry-stone wall along local x: a battered core, face stones in courses, coping stones on edge. */
function stoneBay(L: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const core = new THREE.BoxGeometry(L + 0.06, 0.78, 0.62);
  const p = core.attributes.position!;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setZ(i, p.getZ(i) * 0.62); // the batter: wide foot, narrow top
  gs.push(place(painted(core, C.wallB, 0.05), 0, 0.39, 0));
  const pal = [C.wallA, C.wallB, C.wallC, C.wallA, C.wallLichen];
  for (const side of [-1, 1]) {
    for (let c = 0; c < 3; c++) {
      const y = 0.12 + c * 0.24, inset = 0.31 - c * 0.07;
      for (let x = -L / 2 + 0.1 + rnd() * 0.12; x < L / 2 - 0.08; x += 0.26 + rnd() * 0.16) {
        const w = 0.2 + rnd() * 0.14, h = 0.13 + rnd() * 0.08;
        gs.push(box(w, h, 0.12, pal[Math.floor(rnd() * pal.length)]!, x, y + (rnd() - 0.5) * 0.04, side * inset, (rnd() - 0.5) * 0.15, (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.12));
      }
    }
    if (rnd() < 0.35) gs.push(box(0.4, 0.05, 0.1, C.wallMoss, (rnd() - 0.5) * L * 0.6, 0.03, side * 0.33)); // moss at the foot
  }
  // coping: flat stones stood on edge across the top
  for (let x = -L / 2 + 0.06; x < L / 2; x += 0.14 + rnd() * 0.05) {
    gs.push(box(0.09 + rnd() * 0.04, 0.2 + rnd() * 0.07, 0.42, pal[Math.floor(rnd() * 3)]!, x, 0.86, 0, 0, 0, (rnd() - 0.5) * 0.25));
  }
  return merge(gs);
}

/** One metre (or so) of hedgerow: overlapping bushes (hawthorn, blackthorn), a few haws and blossom heads on top. */
function hedgeBay(L: number): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const n = Math.max(1, Math.round(L / 0.7));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (L * (i + 0.5)) / n;
    const r = 0.5 + rnd() * 0.22;
    gs.push(lump(r, 1.25, rnd() < 0.5 ? C.hedge : C.hedgeB, C.hedgeDark, x + (rnd() - 0.5) * 0.15, 0.45 + r * 0.6, (rnd() - 0.5) * 0.25));
    if (rnd() < 0.5) gs.push(lump(r * 0.6, 1.1, C.hedgeB, C.hedgeDark, x + (rnd() - 0.5) * 0.3, 0.3, (rnd() - 0.5) * 0.4));
    for (let k = 0; k < 2; k++) if (rnd() < 0.55) {
      const a = rnd() * 6.28;
      gs.push(lump(0.05, 1, rnd() < 0.6 ? C.haw : C.blossom, C.haw, x + Math.sin(a) * r * 0.8, 0.5 + r * 1.1 + rnd() * 0.15, Math.cos(a) * r * 0.75));
    }
  }
  return merge(gs);
}

/**
 * A wall or hedge along `pts` (x, z relative to the run's first point): one bay per step, each turned along the line;
 * every part sits on the ground under its own origin.
 */
export function wallParts(kind: WallKind, pts: readonly { x: number; z: number }[], id: string): HomePart[] {
  seedN = 1;
  for (let i = 0; i < id.length; i++) seedN = (seedN * 31 + id.charCodeAt(i)) % 2147483647 || 1;
  const out: HomePart[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    if (L < 0.2) continue;
    const g = kind === 'stone' ? stoneBay(L) : hedgeBay(L);
    // local x along a → b
    g.rotateY(Math.atan2(-(b.z - a.z), b.x - a.x));
    out.push({ g, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 });
  }
  return out;
}

/** The parts (and the hanging cloth) of a lot; seeded by its id so every client builds the same thing. */
export function lotArt(kind: LotKind, w: number, d: number, id: string, opts: { warm: boolean; laundryOut: boolean }): LotArt {
  seedN = 1;
  for (let i = 0; i < id.length; i++) seedN = (seedN * 31 + id.charCodeAt(i)) % 2147483647 || 1;
  switch (kind) {
    case 'garden': return garden(w, d, opts.warm);
    case 'washing': return washing(w, opts.laundryOut);
    case 'orchard': return orchard(w, d, opts.warm);
    case 'bees': return bees(w, d);
    default: return { parts: [], cloths: [] };
  }
}
