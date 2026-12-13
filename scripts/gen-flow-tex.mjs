/**
 * GX-FLOW3 — bake CC0 procedural water textures (no third-party samples).
 * Outputs:
 *   client/public/assets/fx/tf_caustic_256.png  — tiling caustic
 *   client/public/assets/fx/tf_foam_4x4.png      — 4×4 foam flipbook
 */
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'client/public/assets/fx');
mkdirSync(outDir, { recursive: true });

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function noise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y) {
  let a = 0;
  let w = 0.5;
  let f = 1;
  for (let i = 0; i < 4; i++) {
    a += w * noise(x * f, y * f);
    f *= 2.03;
    w *= 0.5;
  }
  return a;
}

/** Voronoi-edge caustics: bright ridges where cells meet. */
function causticAt(u, v) {
  const sx = u * 6;
  const sy = v * 6;
  let md = 9;
  let md2 = 9;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = ix + i + hash2(ix + i, iy + j);
      const cy = iy + j + hash2(ix + i + 19.1, iy + j + 7.3);
      const d = Math.hypot(sx - cx, sy - cy);
      if (d < md) {
        md2 = md;
        md = d;
      } else if (d < md2) md2 = d;
    }
  }
  const edge = Math.max(0, md2 - md);
  const wave = 0.55 + 0.45 * Math.sin((u + v) * Math.PI * 4 + fbm(u * 3, v * 3) * 6);
  const c = Math.pow(Math.min(1, edge * 4.2) * wave, 1.35);
  return Math.min(255, Math.round(c * 255));
}

async function writeCaustic() {
  const n = 256;
  const rgba = Buffer.alloc(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = x / n;
      const v = y / n;
      const c = causticAt(u, v);
      const o = (y * n + x) * 4;
      rgba[o] = c;
      rgba[o + 1] = Math.min(255, c + 12);
      rgba[o + 2] = Math.min(255, c + 28);
      rgba[o + 3] = 255;
    }
  }
  const path = join(outDir, 'tf_caustic_256.png');
  await sharp(rgba, { raw: { width: n, height: n, channels: 4 } }).png().toFile(path);
  console.log('wrote', path);
}

/** Soft foam blobs per cell of a 4×4 flipbook. */
async function writeFoam() {
  const cell = 64;
  const cols = 4;
  const rows = 4;
  const w = cell * cols;
  const h = cell * rows;
  const rgba = Buffer.alloc(w * h * 4);
  for (let fy = 0; fy < rows; fy++) {
    for (let fx = 0; fx < cols; fx++) {
      const seed = fx + fy * 17.3;
      for (let y = 0; y < cell; y++) {
        for (let x = 0; x < cell; x++) {
          const u = (x + 0.5) / cell;
          const v = (y + 0.5) / cell;
          const dx = u - 0.5;
          const dy = v - 0.5;
          const r = Math.hypot(dx, dy);
          const n = fbm(u * 4 + seed, v * 4 + seed * 0.7);
          const streak = Math.pow(Math.max(0, 1 - Math.abs(dx) * 2.4), 2.2) * (0.45 + 0.55 * n);
          const blob = Math.pow(Math.max(0, 1 - r * 1.7), 1.6) * (0.35 + 0.65 * n);
          const a = Math.min(1, streak * 0.85 + blob * 0.9) * (0.55 + 0.45 * ((fx + fy) % 3) / 2);
          const o = ((fy * cell + y) * w + (fx * cell + x)) * 4;
          const lum = 210 + Math.round(n * 40);
          rgba[o] = lum;
          rgba[o + 1] = Math.min(255, lum + 8);
          rgba[o + 2] = Math.min(255, lum + 14);
          rgba[o + 3] = Math.round(a * 255);
        }
      }
    }
  }
  const path = join(outDir, 'tf_foam_4x4.png');
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toFile(path);
  console.log('wrote', path);
}

await writeCaustic();
await writeFoam();
