/**
 * GFX-STEPPE art: a feather-grass clump. A tuft of thin stems at the root, arching outward, each carrying a long silvery
 * plume on its upper half (the awns of Stipa catch the light). Vertex colours are LINEAR (three converts them): dark
 * straw at the root, dry green-straw stems, pale silver plumes. Local y runs 0..~0.95 m; the shader in steppe.ts bends
 * by y (the root stays put).
 */
import * as THREE from 'three';

const rnd = (i: number): number => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** One clump: `blades` arched stems of SEG segments, plus a short dense base tuft. */
export function clumpGeometry(blades = 14, SEG = 4, tuft = 6): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const root = [0.05, 0.045, 0.018], stem = [0.25, 0.235, 0.1], plume = [0.5, 0.48, 0.37];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + rnd(b * 3 + 1) * 0.7;
    const H = 0.65 + 0.35 * rnd(b * 3 + 2);
    const arch = 0.35 + 0.3 * rnd(b * 3 + 3);
    const r0 = 0.03 + 0.05 * rnd(b * 5 + 7);
    const ox = Math.cos(a), oz = Math.sin(a);
    // the blade's width runs across its arch
    const wx = -oz, wz = ox;
    const base = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      // the long awns droop: out and over, the tip a little lower than the bend
      const r = r0 + arch * H * Math.pow(t, 1.5);
      const y = H * (t - 0.32 * t * t * t);
      // the plume is wide and feathery on the top half, the stem a thin straw below
      const w = t < 0.45 ? 0.006 : 0.006 + 0.013 * Math.sin(((t - 0.45) / 0.55) * Math.PI * 0.9);
      const c = t < 0.15 ? root.map((v, k) => v + (stem[k]! - v) * (t / 0.15)) : t < 0.45 ? stem : stem.map((v, k) => v + (plume[k]! - v) * Math.min(1, (t - 0.45) / 0.2));
      const k = 0.85 + 0.3 * rnd(b * 11 + 5);
      for (const s of [-1, 1]) {
        pos.push(ox * r + wx * w * s, y, oz * r + wz * w * s);
        col.push(c[0]! * k, c[1]! * k, c[2]! * k);
      }
      if (i > 0) {
        const p = base + (i - 1) * 2, q = base + i * 2;
        idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  }
  // the base tuft: a few short dark-straw leaves round the root
  for (let b = 0; b < tuft; b++) {
    const a = (b / tuft) * Math.PI * 2 + 0.4;
    const ox = Math.cos(a), oz = Math.sin(a), wx = -oz, wz = ox;
    const base = pos.length / 3;
    const H = 0.22 + 0.08 * rnd(b + 40);
    for (const [r, y, w] of [[0.02, 0, 0.03], [0.12, H * 0.6, 0.022], [0.2, H, 0.004]] as const) {
      for (const s of [-1, 1]) {
        pos.push(ox * r + wx * w * s, y, oz * r + wz * w * s);
        col.push(stem[0]! * 0.75, stem[1]! * 0.8, stem[2]! * 0.7);
      }
    }
    for (let i = 1; i < 3; i++) {
      const p = base + (i - 1) * 2, q = base + i * 2;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // grass lit from above reads better than the thin quads' own normals: bend them all toward up
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    const v = new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(0.35).add(new THREE.Vector3(0, 1, 0)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Instance tint: greener stems to dry straw. */
export function clumpTint(tint: number, out: THREE.Color): THREE.Color {
  return out.setRGB(0.92 + 0.16 * tint, 0.95 + 0.08 * tint, 1.05 - 0.2 * tint);
}

// ---- S2 art (linear vertex colours) ----

/** Append a lumpy blob (an icosahedron pushed about by noise) to pos/col; `paint` gives each vertex its colour. */
function blob(pos: number[], col: number[], cx: number, cy: number, cz: number, rx: number, ry: number, seed: number, paint: (x: number, y: number, z: number, i: number) => readonly number[]): void {
  const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // the same corner gets the same push on every face it belongs to
    const n = 1 + 0.22 * (rnd(Math.round(x * 7) * 13 + Math.round(y * 7) * 7 + Math.round(z * 7) * 3 + seed * 31) - 0.5);
    const X = cx + x * rx * n, Y = cy + Math.max(-0.35, y) * ry * n, Z = cz + z * rx * n;
    pos.push(X, Y, Z);
    const c = paint(X, Y, Z, i);
    col.push(c[0]!, c[1]!, c[2]!);
  }
  g.dispose();
}

function finish(pos: number[], col: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Wormwood: a low silvery dwarf shrub of many fine upright sprigs, ~0.45 m (drawn with the grass, so it sways too). */
export function wormwoodGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const base = [0.07, 0.075, 0.05], silver = [0.36, 0.4, 0.31];
  const N = 18, SEG = 3;
  for (let b = 0; b < N; b++) {
    const a = b * 2.39996 + rnd(b + 70) * 0.5;
    const H = 0.3 + 0.22 * rnd(b + 80);
    const out = 0.1 + 0.22 * rnd(b + 90);
    const ox = Math.cos(a), oz = Math.sin(a), wx = -oz, wz = ox;
    const s0 = pos.length / 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const r = out * Math.sqrt(t) + 0.02, y = H * t;
      // feathery sprigs: widest in the middle, a fine point at the top
      const w = 0.012 + 0.03 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
      const c = base.map((v, k) => v + (silver[k]! - v) * Math.min(1, t * 1.6));
      for (const sd of [-1, 1]) {
        pos.push(ox * r + wx * w * sd, y, oz * r + wz * w * sd);
        col.push(c[0]!, c[1]!, c[2]!);
      }
      if (i > 0) {
        const p = s0 + (i - 1) * 2, q = s0 + i * 2;
        idx.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    const v = new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(0.35).add(new THREE.Vector3(0, 1, 0)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** A ground-squirrel mound: a low dome of fresh sandy spoil with a dark burrow mouth on its downhill side (+z). */
export function moundGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const soil = [0.3, 0.2, 0.1], dark = [0.012, 0.009, 0.006];
  const R = 5, S = 16, rad = [0, 0.2, 0.42, 0.75, 1.05, 1.35];
  for (let r = 0; r <= R; r++) for (let s = 0; s < S; s++) {
    const a = (s / S) * Math.PI * 2, d = rad[r]!;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 1.1;
    const y = 0.42 * Math.max(0, 1 - (d / 1.35) ** 2) - (r === R ? 0.08 : 0);
    pos.push(x, y, z);
    // the burrow mouth: dark on the dome's +z flank; fresh spoil is paler toward the top
    const hole = Math.hypot(x, z - 0.38) < 0.27 ? 1 : 0;
    const k = 0.8 + 0.35 * (1 - d / 1.35) + 0.12 * rnd(r * 31 + s);
    const c = hole ? dark : soil.map((v) => v * k);
    col.push(c[0]!, c[1]!, c[2]!);
  }
  for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) {
    const a = r * S + s, b = r * S + ((s + 1) % S), c = a + S, d = b + S;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A thorn bush (blackthorn / hawthorn): a dense dark lumpy crown on a short dark stem, berries speckled through it. */
export function bushGeometry(): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const leaf = [0.055, 0.08, 0.028], berry = [0.3, 0.02, 0.02];
  // the stem
  blob(pos, col, 0, 0.25, 0, 0.09, 0.35, 77, () => [0.04, 0.03, 0.02]);
  for (let k = 0; k < 5; k++) {
    const a = k * 2.3, r = k === 0 ? 0 : 0.45;
    blob(pos, col, Math.cos(a) * r, (k === 0 ? 1.05 : 0.6) + 0.25 * rnd(k + 20), Math.sin(a) * r, 0.62 + 0.15 * rnd(k + 30), 0.6 + 0.12 * rnd(k + 40), k + 50, (_x, y, _z, i) => {
      if (rnd(i * 7 + k * 101) < 0.05) return berry;
      const t = Math.min(1, Math.max(0, (y - 0.5) / 1));
      return leaf.map((v) => v * (0.6 + 0.7 * t));
    });
  }
  return finish(pos, col);
}

/** Instance tints of the S2 things. */
export function extraTint(kind: 'wormwood' | 'mound' | 'bush', tint: number, out: THREE.Color): THREE.Color {
  if (kind === 'bush') return out.setRGB(0.85 + 0.3 * tint, 0.9 + 0.2 * tint, 0.9);
  if (kind === 'mound') return out.setRGB(0.9 + 0.2 * tint, 0.9 + 0.15 * tint, 0.9 + 0.1 * tint);
  return out.setRGB(0.9 + 0.15 * tint, 0.95 + 0.1 * tint, 0.95 + 0.15 * tint);
}
