/**
 * GFX-WILDSIGNS art (vertex colours, no textures). Beaver sticks are pale: beavers eat the bark and build with the
 * peeled wood; the mud that seals them is dark and wet. A gnawed stump ends in a cone (the hourglass cut seen from the
 * stump's side), pale where the teeth bit, with chips round its foot.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PEELED = [0xd6c29a, 0xc9b385, 0xb9a275, 0xe0d0aa];
const BARKY = [0x5d4a36, 0x6b5640, 0x4e3e2e];
const MUD = 0x4a3a2a, MUD_WET = 0x3a2e22, BARK = 0x5e4a36, CUT = 0xe6d2a6;

const h = (a: number, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function paint(g: THREE.BufferGeometry, hex: number, jitter = 0.06, seed = 0): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const col = new Float32Array(n.getAttribute('position').count * 3);
  for (let i = 0; i < col.length; i += 9) {
    const k = 1 - jitter + 2 * jitter * h(i * 0.37 + seed, seed);
    for (let v = 0; v < 3; v++) { col[i + v * 3] = c.r * k; col[i + v * 3 + 1] = c.g * k; col[i + v * 3 + 2] = c.b * k; }
  }
  n.setAttribute('color', new THREE.BufferAttribute(col, 3));
  n.computeVertexNormals();
  return n;
}

/** A stick from a to b (radius r), peeled or barky. */
function stick(a: THREE.Vector3, b: THREE.Vector3, r: number, hex: number, seed: number): THREE.BufferGeometry {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(r * 0.8, r, d.length(), 5, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return paint(g, hex, 0.05, seed);
}

const pick = (arr: readonly number[], u: number) => arr[Math.floor(u * arr.length) % arr.length]!;

/**
 * The dam for a channel `width` m wide, in its local frame: x across (bank to bank, 1.6 m into each bank), z along the
 * flow (+z downstream), y from the water surface. A mud core bowed upstream, its top just above the water, sticks laid
 * across and slanting downstream on its face, a few poking up.
 */
export function damGeometry(width: number): THREE.BufferGeometry {
  const half = width / 2 + 1.6;
  const bow = (x: number) => -0.9 * (1 - (x / half) ** 2); // upstream bulge
  const parts: THREE.BufferGeometry[] = [];
  // the mud core: segments of a squashed half-cylinder along the bow
  const seg = 10;
  for (let i = 0; i < seg; i++) {
    const x0 = -half + (2 * half * i) / seg, x1 = -half + (2 * half * (i + 1)) / seg;
    const g = new THREE.CylinderGeometry(0.9, 0.9, x1 - x0 + 0.05, 8, 1, false, 0, Math.PI);
    g.rotateZ(Math.PI / 2);
    g.rotateX(-Math.PI / 2);
    g.scale(1, 0.7, 1);
    g.rotateY(-Math.atan2(bow(x1) - bow(x0), x1 - x0));
    g.translate((x0 + x1) / 2, -0.22, (bow(x0) + bow(x1)) / 2);
    parts.push(paint(g, i % 2 ? MUD : MUD_WET, 0.08, i));
  }
  // sticks: across the crest, and down the downstream face
  for (let i = 0; i < 120; i++) {
    const u = (j: number) => h(i + 0.5, j);
    const x = -half + 2 * half * u(1);
    const z = bow(x) + (u(2) - 0.4) * 1.4;
    const len = 1.2 + 1.6 * u(3);
    const a = u(4) * Math.PI;
    const lean = (u(5) - 0.3) * 0.7;
    const p = new THREE.Vector3(x, 0.15 + 0.25 * u(6) - Math.max(0, z - bow(x)) * 0.35, z);
    const dir = new THREE.Vector3(Math.cos(a), lean, Math.sin(a) * 0.6).normalize();
    parts.push(stick(p.clone().addScaledVector(dir, -len / 2), p.clone().addScaledVector(dir, len / 2), 0.035 + 0.03 * u(7), u(8) < 0.75 ? pick(PEELED, u(9)) : pick(BARKY, u(9)), i));
  }
  for (let i = 0; i < 9; i++) {
    const u = (j: number) => h(i + 90.5, j);
    const x = -half * 0.8 + 1.6 * half * u(1);
    const p = new THREE.Vector3(x, 0.1, bow(x) + 0.2);
    parts.push(stick(p, p.clone().add(new THREE.Vector3((u(2) - 0.5) * 0.6, 0.7 + 0.6 * u(3), 0.3 + 0.3 * u(4))), 0.03, pick(PEELED, u(5)), 200 + i));
  }
  return mergeGeometries(parts, false)!;
}

/** The lodge: a dome of sticks and mud, unit radius, ~0.85 high above y = 0 (the water), its foot down to −0.15. */
export function lodgeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const core = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  core.translate(0, -0.15, 0);
  const p = core.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + (h(Math.round(p.getX(i) * 6), Math.round(p.getZ(i) * 6)) - 0.5) * 0.18;
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
  }
  parts.push(paint(core, MUD, 0.12, 1));
  // sticks laid over the dome, pointing roughly up its slope (unit-sized: the instance scale makes them ~2 m)
  for (let i = 0; i < 130; i++) {
    const u = (j: number) => h(i + 300.5, j);
    const a = u(1) * Math.PI * 2, el = 0.15 + 1.2 * u(2);
    const c = new THREE.Vector3(Math.cos(a) * Math.cos(el) * 1.02, Math.sin(el) - 0.15 + 0.03, Math.sin(a) * Math.cos(el) * 1.02);
    const t = new THREE.Vector3(-Math.cos(a) * Math.sin(el), Math.cos(el), -Math.sin(a) * Math.sin(el)).normalize();
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const dir = t.multiplyScalar(0.7).addScaledVector(side, (u(3) - 0.5) * 1.4).normalize();
    const len = 0.35 + 0.45 * u(4);
    parts.push(stick(c.clone().addScaledVector(dir, -len / 2), c.clone().addScaledVector(dir, len / 2), 0.018 + 0.012 * u(5), u(6) < 0.8 ? pick(PEELED, u(7)) : pick(BARKY, u(7)), 300 + i));
  }
  return mergeGeometries(parts, false)!;
}

/** A gnawed stump, unit trunk radius: a bark cylinder 2.2 r high ending in a pale cone (the bite), chips round its foot. */
export function stumpGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(1, 1.15, 2.2, 8);
  trunk.translate(0, 1.1, 0);
  parts.push(paint(trunk, BARK, 0.08, 1));
  const bite = new THREE.ConeGeometry(1, 1.8, 8);
  bite.translate(0.15, 2.2 + 0.9, 0);
  parts.push(paint(bite, CUT, 0.06, 2));
  for (let i = 0; i < 14; i++) {
    const u = (j: number) => h(i + 500.5, j);
    const a = u(1) * Math.PI * 2, d = 1.5 + 2.5 * u(2);
    const chip = new THREE.BoxGeometry(0.5 + 0.4 * u(3), 0.08, 0.3);
    chip.rotateY(u(4) * Math.PI);
    chip.translate(Math.cos(a) * d, 0.04, Math.sin(a) * d);
    parts.push(paint(chip, CUT, 0.1, 10 + i));
  }
  return mergeGeometries(parts, false)!;
}

/** The felled trunk, along +z from its gnawed butt at z = 0, 1 m long (scaled to its length), radius 0.16, with stubs. */
export function logGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.11, 0.16, 1, 7);
  trunk.rotateX(Math.PI / 2);
  trunk.translate(0, 0, 0.5);
  parts.push(paint(trunk, BARK, 0.08, 3));
  const butt = new THREE.ConeGeometry(0.16, 0.06, 7);
  butt.rotateX(-Math.PI / 2);
  butt.translate(0, 0, -0.03);
  parts.push(paint(butt, CUT, 0.05, 4));
  for (let i = 0; i < 6; i++) {
    const z = 0.35 + 0.1 * i;
    const g = new THREE.CylinderGeometry(0.01, 0.025, 0.14, 4);
    g.rotateZ(i % 2 ? 1.1 : -1.1);
    g.translate(i % 2 ? 0.12 : -0.12, 0.05, z);
    parts.push(paint(g, BARK, 0.08, 20 + i));
  }
  return mergeGeometries(parts, false)!;
}
