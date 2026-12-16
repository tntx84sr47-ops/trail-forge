/**
 * GFX-HEATHER art (three.js geometry, vertex colours; linear values like GFX-MARSH): a ling clump — a low, lumpy cushion
 * of woody heather about 1.4 m across and 0.4 m tall at scale 1, dark and woody underneath, dull olive-green on top —
 * in two dresses: in flower (the top speckled with mauve-purple spikes of bells) and out of flower (old brown-green
 * ling); and a bilberry bush (a looser mound of small bright-green leaves on green stems, 0.9 m across). One geometry
 * per variant, drawn instanced (render/heather.ts); the instance colour only spreads the brightness a little (and turns
 * the bilberry red-tinged on the exposed tops).
 */
import * as THREE from 'three';

const rnd = (i: number): number => {
  const s = Math.sin(i * 91.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
};

type RGB = readonly [number, number, number];
const mix = (a: RGB, b: RGB, t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Ling: the woody base, the green shoots, the bells in flower, and the old (unflowering) tops. */
export const LING = {
  wood: [0.07, 0.05, 0.035] as RGB,
  shoot: [0.08, 0.1, 0.045] as RGB,
  shootTop: [0.13, 0.15, 0.065] as RGB,
  bell: [0.22, 0.09, 0.2] as RGB,
  bellPale: [0.34, 0.16, 0.3] as RGB,
  old: [0.2, 0.15, 0.08] as RGB,
};
export const BILBERRY = {
  stem: [0.08, 0.13, 0.05] as RGB,
  leaf: [0.14, 0.26, 0.06] as RGB,
  leafTop: [0.22, 0.34, 0.08] as RGB,
};

interface Build { pos: number[]; col: number[]; idx: number[] }
const push = (b: Build, x: number, y: number, z: number, c: readonly number[]): number => {
  b.pos.push(x, y, z);
  b.col.push(c[0]!, c[1]!, c[2]!);
  return b.pos.length / 3 - 1;
};

/**
 * A lumpy cushion: a few overlapping low domes (an 8-sided fan each, two rings), the vertex colour by height (dark wood
 * at the skirt, `top` on the crown) with a little noise. `seed` varies the lobes.
 */
function cushion(b: Build, seed: number, lobes: number, span: number, h: number, low: RGB, top: RGB, jitter: number): void {
  const N = 8;
  for (let l = 0; l < lobes; l++) {
    const a = rnd(seed + l * 7) * Math.PI * 2;
    const off = l === 0 ? 0 : span * (0.35 + 0.25 * rnd(seed + l * 7 + 1));
    const cx = Math.cos(a) * off, cz = Math.sin(a) * off;
    const r = span * (l === 0 ? 0.62 : 0.42 + 0.18 * rnd(seed + l * 7 + 2));
    const hh = h * (l === 0 ? 1 : 0.6 + 0.35 * rnd(seed + l * 7 + 3));
    const shade = (y: number, k: number) => {
      const t = Math.min(1, Math.max(0, y / h));
      const c = mix(low, top, Math.pow(t, 0.7));
      const n = 1 + (rnd(seed * 31 + l * 13 + k) - 0.5) * 2 * jitter;
      return [c[0] * n, c[1] * n, c[2] * n];
    };
    const crown = push(b, cx, hh, cz, shade(hh, 0));
    const ring1: number[] = [], ring2: number[] = [];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2 + l;
      const wob = 0.85 + 0.3 * rnd(seed + l * 29 + i);
      const y1 = hh * (0.72 + 0.12 * rnd(seed + l * 37 + i));
      ring1.push(push(b, cx + Math.cos(t) * r * 0.6 * wob, y1, cz + Math.sin(t) * r * 0.6 * wob, shade(y1, i + 1)));
      ring2.push(push(b, cx + Math.cos(t) * r * wob, -0.04, cz + Math.sin(t) * r * wob, shade(0, i + 20)));
    }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      b.idx.push(crown, ring1[j]!, ring1[i]!);
      b.idx.push(ring1[i]!, ring1[j]!, ring2[j]!, ring1[i]!, ring2[j]!, ring2[i]!);
    }
  }
}

/** Tufts above the crown: thin upright blades (one quad each, drawn double-sided), each from `c0` at its foot to `c1` at its tip. */
function spikes(b: Build, seed: number, n: number, span: number, h: number, len: number, w: number, c0: RGB, c1: RGB, pale?: RGB): void {
  for (let k = 0; k < n; k++) {
    const a = rnd(seed + k * 5) * Math.PI * 2;
    const rr = span * 0.62 * Math.sqrt(rnd(seed + k * 5 + 1));
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    // the crown is lower toward the rim
    const y0 = h * (0.55 + 0.4 * (1 - rr / (span * 0.62)));
    const L = len * (0.7 + 0.6 * rnd(seed + k * 5 + 2));
    const lean = (rnd(seed + k * 5 + 3) - 0.5) * 0.5;
    const tip = pale && rnd(seed + k * 5 + 4) < 0.35 ? pale : c1;
    {
      const q = Math.PI / 2 + rnd(seed + k * 5 + 5) * 1.2;
      const dx = Math.cos(a + q) * w, dz = Math.sin(a + q) * w;
      const tx = x + Math.cos(a) * lean * L, tz = z + Math.sin(a) * lean * L;
      const i0 = push(b, x - dx, y0 - 0.03, z - dz, c0), i1 = push(b, x + dx, y0 - 0.03, z + dz, c0);
      const i2 = push(b, tx + dx * 0.6, y0 + L, tz + dz * 0.6, tip), i3 = push(b, tx - dx * 0.6, y0 + L, tz - dz * 0.6, tip);
      b.idx.push(i0, i1, i2, i0, i2, i3);
    }
  }
}

function geometry(b: Build): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Ling in flower: the green cushion and ~26 mauve spikes of bells standing out of it. */
export function heatherBloomGeometry(): THREE.BufferGeometry {
  const b: Build = { pos: [], col: [], idx: [] };
  // the crown itself is hazed mauve: the bells cover the tips of every shoot
  cushion(b, 11, 4, 0.75, 0.36, LING.wood, mix(LING.shootTop, LING.bell, 0.45), 0.12);
  spikes(b, 101, 40, 0.75, 0.36, 0.1, 0.05, mix(LING.shoot, LING.bell, 0.4), LING.bell, LING.bellPale);
  return geometry(b);
}

/** Ling out of flower: a browner, older cushion with dull shoots. */
export function heatherOldGeometry(): THREE.BufferGeometry {
  const b: Build = { pos: [], col: [], idx: [] };
  cushion(b, 23, 4, 0.72, 0.32, LING.wood, mix(LING.shootTop, LING.old, 0.55), 0.14);
  spikes(b, 203, 18, 0.72, 0.32, 0.09, 0.045, LING.wood, LING.old);
  return geometry(b);
}

/** Bilberry: a looser, brighter mound with leafy sprigs. */
export function bilberryGeometry(): THREE.BufferGeometry {
  const b: Build = { pos: [], col: [], idx: [] };
  cushion(b, 37, 3, 0.48, 0.3, BILBERRY.stem, BILBERRY.leafTop, 0.1);
  spikes(b, 307, 18, 0.48, 0.3, 0.12, 0.06, BILBERRY.stem, BILBERRY.leaf, BILBERRY.leafTop);
  return geometry(b);
}
