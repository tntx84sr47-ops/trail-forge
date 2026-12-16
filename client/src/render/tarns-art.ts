/**
 * GFX-TARNS art (per tarn, built once per world in world coordinates; vertex colours are linear values: keep them dark).
 * The water is GFX-PONDS' sky-mirroring water (pondWaterGeometry / pondWaterMaterial) with a tarn's colours: a deep
 * blue-black body and grey gravel in the shallows. tarnShoreGeometry: rows outward from the water — wet gravel just
 * under it, pale gravel at the edge, grey scree fading out over the ground (RGBA). tarnStonesGeometry: granite
 * boulders round the shore, more and bigger under the steep back wall, some half in the water, and the stony lip across
 * the outlet where the water spills out (θ = 0 in the tarn's frame).
 */
import * as THREE from 'three';
import { buf, done } from './burns-art.ts';
import { chunk } from './quarry-art.ts';
import { TARN, tarnShoreR, type Tarn } from './tarns-model.ts';
import { partAt } from './woodcraft-model.ts';

const rnd = (i: number): number => {
  const s = Math.sin(i * 47.3 + 13.9) * 43758.5453;
  return s - Math.floor(s);
};

const GRAVEL_WET = [0.05, 0.05, 0.047], GRAVEL = [0.12, 0.118, 0.11], SCREE = [0.1, 0.1, 0.097];
const GRANITE = [0.2, 0.198, 0.19], GRANITE_D = [0.12, 0.12, 0.118], LICHEN = [0.21, 0.205, 0.13], MOSS = [0.055, 0.075, 0.03];

/** A tarn's water colours (pondWaterMaterial's deep / shallow uniforms). */
export const TARN_DEEP = new THREE.Color(0x060d16);
export const TARN_SHALLOW = new THREE.Color(0x25261f);
/** The sky's share looking straight down: a deep tarn shows its dark body, the sky only toward grazing angles. */
export const TARN_REFL = 0.12;

/** The shore (world coordinates, RGBA): wet gravel under the edge, pale gravel at it, scree fading out over the ground. */
export function tarnShoreGeometry(t: Tarn, h: (x: number, z: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const n = TARN.rays * 2, S = TARN.shore;
  const rows: [number, number, number[], number][] = [[-0.5, -1, GRAVEL_WET, 1], [0.12, 0, GRAVEL, 1], [S * 0.45, 2, GRAVEL, 0.9], [S * 0.8, 2, SCREE, 0.55], [S * 1.3, 2, SCREE, 0]];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = tarnShoreR(t, a);
    for (const [dr, rule, c, al] of rows) {
      const rr = r + dr * (0.8 + 0.4 * rnd(i * 3 + rule)), w = partAt(t, Math.sin(a) * rr, Math.cos(a) * rr), g = h(w.x, w.z);
      const lift = al > 0.5 ? 0.22 : 0.1;
      const y = rule === -1 ? t.level - 0.08 : rule === 0 ? Math.max(t.level + 0.02, g + lift) : g + lift;
      pos.push(w.x, y, w.z);
      const v = 0.8 + 0.4 * rnd(i * 7 + rule * 5 + 3);
      col.push(c[0]! * v, c[1]! * v, c[2]! * v, al);
    }
  }
  const R = rows.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < R - 1; j++) {
    const a = i * R + j, b = ((i + 1) % n) * R + j;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Boulders round the shore (bigger and more where the ground behind rises steeply), a few out in the shallows, and the outlet's stony lip. */
export function tarnStonesGeometry(t: Tarn, h: (x: number, z: number) => number): THREE.BufferGeometry {
  const b = buf(), k0 = Math.round(t.tint * 1000);
  const n = Math.round(18 + t.r * 2.6);
  for (let i = 0; i < n; i++) {
    const a = rnd(k0 + i * 3) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.35) continue; // the lip has its own stones
    const r0 = tarnShoreR(t, a);
    const o = partAt(t, Math.sin(a) * (r0 + 6), Math.cos(a) * (r0 + 6));
    const steep = Math.max(0, Math.min(1, (h(o.x, o.z) - t.level) / 3)); // the back wall rises behind
    if (rnd(k0 + i * 29) > 0.35 + 0.65 * steep) continue; // fewer on the gentle side
    const s = (0.3 + 0.6 * rnd(k0 + i * 5 + 1) ** 2) * (0.9 + 1.4 * steep);
    const rr = r0 + (rnd(k0 + i * 7 + 2) - 0.4) * 2.4;
    const w = partAt(t, Math.sin(a) * rr, Math.cos(a) * rr);
    const y = Math.max(h(w.x, w.z), t.level - s * 0.45) + s * 0.12;
    const u = rnd(k0 + i * 11);
    chunk(b, [w.x, y, w.z], s, u < 0.25 ? LICHEN : u < 0.6 ? GRANITE : GRANITE_D, k0 + i);
    if (s > 0.8 && rnd(k0 + i * 31) < 0.3) chunk(b, [w.x, y + s * 0.5, w.z], s * 0.45, MOSS, k0 + i + 500); // a low mossy cap on some big ones
  }
  // the lip: a band of rounded stones across the outlet, the water slipping between them
  const lipR = tarnShoreR(t, 0), wide = Math.min(6, 1.5 + t.r * 0.35);
  for (let i = 0; i < 11; i++) {
    const lx = (i / 10 - 0.5) * wide, lz = lipR + (rnd(k0 + i * 17) - 0.5) * 0.9;
    const w = partAt(t, lx, lz);
    const s = 0.22 + 0.26 * rnd(k0 + i * 19);
    chunk(b, [w.x, Math.max(h(w.x, w.z), t.level - 0.1) + s * 0.1, w.z], s, rnd(k0 + i * 23) < 0.5 ? GRANITE : GRANITE_D, k0 + 100 + i);
  }
  return done(b);
}
