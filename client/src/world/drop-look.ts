/**
 * GFX-19 (ITEMS/GFX): builds the look of a dropped item from drop-look-model.ts, reusing art the game already has:
 * held-tool meshes (tool-meshes.ts shapedToolMesh), worn-gear meshes (gear-meshes.ts applyWornGear on loose sockets),
 * the GFX-7 goods shapes (store-goods.ts geometry). Each mesh is scaled to a pickup size, centred and set on the ground
 * (lowest point at y = 0), lying at a fixed yaw. A unique item keeps its own grade and wear (GFX-15 applyCondition).
 * Returns null for the kinds drops.ts already draws (wood / stone / fiber piles, the plain cube).
 */
import * as THREE from 'three';
import type { GroundDrop } from '@shared/types.ts';
import { shapedToolMesh } from '../actors/tool-meshes.ts';
import { applyWornGear, type GearSockets } from '../actors/gear-meshes.ts';
import { applyCondition } from '../actors/held-look.ts';
import { toolLook } from '../actors/held-look-model.ts';
import { gearLook } from '../actors/gear-wear-model.ts';
import { geometry } from './store-goods.ts';
import { DROP_MAX, TACK_LOOK, dropArt, dropCondition, gearSlot, goodsLook, goodsPieces, lieFlat, restYaw } from './drop-look-model.ts';

export function dropLookOn(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('droplook') !== '0';
}
const ON = dropLookOn();

const MATS = new Map<number, THREE.MeshStandardMaterial>();
const matOf = (hex: number, metal = 0) => {
  const k = hex * 2 + (metal ? 1 : 0);
  let m = MATS.get(k);
  if (!m) MATS.set(k, (m = new THREE.MeshStandardMaterial({ color: hex, roughness: metal ? 0.45 : 0.85, metalness: metal })));
  return m;
};
const GEO = new Map<string, THREE.BufferGeometry>();
const geoOf = (k: string, make: () => THREE.BufferGeometry) => {
  let g = GEO.get(k);
  if (!g) GEO.set(k, (g = make()));
  return g;
};

/** Scales `obj` so its longest side is at most `max`, centres it on x/z and sets its lowest point on y = 0. */
export function settle(obj: THREE.Object3D, max: number): THREE.Group {
  const wrap = new THREE.Group();
  wrap.add(obj);
  wrap.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const k = Math.min(1, max / Math.max(1e-3, size.x, size.y, size.z));
  obj.scale.multiplyScalar(k);
  wrap.updateMatrixWorld(true);
  box.setFromObject(obj);
  const c = box.getCenter(new THREE.Vector3());
  obj.position.x -= c.x;
  obj.position.z -= c.z;
  obj.position.y -= box.min.y;
  return wrap;
}

function gearMesh(item: string, grade: number): THREE.Object3D | null {
  const slot = gearSlot(item);
  if (!slot) return null;
  const s: GearSockets = { hat: new THREE.Group(), vest: new THREE.Group(), pants: new THREE.Group(), gloveL: new THREE.Group(), gloveR: new THREE.Group(), bootL: new THREE.Group(), bootR: new THREE.Group(), bag: new THREE.Group() };
  applyWornGear(s, { [slot]: item }, { [slot]: grade });
  const pair = slot === 'feet' ? [s.bootL, s.bootR] : slot === 'hands' ? [s.gloveL, s.gloveR] : null;
  if (pair) {
    const g = new THREE.Group();
    pair.forEach((sock, i) => {
      const one = sock.children[0];
      if (!one) return;
      const placed = settle(one, DROP_MAX.gear * 0.6);
      placed.position.x = (i ? 1 : -1) * 0.11;
      placed.rotation.y = i ? 0.25 : -0.1;
      g.add(placed);
    });
    return g.children.length ? g : null;
  }
  const sock = slot === 'head' ? s.hat : slot === 'chest' ? s.vest : slot === 'legs' ? s.pants : s.bag;
  return sock.children[0] ?? null;
}

function bundleMesh(item: string): THREE.Object3D {
  const g = new THREE.Group();
  const shaft = geoOf('shaft', () => new THREE.CylinderGeometry(0.008, 0.008, 0.62, 5).rotateZ(Math.PI / 2));
  const fletch = geoOf('fletch', () => new THREE.BoxGeometry(0.09, 0.035, 0.004));
  const head = geoOf('head', () => new THREE.ConeGeometry(0.016, 0.05, 5).rotateZ(-Math.PI / 2));
  const tie = geoOf('tie', () => new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8).rotateZ(Math.PI / 2));
  const bolt = item === 'crossbow_bolt';
  const n = 5;
  for (let i = 0; i < n; i++) {
    const y = 0.012 + (i % 2) * 0.014, z = (i - (n - 1) / 2) * 0.014;
    const s = new THREE.Mesh(shaft, matOf(0xb08a5a));
    s.position.set(0, y, z);
    s.scale.x = bolt ? 0.62 : 1;
    g.add(s);
    const f = new THREE.Mesh(fletch, matOf(item === 'blunt_arrow' ? 0xd8d0bc : 0x8c3b2e));
    f.position.set(-0.27 * s.scale.x, y + 0.006, z);
    g.add(f);
    const h = new THREE.Mesh(item === 'blunt_arrow' ? geoOf('blunt', () => new THREE.SphereGeometry(0.017, 6, 4)) : head, matOf(item === 'blunt_arrow' ? 0x6a4a2a : 0x80868a, item === 'blunt_arrow' ? 0 : 0.6));
    h.position.set(0.32 * s.scale.x, y, z);
    g.add(h);
  }
  const t = new THREE.Mesh(tie, matOf(0x6a4226));
  t.scale.set(0.5, 1, 1.3);
  t.position.set(0.05, 0.02, 0);
  g.add(t);
  return g;
}

function tackMesh(item: string): THREE.Object3D {
  const [hex, [w, h, d]] = TACK_LOOK[item]!;
  const g = new THREE.Group();
  const metal = /iron|studded/.test(item) ? 0.6 : 0;
  if (item === 'saddle' || item === 'pack_saddle') {
    // a saddle set down on its side: a curved seat (half a squashed cylinder), a raised cantle and pommel, a hanging girth
    const seat = new THREE.Mesh(geoOf(`seat:${w}`, () => new THREE.CylinderGeometry(d / 2, d / 2, w, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.55, 1)), matOf(hex));
    seat.position.y = 0.02;
    g.add(seat);
    for (const [x, hh] of [[-w * 0.42, 0.16], [w * 0.42, 0.12]] as const) {
      const rise = new THREE.Mesh(geoOf(`rise:${hh}`, () => new THREE.CylinderGeometry(0.07, 0.09, hh, 10)), matOf(hex));
      rise.position.set(x, hh / 2 + 0.04, 0);
      g.add(rise);
    }
    const girth = new THREE.Mesh(geoOf('girth', () => new THREE.BoxGeometry(0.06, 0.012, d * 1.6)), matOf(0x3e2616));
    girth.position.set(w * 0.05, 0.01, 0);
    g.add(girth);
    return g;
  }
  const body = new THREE.Mesh(geoOf(`tack:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d)), matOf(hex, metal));
  body.position.y = h / 2;
  g.add(body);
  if (item === 'horse_blanket' || item === 'quilted_barding') {
    const fold = new THREE.Mesh(geoOf(`fold:${w}`, () => new THREE.BoxGeometry(w * 0.96, h * 0.9, d * 0.5)), matOf(hex));
    fold.position.set(0, h * 1.45, -d * 0.22);
    g.add(fold);
  }
  return g;
}

/** A horseshoe: an open iron arc lying flat (the GFX-7 'stone' lump reads as a ball on the ground). */
const SHOE = () => new THREE.TorusGeometry(0.06, 0.014, 5, 14, Math.PI * 1.45).rotateX(Math.PI / 2).rotateY(Math.PI * 0.27);

function goodsMesh(item: string, qty: number, id: string): THREE.Object3D | null {
  const look = goodsLook(item);
  if (!look) return null;
  const [shape, hex] = look;
  const g = new THREE.Group();
  const n = goodsPieces(qty);
  const geo = item === 'horseshoe' ? geoOf('shoe', SHOE) : geoOf(`goods:${shape}`, () => geometry(shape));
  const metal = /ingot|iron|rivet|horseshoe|scrap/.test(item) ? 0.55 : 0;
  const yaw = restYaw(id);
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(geo, matOf(hex, metal));
    const a = yaw + i * 2.1;
    m.position.set(i ? Math.cos(a) * 0.13 : 0, 0, i ? Math.sin(a) * 0.13 : 0);
    m.rotation.y = a;
    m.scale.setScalar(item === 'horseshoe' ? 1.6 : 1.25);
    g.add(m);
  }
  if (n === 3) g.children[2]!.position.set(0.02, 0.12, 0.03); // the third on top
  return g;
}

/**
 * The lying mesh for a drop, or null when drops.ts keeps its own pile / cube. `userData.dropArt` names the kind, for e2e.
 */
export function dropLook(d: Pick<GroundDrop, 'id' | 'item' | 'qty' | 'row'>): THREE.Object3D | null {
  if (!ON) return null;
  const art = dropArt(d.item);
  const cond = dropCondition(d);
  let obj: THREE.Object3D | null = null;
  if (art === 'tool') obj = shapedToolMesh(d.item);
  else if (art === 'gear') obj = gearMesh(d.item, cond?.grade ?? 0);
  else if (art === 'goods') obj = goodsMesh(d.item, d.qty, d.id);
  else if (art === 'bundle') obj = bundleMesh(d.item);
  else if (art === 'tack') obj = tackMesh(d.item);
  if (!obj) return null;
  const base = cond && (art === 'tool' || art === 'gear') ? (art === 'tool' ? toolLook(cond.grade, cond.cond) : gearLook(cond.cond)) : null;
  if (base) applyCondition(obj, base);
  if (lieFlat(art, gearSlot(d.item))) {
    if (art === 'tool') obj.rotation.z = Math.PI / 2;
    else obj.rotation.x = -Math.PI / 2;
  }
  const max = art === 'tool' ? DROP_MAX.tool : art === 'gear' ? DROP_MAX.gear : 1;
  const out = settle(obj, max);
  out.rotation.y = restYaw(d.id);
  out.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) m.castShadow = true;
  });
  out.name = `drop-look:${d.item}`;
  out.userData.dropArt = art;
  out.userData.baseLook = base; // GFX-54: the wear look the weather (drop-weather.ts) is laid over
  return out;
}
