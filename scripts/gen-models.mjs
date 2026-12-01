// Generates the village building and rock GLB models (deterministic, no dependencies).
// Output: client/public/assets/village/*.glb and client/public/assets/rocks/*.glb
// Run: node scripts/gen-models.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'public', 'assets');

function srgb(hex) {
  const f = (v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}
function shade(rgb, k) {
  return [rgb[0] * k, rgb[1] * k, rgb[2] * k];
}
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

class Prim {
  constructor(name, opts = {}) {
    this.name = name;
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.uv = [];
    this.opts = opts;
    this.xf = { x: 0, y: 0, z: 0, ry: 0 };
  }
  tx(x, y, z) {
    const c = Math.cos(this.xf.ry);
    const s = Math.sin(this.xf.ry);
    return [x * c + z * s + this.xf.x, y + this.xf.y, -x * s + z * c + this.xf.z];
  }
  tn(x, y, z) {
    const c = Math.cos(this.xf.ry);
    const s = Math.sin(this.xf.ry);
    return [x * c + z * s, y, -x * s + z * c];
  }
  tri(a, b, c, color, uvs) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const n = this.tn(nx, ny, nz);
    [a, b, c].forEach((p, i) => {
      this.pos.push(...this.tx(p[0], p[1], p[2]));
      this.nor.push(...n);
      this.col.push(...color);
      if (uvs) this.uv.push(...uvs[i]);
    });
  }
  quad(a, b, c, d, color) {
    this.tri(a, b, c, color);
    this.tri(a, c, d, color);
  }
  /** Axis-aligned box centred on (cx,cy,cz). */
  box(cx, cy, cz, sx, sy, sz, color, faces = 'all') {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const top = color, side = shade(color, 0.9), dark = shade(color, 0.72);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top);
    if (faces === 'all') this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], dark);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], side);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], side);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], shade(color, 0.84));
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], shade(color, 0.84));
  }
  at(x, y, z, ry, fn) {
    const prev = this.xf;
    const c = Math.cos(prev.ry), s = Math.sin(prev.ry);
    this.xf = { x: prev.x + x * c + z * s, y: prev.y + y, z: prev.z - x * s + z * c, ry: prev.ry + ry };
    fn();
    this.xf = prev;
  }
}

class Model {
  constructor() {
    this.prims = new Map();
    this.xf = { x: 0, y: 0, z: 0, ry: 0 };
  }
  p(name, opts) {
    if (!this.prims.has(name)) this.prims.set(name, new Prim(name, opts));
    const pr = this.prims.get(name);
    pr.xf = this.xf;
    return pr;
  }
  at(x, y, z, ry, fn) {
    const prev = this.xf;
    const c = Math.cos(prev.ry), s = Math.sin(prev.ry);
    this.xf = { x: prev.x + x * c + z * s, y: prev.y + y, z: prev.z - x * s + z * c, ry: prev.ry + ry };
    fn();
    this.xf = prev;
  }
}

const C = {
  stone: srgb(0x8d8a82),
  stoneDk: srgb(0x6e6c66),
  timber: srgb(0x4a3322),
  timberLt: srgb(0x6b4a30),
  door: srgb(0x5a3a22),
  doorDk: srgb(0x2e1d12),
  white: [1, 1, 1],
  trim: srgb(0xe7dcc4),
  iron: srgb(0x2a2a2c),
  hay: srgb(0xc9a85a),
  shingles: [0x7a3f2a, 0x6d3624, 0x844530, 0x733b27].map(srgb),
  slate: [0x59606a, 0x4c535c, 0x646b75, 0x535a63].map(srgb),
  thatch: [0xb89a55, 0xa98c4c, 0xc2a45e, 0xb09250].map(srgb),
  shutters: [0x3f6b4c, 0x4a5f8a, 0x8a4a3a],
};

function window_(m, w, h, shutterColor, withShutters = true) {
  const t = m.p('main');
  const g = m.p('glass');
  // Frame
  t.box(0, h / 2 + 0.02, 0.03, w + 0.16, h + 0.16, 0.08, C.trim);
  g.box(0, h / 2 + 0.02, 0.08, w, h, 0.02, [0.9, 0.7, 0.35]);
  // Mullions
  t.box(0, h / 2 + 0.02, 0.09, 0.05, h, 0.03, C.trim);
  t.box(0, h / 2 + 0.02, 0.09, w, 0.05, 0.03, C.trim);
  // Sill
  t.box(0, -0.05, 0.1, w + 0.3, 0.07, 0.18, C.stone);
  if (withShutters) {
    const sc = srgb(shutterColor);
    t.box(-(w / 2 + 0.2), h / 2 + 0.02, 0.07, 0.24, h + 0.04, 0.05, sc);
    t.box(w / 2 + 0.2, h / 2 + 0.02, 0.07, 0.24, h + 0.04, 0.05, sc);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      t.box(sx * (w / 2 + 0.2), 0.14 + i * (h - 0.1) / 3, 0.1, 0.2, 0.02, 0.02, shade(sc, 0.7));
    }
  }
}

function door_(m, w, h, double = false) {
  const t = m.p('main');
  t.box(0, h / 2 + 0.05, 0.03, w + 0.28, h + 0.1, 0.1, C.timber);
  const leaves = double ? 2 : 1;
  const lw = w / leaves;
  for (let i = 0; i < leaves; i++) {
    const cx = double ? (i === 0 ? -lw / 2 : lw / 2) : 0;
    t.box(cx, h / 2, 0.06, lw - 0.03, h - 0.04, 0.05, C.door);
    for (let k = 1; k < 4; k++) {
      t.box(cx - lw / 2 + (k * lw) / 4, h / 2, 0.09, 0.02, h - 0.1, 0.02, C.doorDk);
    }
    t.box(cx, h * 0.28, 0.1, lw - 0.1, 0.07, 0.03, C.iron);
    t.box(cx, h * 0.76, 0.1, lw - 0.1, 0.07, 0.03, C.iron);
  }
  t.box(double ? 0.05 : w / 2 - 0.12, h * 0.5, 0.11, 0.05, 0.05, 0.04, [0.75, 0.6, 0.2]);
  // Doorstep
  t.box(0, -0.05, 0.3, w + 0.5, 0.12, 0.5, C.stone);
}

/** Gabled roof with stepped shingle rows. Ridge runs along X. */
function gableRoof(m, w, d, y0, rise, ovX, ovZ, palette) {
  const t = m.p('main');
  const wall = m.p('wall');
  const rows = 7;
  const segs = Math.max(4, Math.round((w + 2 * ovX) / 0.45));
  const hx = w / 2 + ovX;
  const ez = d / 2 + ovZ;
  const slopeLen = Math.hypot(ez, rise + 0.25);
  const nz = rise / Math.hypot(ez, rise);
  const nzz = ez / Math.hypot(ez, rise);
  for (const side of [1, -1]) {
    for (let r = 0; r < rows; r++) {
      const t0 = r / rows, t1 = (r + 1) / rows;
      const lift = 0.035 * (rows - r) / rows;
      for (let s = 0; s < segs; s++) {
        const x0 = -hx + (s * 2 * hx) / segs, x1 = -hx + ((s + 1) * 2 * hx) / segs;
        const pal = palette[Math.floor(hash(r * 31 + s * 7 + side * 3) * palette.length)];
        const k = 0.88 + hash(r * 13 + s * 5 + side) * 0.2;
        const col = shade(pal, k);
        const z0 = side * ez * (1 - t0), z1 = side * ez * (1 - t1);
        const ya = y0 - 0.2 + (rise + 0.2) * t0 + lift;
        const yb = y0 - 0.2 + (rise + 0.2) * t1 + lift;
        const off = 0.0;
        if (side === 1) t.quad([x0, ya, z0 + off], [x1, ya, z0 + off], [x1, yb, z1], [x0, yb, z1], col);
        else t.quad([x1, ya, z0], [x0, ya, z0], [x0, yb, z1], [x1, yb, z1], col);
        // Visible lip of each row (gives stepped relief)
        const lipY = ya - 0.05;
        const lc = shade(col, 0.6);
        if (side === 1) t.quad([x0, lipY, z0 + 0.03], [x1, lipY, z0 + 0.03], [x1, ya, z0], [x0, ya, z0], lc);
        else t.quad([x1, lipY, z0 - 0.03], [x0, lipY, z0 - 0.03], [x0, ya, z0], [x1, ya, z0], lc);
      }
    }
  }
  void slopeLen; void nz; void nzz;
  // Underside / soffit
  const under = shade(C.timber, 0.8);
  t.quad([-hx, y0 - 0.2, -ez], [hx, y0 - 0.2, -ez], [hx, y0 - 0.2, ez], [-hx, y0 - 0.2, ez], under);
  // Ridge cap
  t.box(0, y0 + rise + 0.08, 0, 2 * hx + 0.1, 0.12, 0.22, shade(palette[0], 0.7));
  // Fascia on the eaves
  for (const side of [1, -1]) t.box(0, y0 - 0.22, side * ez, 2 * hx, 0.08, 0.06, C.timber);
  // Gable end walls fill (triangular)
  for (const sx of [1, -1]) {
    const x = sx * (w / 2 + 0.005);
    const a = [x, y0, -d / 2], b = [x, y0, d / 2], c = [x, y0 + rise * (1 - 0.0) - 0.0, 0];
    if (sx === 1) wall.tri(b, a, c, C.white);
    else wall.tri(a, b, c, C.white);
    // Barge boards
    const bx = sx * (hx - 0.03);
    t.box(bx, y0 + rise / 2 - 0.1, 0, 0.06, 0.06, Math.hypot(ez, rise) * 2 + 0.1, C.timber, 'side');
  }
}

function chimney(m, x, z, y0, h, color = C.stone) {
  const t = m.p('main');
  t.box(x, y0 + h / 2, z, 0.5, h, 0.5, color);
  t.box(x, y0 + h + 0.04, z, 0.62, 0.1, 0.62, shade(color, 0.8));
  t.box(x, y0 + h + 0.1, z, 0.34, 0.04, 0.34, [0.04, 0.04, 0.04]);
}

function cottage(opts) {
  const m = new Model();
  const { w, d, h, rise, windowsFront, door, palette, shutter, chimneyX, awning, doubleDoor, sideWindows = true, backWindow = false, hayLoft = false, bigFoundation = false } = opts;
  const found = bigFoundation ? 0.42 : 0.3;
  const t = m.p('main');
  const wall = m.p('wall');
  // Foundation: rough stone blocks
  const nb = Math.round((w + 0.2) / 0.5);
  for (let i = 0; i < nb; i++) {
    const bw = (w + 0.2) / nb;
    const k = 0.85 + hash(i * 3 + w) * 0.25;
    for (const sz of [1, -1]) t.box(-w / 2 - 0.1 + bw * (i + 0.5), found / 2, sz * (d / 2 + 0.05), bw - 0.03, found, 0.12, shade(C.stone, k));
  }
  const nd = Math.round((d + 0.2) / 0.5);
  for (let i = 0; i < nd; i++) {
    const bw = (d + 0.2) / nd;
    const k = 0.85 + hash(i * 7 + d) * 0.25;
    for (const sx of [1, -1]) t.box(sx * (w / 2 + 0.05), found / 2, -d / 2 - 0.1 + bw * (i + 0.5), 0.12, found, bw - 0.03, shade(C.stone, k));
  }
  t.box(0, found / 2 - 0.02, 0, w, found - 0.04, d, C.stoneDk);
  // Plastered walls
  wall.box(0, found + h / 2, 0, w, h, d, C.white, 'side');
  const y0 = found + h;
  // Timber frame: corner posts + plates + a mid band + braces on the front and back
  for (const sx of [1, -1]) for (const sz of [1, -1]) t.box(sx * (w / 2 + 0.01), found + h / 2, sz * (d / 2 + 0.01), 0.18, h + 0.04, 0.18, C.timber);
  for (const sz of [1, -1]) {
    t.box(0, y0 - 0.06, sz * (d / 2 + 0.03), w, 0.16, 0.08, C.timber);
    t.box(0, found + 0.08, sz * (d / 2 + 0.03), w, 0.14, 0.08, C.timber);
    t.box(0, found + h * 0.5, sz * (d / 2 + 0.03), w, 0.1, 0.06, C.timber);
    for (const sx of [-1, 1]) {
      const bx = sx * (w / 2 - 0.5);
      t.box(bx, found + h * 0.25, sz * (d / 2 + 0.035), 0.09, h * 0.42, 0.05, shade(C.timber, 1.05));
    }
  }
  for (const sx of [1, -1]) t.box(sx * (w / 2 + 0.03), y0 - 0.06, 0, 0.08, 0.16, d, C.timber);
  // Door & windows on the front (+Z)
  const doorX = door === 'left' ? -w / 2 + 0.85 : door === 'right' ? w / 2 - 0.85 : 0;
  m.at(doorX, found, d / 2 + 0.02, 0, () => door_(m, 0.85, 1.6, doubleDoor));
  const wxs = windowsFront === 2 ? (door === 'center' ? [-w / 2 + 0.85, w / 2 - 0.85] : [door === 'left' ? w / 2 - 0.9 : -w / 2 + 0.9]) : windowsFront === 1 ? [door === 'left' ? w / 2 - 0.9 : -w / 2 + 0.9] : [];
  for (const wx of wxs) m.at(wx, found + 0.85, d / 2 + 0.02, 0, () => window_(m, 0.55, 0.65, shutter));
  if (sideWindows) for (const sx of [1, -1]) m.at(sx * (w / 2 + 0.02), found + 0.85, 0, sx * Math.PI / 2, () => window_(m, 0.5, 0.6, shutter));
  if (backWindow) m.at(0, found + 0.85, -d / 2 - 0.02, Math.PI, () => window_(m, 0.55, 0.65, shutter));
  if (hayLoft) m.at(0, y0 + 0.1, d / 2 + 0.02, 0, () => {
    const tt = m.p('main');
    tt.box(0, 0.45, 0.03, 0.9, 0.9, 0.08, C.timber);
    m.p('glass').box(0, 0.45, 0.07, 0.72, 0.72, 0.02, [0.35, 0.25, 0.12]);
  });
  gableRoof(m, w, d, y0, rise, 0.4, 0.5, palette);
  if (chimneyX !== undefined) chimney(m, chimneyX, -d * 0.18, y0 + rise * 0.35, rise * 0.9 + 0.5);
  if (awning) {
    t.box(0, y0 - 0.4, d / 2 + 0.7, awning, 0.08, 1.3, shade(palette[1], 0.9));
    for (const sx of [-1, 1]) t.box(sx * (awning / 2 - 0.1), (y0 - 0.4) / 2 + 0.1, d / 2 + 1.25, 0.12, y0 - 0.3, 0.12, C.timberLt);
  }
  return m;
}

function tower() {
  const m = new Model();
  const t = m.p('main');
  const seg = 10;
  const R0 = 1.75, R1 = 1.4, H = 4.8;
  const ring = (r, y, k) => Array.from({ length: seg }, (_, i) => {
    const a = (i / seg) * Math.PI * 2;
    return [Math.sin(a) * r, y, Math.cos(a) * r, k];
  });
  // Stone shaft in courses
  const courses = 9;
  for (let c = 0; c < courses; c++) {
    const ya = 0.15 + (H * c) / courses, yb = 0.15 + (H * (c + 1)) / courses;
    const ra = R0 + (R1 - R0) * (c / courses), rb = R0 + (R1 - R0) * ((c + 1) / courses);
    const A = ring(ra, ya), B = ring(rb, yb);
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      const k = 0.82 + hash(c * 19 + i * 3) * 0.3;
      t.quad(A[i], A[j], B[j], B[i], shade(C.stone, k));
      // outward-facing winding: ensure by testing normal later (double-sided material anyway)
    }
  }
  // Base plinth + parapet
  const pl = ring(R0 + 0.15, 0, 0), pl2 = ring(R0 + 0.15, 0.2, 0);
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; t.quad(pl[i], pl[j], pl2[j], pl2[i], C.stoneDk); }
  const topY = 0.15 + H;
  const par0 = ring(R1 + 0.25, topY, 0), par1 = ring(R1 + 0.25, topY + 0.45, 0);
  for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; t.quad(par0[i], par0[j], par1[j], par1[i], shade(C.stone, 0.95)); }
  // Conical shingle roof
  const roofY = topY + 0.45;
  const apex = [0, roofY + 1.7, 0];
  const base = ring(R1 + 0.45, roofY, 0);
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    t.tri(base[i], base[j], apex, shade(C.shingles[i % 4], 1));
  }
  t.box(0, apex[1] + 0.25, 0, 0.04, 0.5, 0.04, C.iron);
  // Slit windows and a door on the +Z face
  const g = m.p('glass');
  for (const a of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    m.at(Math.sin(a) * (R0 - 0.45), 3.0, Math.cos(a) * (R0 - 0.45), a, () => g.box(0, 0, 0.12, 0.18, 0.7, 0.04, [0.9, 0.7, 0.35]));
  }
  m.at(0, 0.15, R0 - 0.1, 0, () => door_(m, 0.8, 1.5, false));
  return m;
}

function writeGlb(model, file, { mats }) {
  const bufs = [];
  let byteLength = 0;
  const views = [];
  const accessors = [];
  const meshPrims = [];
  const align = (n) => (n + 3) & ~3;
  const addBuf = (arr, target) => {
    const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
    const off = align(byteLength);
    bufs.push(Buffer.alloc(off - byteLength));
    bufs.push(buf);
    byteLength = off + buf.length;
    views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, target });
    return views.length - 1;
  };
  const materials = [];
  for (const [name, prim] of model.prims) {
    if (!prim.pos.length) continue;
    const n = prim.pos.length / 3;
    const attrs = {};
    const pos = new Float32Array(prim.pos);
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i * 3 + k]); mx[k] = Math.max(mx[k], pos[i * 3 + k]); }
    accessors.push({ bufferView: addBuf(pos, 34962), componentType: 5126, count: n, type: 'VEC3', min: mn, max: mx });
    attrs.POSITION = accessors.length - 1;
    accessors.push({ bufferView: addBuf(new Float32Array(prim.nor), 34962), componentType: 5126, count: n, type: 'VEC3' });
    attrs.NORMAL = accessors.length - 1;
    if (prim.col.length) {
      accessors.push({ bufferView: addBuf(new Float32Array(prim.col), 34962), componentType: 5126, count: n, type: 'VEC3' });
      attrs.COLOR_0 = accessors.length - 1;
    }
    if (prim.uv.length) {
      accessors.push({ bufferView: addBuf(new Float32Array(prim.uv), 34962), componentType: 5126, count: n, type: 'VEC2' });
      attrs.TEXCOORD_0 = accessors.length - 1;
    }
    const mdef = mats[name] ?? { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.9, metallicFactor: 0 };
    materials.push({ name, doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.9, ...mdef }, ...(mdef.emissive ? { emissiveFactor: mdef.emissive } : {}) });
    delete materials[materials.length - 1].pbrMetallicRoughness.emissive;
    meshPrims.push({ attributes: attrs, material: materials.length - 1, mode: 4 });
  }
  const json = {
    asset: { version: '2.0', generator: 'trail-frontier gen-models' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: file.split('/').pop().replace('.glb', '') }],
    meshes: [{ primitives: meshPrims }],
    materials,
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: align(byteLength) }],
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc(align(js.length) - js.length, 0x20)]);
  const bin = Buffer.concat([...bufs, Buffer.alloc(align(byteLength) - byteLength)]);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0);
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.concat([head, jh, js, bh, bin]));
  console.log('wrote', file, (12 + 8 + js.length + 8 + bin.length) / 1024 | 0, 'KB', [...model.prims.values()].reduce((s, p) => s + p.pos.length / 9, 0), 'tris');
}

const BLD_MATS = {
  main: { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.92 },
  wall: { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.95 },
  glass: { baseColorFactor: [0.08, 0.1, 0.12, 1], roughnessFactor: 0.25, emissive: [0.55, 0.38, 0.16] },
};
// glTF emissive lives at material level — pass through
function bld(name, model) {
  const mats = {};
  for (const [k, v] of Object.entries(BLD_MATS)) mats[k] = v;
  writeGlb(model, join(root, 'village', `${name}.glb`), { mats });
}

bld('house_a', cottage({ w: 3.8, d: 3.2, h: 2.35, rise: 1.6, windowsFront: 1, door: 'left', palette: C.shingles, shutter: C.shutters[0], chimneyX: 1.1 }));
bld('house_b', cottage({ w: 4.4, d: 3.5, h: 2.45, rise: 1.75, windowsFront: 2, door: 'center', palette: C.thatch, shutter: C.shutters[1], chimneyX: -1.3, backWindow: true }));
bld('house_c', cottage({ w: 3.6, d: 3.0, h: 2.3, rise: 1.45, windowsFront: 1, door: 'right', palette: C.slate, shutter: C.shutters[2], chimneyX: 0.9, awning: 1.8 }));
bld('hall', cottage({ w: 6.0, d: 4.8, h: 3.0, rise: 2.1, windowsFront: 2, door: 'center', doubleDoor: true, palette: C.slate, shutter: C.shutters[1], chimneyX: 2.0, backWindow: true, bigFoundation: true }));
bld('barn', cottage({ w: 5.0, d: 4.0, h: 2.6, rise: 1.5, windowsFront: 0, door: 'center', doubleDoor: true, palette: C.thatch, shutter: C.shutters[2], hayLoft: true, sideWindows: false }));
bld('workshop', cottage({ w: 4.2, d: 3.4, h: 2.3, rise: 1.2, windowsFront: 1, door: 'left', palette: C.slate, shutter: C.shutters[0], chimneyX: -1.3, awning: 2.2 }));
bld('tower', tower());

// ---- Rocks: faceted, textured via UVs (client assigns the rock texture) ----
function ico(sub) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => {
    const l = Math.hypot(...p);
    return p.map((c) => c / l);
  });
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let s = 0; s < sub; s++) {
    const cache = new Map();
    const mid = (a, b) => {
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (cache.has(key)) return cache.get(key);
      const p = v[a].map((c, i) => (c + v[b][i]) / 2);
      const l = Math.hypot(...p);
      v.push(p.map((c) => c / l));
      cache.set(key, v.length - 1);
      return v.length - 1;
    };
    const nf = [];
    for (const [a, b, c] of f) {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]);
    }
    f = nf;
  }
  return { v, f };
}

function rock(seed, sx, sy, sz, rough) {
  const { v, f } = ico(2);
  const pts = v.map((p, i) => {
    const n = 1 + rough * (hash(seed * 17 + p[0] * 5.1 + p[1] * 7.3 + p[2] * 3.7) - 0.5) * 2 + 0.12 * Math.sin(p[0] * 3 + seed) * Math.cos(p[2] * 2.4 + seed * 2);
    void i;
    return [p[0] * n * sx, Math.max(p[1] * n * sy, -0.12 * sy) , p[2] * n * sz];
  });
  const m = new Model();
  const pr = m.p('rock');
  for (const [a, b, c] of f) {
    const A = pts[a], B = pts[b], C_ = pts[c];
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2];
    const vx = C_[0] - A[0], vy = C_[1] - A[1], vz = C_[2] - A[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz);
    const proj = (p) => (ay >= ax && ay >= az ? [p[0], p[2]] : ax >= az ? [p[2], p[1]] : [p[0], p[1]]);
    const uvs = [A, B, C_].map((p) => proj(p).map((c) => c * 0.8 + 0.5));
    const shadeK = 0.82 + hash(seed + a * 3 + b) * 0.28;
    pr.tri(A, B, C_, [shadeK, shadeK, shadeK], uvs);
  }
  return m;
}
const ROCK_MATS = { rock: { baseColorFactor: [1, 1, 1, 1], roughnessFactor: 0.95 } };
const rocks = [
  ['rock_a', rock(1, 0.9, 0.62, 0.8, 0.22)],
  ['rock_b', rock(2, 0.7, 0.85, 0.65, 0.28)],
  ['rock_c', rock(3, 1.15, 0.45, 0.9, 0.18)],
];
for (const [n, mdl] of rocks) writeGlb(mdl, join(root, 'rocks', `${n}.glb`), { mats: ROCK_MATS });
