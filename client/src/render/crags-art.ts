/**
 * GFX-CRAGS art: a unit rock slab (half-extents ~1), faceted, with the bedding layers of sedimentary rock as bands of
 * slightly different greys, crusts of lichen (sage and rust) on the up-facing faces, and a darker soil-stained foot.
 * Two variants (a blocky ledge and a rounded knuckle) so neighbouring slabs differ. Vertex colours only, no texture.
 */
import * as THREE from 'three';

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Rock slab variant 0 (ledge: flat top, steep faces) or 1 (knuckle: rounded). */
export function rockGeometry(variant: 0 | 1): THREE.BufferGeometry {
  const base = variant === 0 ? new THREE.BoxGeometry(2, 2, 2, 4, 4, 4) : new THREE.IcosahedronGeometry(1.05, 1);
  // weld so the noise moves shared corners together, then break the shape
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const g0 = mergeClose(base);
  const p = g0.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (variant === 0) {
      // knock the corners off and roughen the faces
      const len = Math.hypot(x, y, z);
      const k = 1 - 0.18 * Math.max(0, len - 1.2);
      x *= k; y *= k; z *= k;
      // a flat-ish top: the top layer is a bedding plane
      if (y > 0.6) y = 0.75 + (y - 0.6) * 0.3;
    }
    const n = hash(Math.round(x * 5), Math.round(y * 5), Math.round(z * 5)) - 0.5;
    const m = hash(Math.round(x * 2.3) + 7, Math.round(y * 2.3), Math.round(z * 2.3)) - 0.5;
    p.setXYZ(i, x * (1 + n * 0.26 + m * 0.18), y * (1 + n * 0.14) + m * 0.12, z * (1 + n * 0.26 - m * 0.14));
  }
  const g = g0.toNonIndexed();
  g.computeVertexNormals();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const light = new THREE.Color(0xaba8a0), dark = new THREE.Color(0x85827b), buff = new THREE.Color(0x9c968a);
  const lichenSage = new THREE.Color(0xa3a590), lichenRust = new THREE.Color(0xa88a62), soil = new THREE.Color(0x4a4236);
  for (let f = 0; f < pos.count; f += 3) {
    // one colour per face (flat facets), from the face centre
    const cx = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3;
    const cy = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
    const cz = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3;
    const ny = (nor.getY(f) + nor.getY(f + 1) + nor.getY(f + 2)) / 3;
    // bedding layers: bands along y
    const band = Math.floor((cy + 2) * 3.2) % 3;
    c.copy(band === 0 ? light : band === 1 ? dark : buff);
    c.multiplyScalar(0.86 + 0.24 * hash(cx * 3, cy * 3, cz * 3));
    // lichen on faces that look up (rain and light), in patches
    const h = hash(Math.floor(cx * 2.5), Math.floor(cy * 2.5), Math.floor(cz * 2.5));
    if (ny > 0.35 && h > 0.72) c.lerp(h > 0.93 ? lichenRust : lichenSage, 0.45);
    // the foot is stained by the soil it stands in
    if (cy < -0.35) c.lerp(soil, Math.min(0.6, (-0.35 - cy) * 1.2));
    for (let k = 0; k < 3; k++) c.toArray(col, (f + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Indexed copy with coincident vertices merged (three's mergeVertices needs the helper module; this is enough here). */
function mergeClose(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = src.getAttribute('position') as THREE.BufferAttribute;
  const idx = src.getIndex();
  const map = new Map<string, number>();
  const out: number[] = [];
  const remap: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let j = map.get(k);
    if (j === undefined) { j = out.length / 3; map.set(k, j); out.push(p.getX(i), p.getY(i), p.getZ(i)); }
    remap.push(j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(out), 3));
  const tri: number[] = [];
  if (idx) for (let i = 0; i < idx.count; i++) tri.push(remap[idx.getX(i)]!);
  else for (let i = 0; i < p.count; i++) tri.push(remap[i]!);
  g.setIndex(tri);
  return g;
}

/** Per-slab tint: a little lighter or warmer per crag, so two crags never look cloned. */
export function rockTint(t: number, out: THREE.Color): THREE.Color {
  // not t itself: t also picks the variant (crags.ts), and the knuckles must not all be the light ones
  const w = (t * 7.137) % 1;
  const v = 0.8 + 0.22 * w;
  return out.setRGB(v * (1 + (w - 0.5) * 0.05), v, v * (1 - (w - 0.5) * 0.03));
}

/**
 * C2: the scree apron under a crag: a unit disc (radius 1 in x and z, the fall line along +z) of grey gravel whose
 * alpha fades out at the rim, thicker (more opaque, coarser grey) at the crag end; laid on the slope plane.
 */
export function apronGeometry(): THREE.BufferGeometry {
  const rings = 6, seg = 24;
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const g0 = new THREE.Color(0x8e8a82), g1 = new THREE.Color(0x6f6c66), g2 = new THREE.Color(0xa7a296);
  const c = new THREE.Color();
  pos.push(0, 0, 0);
  c.copy(g0);
  col.push(c.r, c.g, c.b, 0.85);
  for (let r = 1; r <= rings; r++) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const wob = 1 + 0.12 * Math.sin(a * 3 + r) + 0.08 * Math.sin(a * 7);
      const rr = (r / rings) * wob;
      const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
      pos.push(x, 0, z);
      // nearly one grey: per-vertex contrast in a fan reads as spokes
      const h = hash(i, r, 3);
      c.copy(g0).lerp(h < 0.5 ? g1 : g2, 0.12 + 0.1 * Math.abs(h - 0.5));
      // the crag end (−z) is denser, the toe fades
      const fade = Math.max(0, 1 - (r / rings) ** 2.2) * (0.75 + 0.25 * Math.max(0, -z));
      col.push(c.r, c.g, c.b, Math.min(0.9, fade));
    }
  }
  for (let i = 0; i < seg; i++) idx.push(0, 1 + i, 1 + ((i + 1) % seg));
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * seg, a1 = 1 + r * seg;
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg;
      idx.push(a0 + i, a1 + i, a1 + j, a0 + i, a1 + j, a0 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
