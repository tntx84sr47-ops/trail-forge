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
