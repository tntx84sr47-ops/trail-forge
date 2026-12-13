/**
 * Bake Poly Haven CC0 photoscans down to game boulders (vertex colours from the 1k diffuse).
 * Each rock is written twice: a near LOD (~2000 tris, used within 12 m) and a far LOD (~320 tris).
 * Re-run: node scripts/bake-ground-rocks.mjs
 * meshoptimizer is taken from the client install (already present); this script is not a runtime dependency.
 */
import { createRequire } from 'node:module';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(path.resolve('client/package.json'));
const { MeshoptSimplifier } = require('meshoptimizer');
const sharp = require('sharp');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'client/public/assets/ground/rocks');
const LODS = [
  { suffix: '_near', tris: 2000 },
  { suffix: '', tris: 320 },
];

const ROCKS = [
  { id: 'rock_09', author: 'Jenelle van Heerden', page: 'https://polyhaven.com/a/rock_09' },
  { id: 'rock_07', author: 'Jenelle van Heerden', page: 'https://polyhaven.com/a/rock_07' },
  { id: 'moon_rock_02', author: 'Rico Cilliers, Greg Zaal, Jenelle van Heerden', page: 'https://polyhaven.com/a/moon_rock_02' },
  { id: 'rock_01', author: 'Rob Tuytel', page: 'https://polyhaven.com/a/rock_01' },
  { id: 'rock_04', author: 'Rob Tuytel', page: 'https://polyhaven.com/a/rock_04' },
  { id: 'boulder_01', author: 'Rico Cilliers', page: 'https://polyhaven.com/a/boulder_01' },
];

async function getJson(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function getBuf(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

function accessor(gltf, bin, index) {
  const a = gltf.accessors[index];
  const view = gltf.bufferViews[a.bufferView];
  const start = (view.byteOffset || 0) + (a.byteOffset || 0);
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const stride = view.byteStride || comps * ({ 5126: 4, 5123: 2, 5125: 4, 5121: 1 }[a.componentType]);
  const out = [];
  for (let i = 0; i < a.count; i++) {
    const o = start + i * stride;
    const row = [];
    for (let c = 0; c < comps; c++) {
      if (a.componentType === 5126) row.push(bin.readFloatLE(o + c * 4));
      else if (a.componentType === 5123) row.push(bin.readUInt16LE(o + c * 2));
      else if (a.componentType === 5125) row.push(bin.readUInt32LE(o + c * 4));
      else row.push(bin[o + c]);
    }
    out.push(comps === 1 ? row[0] : row);
  }
  return out;
}

function sample(img, u, v) {
  const { data, width, height, channels } = img;
  const x = Math.min(width - 1, Math.max(0, Math.floor(((u % 1) + 1) % 1 * width)));
  const y = Math.min(height - 1, Math.max(0, Math.floor((1 - (((v % 1) + 1) % 1)) * (height - 1))));
  const i = (y * width + x) * channels;
  const srgb = (n) => {
    const c = n / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [srgb(data[i]), srgb(data[i + 1]), srgb(data[i + 2])];
}

function faceNormals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2];
    const bx = pos[c] - pos[a], by = pos[c + 1] - pos[a + 1], bz = pos[c + 2] - pos[a + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    for (const k of [a, b, c]) {
      n[k] += nx; n[k + 1] += ny; n[k + 2] += nz;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1;
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l;
  }
  return n;
}

function fitGround(pos) {
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], pos[i + k]);
      max[k] = Math.max(max[k], pos[i + k]);
    }
  }
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
  const cx = (min[0] + max[0]) / 2, cz = (min[2] + max[2]) / 2;
  const out = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    out[i] = (pos[i] - cx) / size;
    out[i + 1] = (pos[i + 1] - min[1]) / size;
    out[i + 2] = (pos[i + 2] - cz) / size;
  }
  return out;
}

function pad(n) {
  return (n + 3) & ~3;
}

function glb({ pos, nrm, col, idx }) {
  const count = pos.length / 3;
  const binParts = [Buffer.from(pos.buffer), Buffer.from(nrm.buffer), Buffer.from(col.buffer), Buffer.from(idx.buffer)];
  let offset = 0;
  const views = binParts.map((b) => {
    const v = { buffer: 0, byteOffset: offset, byteLength: b.byteLength };
    offset = pad(offset + b.byteLength);
    return v;
  });
  const bin = Buffer.alloc(offset);
  binParts.forEach((b, i) => b.copy(bin, views[i].byteOffset));
  const json = {
    asset: { version: '2.0', generator: 'bake-ground-rocks' },
    buffers: [{ byteLength: bin.length }],
    bufferViews: views,
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: 'VEC3', max: max3(pos), min: min3(pos) },
      { bufferView: 1, componentType: 5126, count, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count, type: 'VEC3' },
      { bufferView: 3, componentType: 5123, count: idx.length, type: 'SCALAR' },
    ],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.94 }, doubleSided: false }],
    nodes: [{ mesh: 0 }],
    scenes: [{ nodes: [0] }],
    scene: 0,
  };
  const jsonBuf = Buffer.from(JSON.stringify(json));
  const jsonPad = Buffer.concat([jsonBuf, Buffer.alloc(pad(jsonBuf.length) - jsonBuf.length, 0x20)]);
  const total = 12 + 8 + jsonPad.length + 8 + bin.length;
  const out = Buffer.alloc(total);
  out.write('glTF', 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);
  out.writeUInt32LE(jsonPad.length, 12);
  out.write('JSON', 16);
  jsonPad.copy(out, 20);
  const b0 = 20 + jsonPad.length;
  out.writeUInt32LE(bin.length, b0);
  out.write('BIN\0', b0 + 4);
  bin.copy(out, b0 + 8);
  return out;
}
function min3(a) {
  const m = [Infinity, Infinity, Infinity];
  for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) m[k] = Math.min(m[k], a[i + k]);
  return m;
}
function max3(a) {
  const m = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < a.length; i += 3) for (let k = 0; k < 3; k++) m[k] = Math.max(m[k], a[i + k]);
  return m;
}

await MeshoptSimplifier.ready;
await mkdir(OUT, { recursive: true });
const manifest = [];

for (const rock of ROCKS) {
  const meta = await getJson(`https://api.polyhaven.com/files/${rock.id}`);
  const g = meta.gltf['1k'].gltf;
  const binKey = Object.keys(g.include).find((k) => k.endsWith('.bin'));
  const diffKey = Object.keys(g.include).find((k) => /diff/.test(k));
  const [gltfBuf, bin, jpg] = await Promise.all([getBuf(g.url), getBuf(g.include[binKey].url), getBuf(g.include[diffKey].url)]);
  const gltf = JSON.parse(gltfBuf.toString('utf8'));
  const prims = gltf.meshes.flatMap((m) => m.primitives).filter((p) => (p.mode == null || p.mode === 4));
  let positions = [], uvs = [], indices = [];
  let base = 0;
  for (const p of prims) {
    const pos = accessor(gltf, bin, p.attributes.POSITION);
    const uv = p.attributes.TEXCOORD_0 != null ? accessor(gltf, bin, p.attributes.TEXCOORD_0) : pos.map(() => [0, 0]);
    const idx = p.indices != null ? accessor(gltf, bin, p.indices) : pos.map((_, i) => i);
    for (const v of pos) positions.push(v[0], v[1], v[2]);
    for (const v of uv) uvs.push(v[0], v[1]);
    for (const i of idx) indices.push(i + base);
    base += pos.length;
  }
  const pos = new Float32Array(positions);
  const img = await sharp(jpg).ensureAlpha().raw().toBuffer({ resolveWithObject: true }).then((r) => ({ data: r.data, width: r.info.width, height: r.info.height, channels: r.info.channels }));
  const colors = new Float32Array((pos.length / 3) * 3);
  for (let i = 0; i < pos.length / 3; i++) {
    const [r, g, b] = sample(img, uvs[i * 2], uvs[i * 2 + 1]);
    colors[i * 3] = r; colors[i * 3 + 1] = g; colors[i * 3 + 2] = b;
  }
  const srcIdx = new Uint32Array(indices);
  const verts = pos.length / 3;
  if (srcIdx.length % 3 !== 0 || colors.length !== verts * 3) {
    throw new Error(`${rock.id} bad mesh idx ${srcIdx.length} verts ${verts} colors ${colors.length}`);
  }
  const entry = { id: rock.id, author: rock.author, licence: 'CC0-1.0', source: rock.page, file: `${rock.id}.glb`, nearFile: `${rock.id}_near.glb`, tris: 0, nearTris: 0, error: 0, nearError: 0 };
  for (const lod of LODS) {
    const target = lod.tris * 3;
    let simplified = srcIdx;
    let err = 1;
    try {
      for (const e of [0.02, 0.05, 0.15, 0.4, 1]) {
        const [out, error] = MeshoptSimplifier.simplifyWithAttributes(srcIdx, pos, 3, colors, 3, [0.5, 0.5, 0.5], null, target, e);
        simplified = out;
        err = error;
        if (out.length <= target * 1.15) break;
      }
    } catch (e) {
      console.warn(rock.id, lod.suffix, 'attribute simplify failed', e.message);
      const [out, error] = MeshoptSimplifier.simplifySloppy(srcIdx, pos, 3, null, target, 1);
      simplified = out;
      err = error;
    }
    if (simplified.length > target * 1.35) {
      const [out, error] = MeshoptSimplifier.simplifySloppy(srcIdx, pos, 3, null, target, 1);
      simplified = out;
      err = error;
    }
    const used = new Map();
    const npos = [], ncol = [], nidx = [];
    for (const i of simplified) {
      let n = used.get(i);
      if (n == null) {
        n = used.size;
        used.set(i, n);
        npos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
        ncol.push(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
      }
      nidx.push(n);
    }
    const fitted = fitGround(new Float32Array(npos));
    const idx16 = new Uint16Array(nidx);
    const nrm = faceNormals(fitted, idx16);
    const file = `${rock.id}${lod.suffix}.glb`;
    await writeFile(path.join(OUT, file), glb({ pos: fitted, nrm, col: new Float32Array(ncol), idx: idx16 }));
    const tris = idx16.length / 3;
    if (lod.suffix === '_near') {
      entry.nearTris = tris;
      entry.nearError = +err.toFixed(4);
    } else {
      entry.tris = tris;
      entry.error = +err.toFixed(4);
    }
    console.log(file, 'tris', tris, 'verts', fitted.length / 3, 'error', err.toFixed(4));
  }
  manifest.push(entry);
}

await writeFile(path.join(OUT, 'sources.json'), JSON.stringify({ baked: '2026-12-13', nearTris: 2000, farTris: 320, rocks: manifest }, null, 2));
console.log('wrote', OUT);
