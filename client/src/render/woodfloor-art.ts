/**
 * GFX-WOODFLOOR art: one small low-poly geometry per kind of forest-floor thing, origin on the ground, vertex-coloured
 * (litter also carries alpha: a soft edge that fades into the grass). Drawn instanced (render/woodfloor.ts), so the
 * instance colour tints them: needle or leaf litter, a little brightness spread for the rest.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FloorKind } from './woodfloor-model.ts';

let seedN = 7;
const rnd = (): number => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };

/** Colour (and alpha 1) on every vertex; uv dropped; non-indexed. */
function painted(g: THREE.BufferGeometry, hex: number, jitter = 0.08): THREE.BufferGeometry {
  const g2 = g.index ? g.toNonIndexed() : g;
  if (g2 !== g) g.dispose();
  const n = g2.attributes.position!.count;
  const c = new THREE.Color(hex);
  const k = 1 + (rnd() - 0.5) * 2 * jitter;
  const col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) col.set([c.r * k, c.g * k, c.b * k, 1], i * 4);
  g2.setAttribute('color', new THREE.BufferAttribute(col, 4));
  for (const key of Object.keys(g2.attributes)) if (key !== 'position' && key !== 'normal' && key !== 'color') g2.deleteAttribute(key);
  return g2;
}
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.BufferGeometry =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
const cyl = (r0: number, r1: number, h: number, hex: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, seg = 6) =>
  at(painted(new THREE.CylinderGeometry(r1, r0, h, seg), hex), x, y, z, rx, ry, rz);
const merge = (gs: THREE.BufferGeometry[]): THREE.BufferGeometry => { const m = mergeGeometries(gs, false)!; for (const g of gs) g.dispose(); m.computeBoundingSphere(); return m; };

function lump(r: number, squash: number, hex: number, topHex: number | null, x: number, y: number, z: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const k = 0.82 + 0.36 * rnd();
    p.setXYZ(i, p.getX(i) * k * 1.1, p.getY(i) * k * squash, p.getZ(i) * k);
  }
  const g2 = painted(g, hex, 0.06);
  g2.computeVertexNormals();
  if (topHex !== null) {
    const col = g2.attributes.color!, nrm = g2.attributes.normal!;
    const t = new THREE.Color(topHex);
    for (let i = 0; i < col.count; i++) if (nrm.getY(i) > 0.35) col.setXYZ(i, t.r, t.g, t.b);
  }
  return at(g2, x, y, z, 0, rnd() * 6.28, 0);
}

/**
 * A litter patch: an irregular fan of radius ~1.6 m lying 2 cm above the ground, mottled (needles / leaves read as
 * light and dark flecks), opaque in the middle and fading to nothing at the rim so it melts into the grass. White-ish:
 * the instance colour gives needle rust or leaf brown.
 */
function litter(): THREE.BufferGeometry {
  const rim = 18, rings = 3;
  const pos: number[] = [], col: number[] = [];
  const radius: number[] = [];
  for (let k = 0; k < rim; k++) radius.push(1.6 * (0.7 + 0.5 * rnd()));
  const vtx = (ring: number, k: number): [number, number, number, number, number] => {
    if (ring === 0) return [0, 0.02, 0, 0.9, 0.9];
    const a = (k / rim) * Math.PI * 2;
    const r = radius[k % rim]! * (ring / rings) * (ring < rings ? 0.9 + 0.2 * rnd() : 1);
    const alpha = ring < rings - 1 ? 0.85 : ring < rings ? 0.55 : 0;
    return [Math.cos(a) * r, 0.02 + (ring < rings ? 0.01 * rnd() : 0), Math.sin(a) * r, alpha, 0.72 + 0.4 * rnd()];
  };
  // vertices per ring are generated once so neighbouring triangles share them (no cracks)
  const grid: [number, number, number, number, number][][] = [];
  for (let ring = 0; ring <= rings; ring++) {
    grid.push([]);
    for (let k = 0; k < rim; k++) grid[ring]!.push(ring === 0 ? vtx(0, 0) : vtx(ring, k));
  }
  const push = (v: [number, number, number, number, number]) => { pos.push(v[0], v[1], v[2]); col.push(v[4], v[4], v[4], v[3]); };
  for (let ring = 0; ring < rings; ring++) {
    for (let k = 0; k < rim; k++) {
      const k1 = (k + 1) % rim;
      const a0 = grid[ring]![k]!, a1 = grid[ring]![k1]!, b0 = grid[ring + 1]![k]!, b1 = grid[ring + 1]![k1]!;
      // winding: counter-clockwise seen from above
      if (ring === 0) { push(a0); push(b1); push(b0); continue; }
      push(a0); push(b1); push(b0);
      push(a0); push(a1); push(b1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** A fern frond: a strip rising then arching over, alternate wide / narrow (the pinnae), dark base, pale tip. */
function frond(len: number, yaw: number, lift: number): THREE.BufferGeometry {
  const seg = 6;
  const pos: number[] = [], col: number[] = [];
  const a = new THREE.Color(0x355f1e), b = new THREE.Color(0x7aa244);
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    pts.push(new THREE.Vector3(0, Math.sin(t * Math.PI * 0.85) * len * lift, t * len));
  }
  for (let i = 0; i < seg; i++) {
    const p0 = pts[i]!, p1 = pts[i + 1]!;
    const w0 = (i % 2 ? 0.07 : 0.16) * (1 - i / seg) + 0.02, w1 = ((i + 1) % 2 ? 0.07 : 0.16) * (1 - (i + 1) / seg) + 0.02;
    const c0 = a.clone().lerp(b, i / seg), c1 = a.clone().lerp(b, (i + 1) / seg);
    const quad = [[-w0, p0, c0], [w0, p0, c0], [w1, p1, c1], [-w0, p0, c0], [w1, p1, c1], [-w1, p1, c1]] as const;
    for (const [dx, p, c] of quad) { pos.push(dx, p.y, p.z); col.push(c.r, c.g, c.b, 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.computeVertexNormals();
  return g.rotateY(yaw);
}

function fern(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const n = 9;
  for (let i = 0; i < n; i++) gs.push(frond(0.75 + rnd() * 0.35, (i / n) * Math.PI * 2 + rnd() * 0.4, 0.55 + rnd() * 0.3));
  return merge(gs);
}

/** An old sawn stump: grey weathered sides, a paler cut top with a darker heart, root flares, moss on the shady side. */
function stump(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  gs.push(cyl(0.3, 0.26, 0.42, 0x5f5040, 0, 0.21, 0, 0, 0, 0, 9));
  gs.push(cyl(0.255, 0.255, 0.02, 0xa08a66, 0, 0.42, 0, 0, 0, 0, 9));
  gs.push(cyl(0.12, 0.12, 0.025, 0x6e5a40, 0, 0.425, 0, 0, 0, 0, 7));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rnd() * 0.5;
    gs.push(cyl(0.09, 0.03, 0.55, 0x584a3a, Math.sin(a) * 0.33, 0.06, Math.cos(a) * 0.33, Math.cos(a) * 1.25, 0, -Math.sin(a) * 1.25, 5));
  }
  gs.push(lump(0.2, 0.5, 0x4f6a2c, 0x6a8a3a, 0.22, 0.14, -0.1));
  return merge(gs);
}

/** A fallen branch lying along x, two side twigs, a bit of bark gone grey. */
function branch(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  gs.push(cyl(0.07, 0.035, 2.3, 0x5a4634, 0, 0.06, 0, 0, 0, Math.PI / 2, 6));
  gs.push(at(cyl(0.03, 0.012, 0.8, 0x6a5844, 0, 0, 0, 0, 0, Math.PI / 2, 4), 0.55, 0.06, 0.25, 0, -0.7, 0));
  gs.push(at(cyl(0.025, 0.01, 0.6, 0x6a5844, 0, 0, 0, 0, 0, Math.PI / 2, 4), -0.5, 0.06, -0.2, 0, 0.8, 0));
  gs.push(lump(0.08, 0.5, 0x4f6a2c, null, -0.6, 0.08, 0.02));
  return merge(gs);
}

/** A cluster of toadstools: two red fly agarics with white flecks, two small brown ones. */
function toadstools(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  const cap = (r: number, h: number, hex: number, x: number, z: number, spots: boolean) => {
    gs.push(cyl(r * 0.28, r * 0.24, h, 0xe9e4d6, x, h / 2, z, 0, 0, 0, 6));
    const g = new THREE.SphereGeometry(r, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(1, 0.6, 1);
    gs.push(at(painted(g, hex, 0.05), x, h, z));
    if (spots) for (let k = 0; k < 6; k++) {
      const a = rnd() * 6.28, e = 0.25 + rnd() * 0.9;
      gs.push(at(painted(new THREE.BoxGeometry(r * 0.16, r * 0.08, r * 0.16), 0xf4f0e6), x + Math.cos(e) * Math.sin(a) * r * 0.95, h + Math.sin(e) * r * 0.6, z + Math.cos(e) * Math.cos(a) * r * 0.95));
    }
  };
  cap(0.11, 0.16, 0xc0281c, 0, 0, true);
  cap(0.08, 0.11, 0xb8301e, 0.16, 0.09, true);
  cap(0.05, 0.06, 0x8a6a42, -0.12, 0.1, false);
  cap(0.045, 0.05, 0x9a7a4c, -0.05, -0.14, false);
  return merge(gs);
}

/** A few fallen pine cones. */
function cones(): THREE.BufferGeometry {
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = rnd() * 6.28, r = rnd() * 0.45;
    const g = painted(new THREE.ConeGeometry(0.035, 0.11, 6), i % 2 ? 0x6b4a2c : 0x7d5a36);
    gs.push(at(g, Math.sin(a) * r, 0.035, Math.cos(a) * r, Math.PI / 2, rnd() * 6.28, 0));
  }
  return merge(gs);
}

/** A half-sunk stone with moss on top. */
function stone(): THREE.BufferGeometry {
  return merge([lump(0.42, 0.55, 0x7d786e, 0x5a7432, 0, 0.08, 0), lump(0.2, 0.6, 0x8a857a, 0x5a7432, 0.42, 0.02, 0.18)]);
}

/** Geometry per kind (built once). */
export function floorGeometry(kind: FloorKind): THREE.BufferGeometry {
  seedN = 7 + kind.length * 131;
  switch (kind) {
    case 'litter': return litter();
    case 'fern': return fern();
    case 'stump': return stump();
    case 'branch': return branch();
    case 'toadstool': return toadstools();
    case 'cones': return cones();
    case 'stone': return stone();
  }
}

/** Instance colours: needle litter rusty brown, leaf litter ochre-brown; the rest a brightness spread around white. */
export function floorTint(kind: FloorKind, needles: boolean, t: number, out: THREE.Color, rust = false): THREE.Color {
  if (kind === 'litter') {
    // muted: litter is dull brown under the canopy shade, never orange
    const a = needles ? new THREE.Color(0x6b5236) : new THREE.Color(0x6e5e3a);
    const b = needles ? new THREE.Color(0x524030) : new THREE.Color(0x585032);
    return out.copy(a).lerp(b, t);
  }
  const k = 0.85 + 0.3 * t;
  // the Ridge bracken: green fronds × this = olive to russet
  if (kind === 'fern' && rust) return out.setRGB(1.35 * k, 0.86 * k, 0.42 * k);
  return out.setRGB(k, k, k);
}
