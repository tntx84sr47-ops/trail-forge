import * as THREE from 'three';
import type { GearSlot } from '@shared/types.ts';

/**
 * G161: worn equipment as readable body meshes (not wardrobe-only / not invisible).
 * Sockets live on the adult hero; callers clear + attach clones per equip change.
 */
const MAT = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: string, metal = 0, rough = 0.78) => {
  const k = `${c}:${metal}:${rough}`;
  let m = MAT.get(k);
  if (!m) MAT.set(k, (m = new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough })));
  return m;
};

const CLOTH = '#6b8cae';
const HIDE = '#8a5a38';
const HIDE_DK = '#5c3a24';
const LEATHER = '#7a4e2e';
const BOOT = '#3d2a1c';
const SOLE = '#1e1610';
const STRAP = '#c4a574';

const box = (w: number, h: number, d: number, c: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c);
  m.position.set(x, y, z);
  return m;
};
const cyl = (rTop: number, rBot: number, h: number, c: THREE.Material, x = 0, y = 0, z = 0, seg = 10) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), c);
  m.position.set(x, y, z);
  return m;
};
const ball = (r: number, c: THREE.Material, x = 0, y = 0, z = 0, seg = 10) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, (seg * 0.75) | 0)), c);
  m.position.set(x, y, z);
  return m;
};

/** Grade 0–4: slight metal tint on buckles / trim */
function trim(grade = 0) {
  if (grade >= 3) return mat('#d4b45a', 0.55, 0.35);
  if (grade >= 1) return mat('#9a8a6a', 0.35, 0.45);
  return mat(STRAP, 0.15, 0.55);
}

const BUILD: Record<string, (grade?: number) => THREE.Object3D> = {
  cloth_hat: (g = 0) => {
    const root = new THREE.Group();
    root.add(cyl(0.17, 0.18, 0.08, mat(CLOTH), 0, 0.14, 0));
    root.add(ball(0.175, mat(CLOTH), 0, 0.2, 0, 12));
    const brim = cyl(0.24, 0.25, 0.02, mat('#5a7a96'), 0, 0.1, 0.02, 12);
    root.add(brim);
    root.add(box(0.06, 0.02, 0.04, trim(g), 0, 0.12, 0.18));
    return root;
  },
  hide_vest: (g = 0) => {
    const root = new THREE.Group();
    // Open front vest over the tee — clear chest silhouette
    root.add(box(0.34, 0.42, 0.2, mat(HIDE), 0, 0.34, 0.02));
    root.add(box(0.1, 0.36, 0.04, mat(HIDE_DK), -0.12, 0.34, 0.12));
    root.add(box(0.1, 0.36, 0.04, mat(HIDE_DK), 0.12, 0.34, 0.12));
    root.add(box(0.32, 0.04, 0.05, trim(g), 0, 0.16, 0.12)); // belt
    root.add(box(0.04, 0.04, 0.03, trim(g), 0.02, 0.16, 0.15)); // buckle
    // shoulder caps
    root.add(box(0.12, 0.06, 0.1, mat(HIDE), -0.2, 0.52, 0));
    root.add(box(0.12, 0.06, 0.1, mat(HIDE), 0.2, 0.52, 0));
    return root;
  },
  hide_pants: (g = 0) => {
    const root = new THREE.Group();
    // Single overlay hung from hips — thick hide panels + belt
    root.add(cyl(0.13, 0.11, 0.55, mat(HIDE), -0.07, -0.28, 0.02, 10));
    root.add(cyl(0.13, 0.11, 0.55, mat(HIDE), 0.07, -0.28, 0.02, 10));
    root.add(box(0.32, 0.05, 0.16, mat(HIDE_DK), 0, -0.02, 0.02));
    root.add(box(0.08, 0.03, 0.04, trim(g), 0.1, -0.02, 0.1));
    return root;
  },
  leather_gloves: (g = 0) => {
    const root = new THREE.Group();
    root.add(cyl(0.055, 0.048, 0.12, mat(LEATHER), 0, -0.02, 0, 8));
    root.add(ball(0.052, mat(LEATHER), 0, -0.09, 0.01, 8));
    root.add(box(0.04, 0.015, 0.03, trim(g), 0, 0.04, 0.04));
    return root;
  },
  trail_boots: (g = 0) => {
    const root = new THREE.Group();
    const shaft = cyl(0.07, 0.075, 0.16, mat(BOOT), 0, 0.1, 0, 10);
    root.add(shaft);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.12, 4, 8), mat(BOOT));
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, 0.05, 0.08);
    root.add(shoe);
    root.add(box(0.12, 0.03, 0.26, mat(SOLE), 0, 0.01, 0.07));
    root.add(box(0.05, 0.02, 0.03, trim(g), 0, 0.12, 0.06));
    return root;
  },
  ranger_bag: (g = 0) => {
    const root = new THREE.Group();
    root.add(box(0.28, 0.34, 0.14, mat(HIDE), 0, 0.32, -0.24));
    root.add(box(0.22, 0.06, 0.04, mat(HIDE_DK), 0, 0.5, -0.3));
    root.add(box(0.04, 0.28, 0.03, trim(g), -0.1, 0.32, -0.1)); // strap
    root.add(box(0.04, 0.28, 0.03, trim(g), 0.1, 0.32, -0.1));
    root.add(box(0.1, 0.08, 0.06, mat(HIDE_DK), 0, 0.22, -0.32)); // pouch
    return root;
  },
};

export interface GearSockets {
  hat: THREE.Group;
  vest: THREE.Group;
  pants: THREE.Group;
  gloveL: THREE.Group;
  gloveR: THREE.Group;
  bootL: THREE.Group;
  bootR: THREE.Group;
  bag: THREE.Group;
}

export function clearGroup(g: THREE.Group) {
  while (g.children.length) {
    const c = g.children[0]!;
    g.remove(c);
    c.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry?.dispose?.();
    });
  }
}

function attach(g: THREE.Group, id: string | undefined, grade: number | undefined, builder: (grade?: number) => THREE.Object3D) {
  clearGroup(g);
  if (!id) return;
  const mesh = builder(grade ?? 0);
  mesh.name = `gear:${id}`;
  mesh.traverse((o) => {
    (o as THREE.Mesh).castShadow = true;
  });
  g.add(mesh);
}

/** Apply equipment ids onto hero gear sockets. Unknown ids clear that slot. */
export function applyWornGear(
  sockets: GearSockets,
  equipment: Partial<Record<GearSlot, string | undefined>> | undefined,
  grades?: Partial<Record<GearSlot, number | undefined>>,
) {
  const eq = equipment ?? {};
  const gr = grades ?? {};
  const hat = eq.head && BUILD[eq.head] ? eq.head : undefined;
  const vest = eq.chest && BUILD[eq.chest] ? eq.chest : undefined;
  const pants = eq.legs && BUILD[eq.legs] ? eq.legs : undefined;
  const gloves = eq.hands && BUILD[eq.hands] ? eq.hands : undefined;
  const boots = eq.feet && BUILD[eq.feet] ? eq.feet : undefined;
  const bag = eq.bag && BUILD[eq.bag] ? eq.bag : undefined;

  attach(sockets.hat, hat, gr.head, BUILD[hat!] ?? (() => new THREE.Group()));
  attach(sockets.vest, vest, gr.chest, BUILD[vest!] ?? (() => new THREE.Group()));
  attach(sockets.pants, pants, gr.legs, BUILD[pants!] ?? (() => new THREE.Group()));
  attach(sockets.gloveL, gloves, gr.hands, BUILD[gloves!] ?? (() => new THREE.Group()));
  attach(sockets.gloveR, gloves, gr.hands, BUILD[gloves!] ?? (() => new THREE.Group()));
  attach(sockets.bootL, boots, gr.feet, BUILD[boots!] ?? (() => new THREE.Group()));
  attach(sockets.bootR, boots, gr.feet, BUILD[boots!] ?? (() => new THREE.Group()));
  attach(sockets.bag, bag, gr.bag, BUILD[bag!] ?? (() => new THREE.Group()));
}

export const WORN_GEAR_IDS = Object.keys(BUILD);
