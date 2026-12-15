/**
 * GFX-RIVERBANKS art: low-poly, vertex-coloured geometries (origin at the water line / on the ground), drawn instanced
 * by render/riverbanks.ts: a river boulder (wet and dark with a green algae band below the water line, paler and dry
 * above), the foam quad (collar + wake, coloured by its shader) and a gravel bar (soft-edged shingle with pebbles).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

let seedN = 11;
const rnd = (): number => { seedN = (seedN * 16807) % 2147483647; return (seedN - 1) / 2147483646; };

/** A unit boulder (radius 1): squashed, lumpy; local y = 0 is the water line (the part below is wet and darker). */
export function boulderGeometry(): THREE.BufferGeometry {
  seedN = 11;
  const g0 = new THREE.IcosahedronGeometry(1, 1);
  const p = g0.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const k = 0.85 + 0.3 * rnd();
    p.setXYZ(i, p.getX(i) * k * 1.15, p.getY(i) * k * 0.72, p.getZ(i) * k);
  }
  const g = g0.toNonIndexed();
  g0.dispose();
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const pos = g.attributes.position!, nrm = g.attributes.normal!;
  const col = new Float32Array(pos.count * 3);
  const dry = new THREE.Color(0x6e6a62), wet = new THREE.Color(0x3a3a36), algae = new THREE.Color(0x34482a), lichen = new THREE.Color(0x8f8c6a);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < -0.05) c.copy(algae).lerp(wet, Math.min(1, -y * 2));
    else if (y < 0.12) c.copy(wet).lerp(dry, y / 0.12); // the wet rim just above the water
    else c.copy(nrm.getY(i) > 0.75 && rnd() < 0.3 ? lichen : dry);
    const k = 0.92 + 0.16 * rnd();
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * The foam quad in the boulder's frame (units of its radius): x across, z downstream, lying on the water. It reaches
 * from 1.6 upstream (the pressure wave) to 7 downstream (the wake); the shader draws the collar and the streaks.
 */
export function foamGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(3.4, 8.6, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0.03, 2.7);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  return g;
}

/**
 * A gravel bar of unit width (1 m across, 3 m along local z): an irregular soft-edged shingle disc with grey and ochre
 * mottling, and small pebbles on it. Scaled uniformly by the bar's width.
 */
export function barGeometry(): THREE.BufferGeometry {
  seedN = 29;
  const rim = 20;
  const pos: number[] = [], col: number[] = [];
  const pal = [0xb4aea2, 0x9a9488, 0xc4b89c, 0x86807a, 0xbcae90].map((h) => new THREE.Color(h));
  const rad: number[] = [];
  for (let k = 0; k < rim; k++) rad.push(0.85 + 0.3 * rnd());
  const ring = (r: number, k: number): [number, number] => {
    const a = (k / rim) * Math.PI * 2;
    return [Math.cos(a) * 0.5 * r * rad[k % rim]!, Math.sin(a) * 1.5 * r * rad[k % rim]!];
  };
  const v = (x: number, z: number, alpha: number) => {
    const c = pal[Math.floor(rnd() * pal.length)]!;
    pos.push(x, 0.025, z);
    col.push(c.r, c.g, c.b, alpha);
  };
  for (let k = 0; k < rim; k++) {
    const k1 = (k + 1) % rim;
    const [ax, az] = ring(0.7, k), [bx, bz] = ring(0.7, k1), [cx, cz] = ring(1, k), [dx, dz] = ring(1, k1);
    v(0, 0, 1); v(bx, bz, 1); v(ax, az, 1);
    v(ax, az, 1); v(dx, dz, 0); v(cx, cz, 0);
    v(ax, az, 1); v(bx, bz, 1); v(dx, dz, 0);
  }
  const disc = new THREE.BufferGeometry();
  disc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  disc.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  disc.computeVertexNormals();
  // pebbles: small squashed stones inside the inner ellipse
  const gs: THREE.BufferGeometry[] = [disc];
  for (let i = 0; i < 44; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.7;
    const s = 0.04 + rnd() * 0.07;
    const q0 = new THREE.IcosahedronGeometry(s, 0);
    q0.scale(1.3, 0.55, 1);
    const q = q0.toNonIndexed();
    q0.dispose();
    q.deleteAttribute('uv');
    q.computeVertexNormals();
    const c = pal[Math.floor(rnd() * pal.length)]!;
    const k = 0.85 + 0.3 * rnd();
    const cc = new Float32Array(q.attributes.position!.count * 4);
    for (let j = 0; j < q.attributes.position!.count; j++) cc.set([c.r * k, c.g * k, c.b * k, 1], j * 4);
    q.setAttribute('color', new THREE.BufferAttribute(cc, 4));
    q.rotateY(rnd() * 6.28);
    q.translate(Math.cos(a) * 0.5 * r, 0.03, Math.sin(a) * 1.5 * r);
    gs.push(q);
  }
  const m = mergeGeometries(gs, false)!;
  for (const g of gs) g.dispose();
  return m;
}

// ---- R2: the banks ----

function colored(g0: THREE.BufferGeometry, hex: number, jitter = 0.1): THREE.BufferGeometry {
  const g = g0.index ? g0.toNonIndexed() : g0;
  if (g !== g0) g0.dispose();
  if (g.attributes.uv) g.deleteAttribute('uv');
  const n = g.attributes.position!.count;
  const c = new THREE.Color(hex);
  const k = 1 + (rnd() - 0.5) * 2 * jitter;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r * k, c.g * k, c.b * k], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
const mergeAll = (gs: THREE.BufferGeometry[]): THREE.BufferGeometry => { const m = mergeGeometries(gs, false)!; for (const g of gs) g.dispose(); m.computeVertexNormals(); return m; };

/** A clump of rushes and sedge: tall thin blades, a few leaning, three brown bulrush heads on stalks. */
export function rushGeometry(): THREE.BufferGeometry {
  seedN = 41;
  const gs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.22;
    const h = 0.8 + rnd() * 0.6;
    const lean = rnd() * 0.35;
    const blade = colored(new THREE.ConeGeometry(0.025, h, 3), rnd() < 0.7 ? 0x4a6a2c : 0x6a7a38);
    blade.translate(0, h / 2, 0);
    blade.rotateZ(lean * Math.cos(a));
    blade.rotateX(lean * Math.sin(a));
    blade.translate(Math.cos(a) * r, 0, Math.sin(a) * r);
    gs.push(blade);
  }
  for (let i = 0; i < 3; i++) {
    const a = rnd() * Math.PI * 2, r = rnd() * 0.15, h = 1.2 + rnd() * 0.35;
    const stalk = colored(new THREE.CylinderGeometry(0.008, 0.012, h, 3), 0x5a7032);
    stalk.translate(Math.cos(a) * r, h / 2, Math.sin(a) * r);
    const head = colored(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 6), 0x5e3a22);
    head.translate(Math.cos(a) * r, h - 0.14, Math.sin(a) * r);
    gs.push(stalk, head);
  }
  return mergeAll(gs);
}

/** A rounded bank stone, half sunk, darker and mossier on its lower side. */
export function bankStoneGeometry(): THREE.BufferGeometry {
  seedN = 53;
  const g0 = new THREE.IcosahedronGeometry(0.35, 1);
  const p = g0.attributes.position!;
  for (let i = 0; i < p.count; i++) { const k = 0.85 + 0.3 * rnd(); p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * 0.6, p.getZ(i) * k); }
  const g = colored(g0, 0x7a766c, 0.05);
  g.computeVertexNormals();
  const col = g.attributes.color!, nrm = g.attributes.normal!, pos = g.attributes.position!;
  const moss = new THREE.Color(0x4e6230), wet = new THREE.Color(0x4a4842);
  for (let i = 0; i < col.count; i++) {
    if (pos.getY(i) < -0.02) col.setXYZ(i, wet.r, wet.g, wet.b);
    else if (nrm.getY(i) > 0.6 && rnd() < 0.35) col.setXYZ(i, moss.r, moss.g, moss.b);
  }
  return g;
}

/** A driftwood snag: a bleached, barkless trunk along local z with its root plate up at −z and broken branch stubs. */
export function snagGeometry(): THREE.BufferGeometry {
  seedN = 67;
  const gs: THREE.BufferGeometry[] = [];
  const trunk = colored(new THREE.CylinderGeometry(0.1, 0.17, 4.2, 7), 0xa49a8a, 0.05);
  trunk.rotateX(Math.PI / 2 + 0.12); // the root end (−z) a little higher, the crown end dips into the water
  gs.push(trunk);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const root = colored(new THREE.CylinderGeometry(0.02, 0.06, 0.8 + rnd() * 0.4, 4), 0x8f8676);
    root.rotateX(Math.PI / 2);
    root.rotateZ(a);
    root.translate(Math.cos(a) * 0.25, 0.3 + Math.sin(a) * 0.25, -2.15);
    gs.push(root);
  }
  for (let i = 0; i < 4; i++) {
    const z = -1 + i * 0.9, side = i % 2 ? 1 : -1;
    const stub = colored(new THREE.CylinderGeometry(0.025, 0.045, 0.7 + rnd() * 0.5, 4), 0xb0a696);
    stub.rotateZ(side * (0.7 + rnd() * 0.4));
    stub.translate(side * 0.28, 0.15 - z * 0.06, z);
    gs.push(stub);
  }
  return mergeAll(gs);
}
