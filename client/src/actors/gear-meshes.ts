import * as THREE from 'three';
import type { GearSlot } from '@shared/types.ts';
import { WORN_ART_BUILDERS } from '../render/gfx/equipment-art';
import { matFor } from '../render/gfx/materials.ts'; // G165 ChatGPT T-27 materials

/**
 * G161: worn equipment as readable body meshes (not wardrobe-only / not invisible).
 * Chunkier silhouettes so hat / vest / bag / boots / axe read at play camera distance.
 * Sockets live on the adult hero; callers clear + attach clones per equip change.
 */
const cloth = (c: string) => matFor('cloth', c);
const leather = (c: string) => matFor('leather', c);
const iron = (c: string) => matFor('iron', c);
const wood = (c: string) => matFor('wood', c);
/** Map legacy mat(color, metal, rough) onto T-27 kinds. */
const mat = (c: string, metal = 0, _rough = 0.78) => {
  if (metal >= 0.3) return iron(c);
  if (c === CLOTH || c === CLOTH_DK) return cloth(c);
  if (c === LINING) return cloth(c);
  if (c === SOLE || c === BOOT) return wood(c);
  return leather(c);
};

const CLOTH = '#5f84a8';
const CLOTH_DK = '#3d5a78';
const HIDE = '#9a6640';
const HIDE_DK = '#5c3a24';
const HIDE_LT = '#b88258';
const LEATHER = '#8a5530';
const BOOT = '#2e1e14';
const SOLE = '#12100c';
const STRAP = '#d4b078';
const LINING = '#c8b090';

const box = (w: number, h: number, d: number, c: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c);
  m.position.set(x, y, z);
  return m;
};
const cyl = (rTop: number, rBot: number, h: number, c: THREE.Material, x = 0, y = 0, z = 0, seg = 12) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), c);
  m.position.set(x, y, z);
  return m;
};
const ball = (r: number, c: THREE.Material, x = 0, y = 0, z = 0, seg = 12) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, (seg * 0.75) | 0)), c);
  m.position.set(x, y, z);
  return m;
};

/** Grade 0–4: slight metal tint on buckles / trim */
function trim(grade = 0) {
  if (grade >= 3) return mat('#e8c85a', 0.65, 0.32);
  if (grade >= 1) return mat('#b0a078', 0.4, 0.42);
  return mat(STRAP, 0.18, 0.52);
}

const BUILD: Record<string, (grade?: number) => THREE.Object3D> = {
  // Wide-brim trail hat — reads as a hat from third-person, not a scalp blob
  cloth_hat: (g = 0) => {
    const root = new THREE.Group();
    root.add(cyl(0.2, 0.22, 0.1, mat(CLOTH), 0, 0.16, 0, 14));
    root.add(ball(0.2, mat(CLOTH), 0, 0.24, 0, 14));
    // Broad brim (front slightly longer)
    const brim = cyl(0.32, 0.34, 0.025, mat(CLOTH_DK), 0, 0.11, 0.03, 16);
    root.add(brim);
    // Band + buckle
    root.add(cyl(0.21, 0.21, 0.035, mat(HIDE_DK), 0, 0.13, 0, 14));
    root.add(box(0.07, 0.03, 0.05, trim(g), 0, 0.13, 0.22));
    // Feather / tag so it is not a plain dome
    const feather = box(0.03, 0.16, 0.02, mat('#d8c8a0'), 0.18, 0.28, -0.02);
    feather.rotation.z = -0.45;
    root.add(feather);
    return root;
  },
  // Open-front hide vest with collar, belt, and shoulder pads
  hide_vest: (g = 0) => {
    const root = new THREE.Group();
    // Back panel
    root.add(box(0.38, 0.48, 0.08, mat(HIDE), 0, 0.36, -0.1));
    // Front flaps (open gap down the middle)
    root.add(box(0.14, 0.44, 0.07, mat(HIDE_LT), -0.12, 0.34, 0.14));
    root.add(box(0.14, 0.44, 0.07, mat(HIDE), 0.12, 0.34, 0.14));
    // Collar
    root.add(box(0.36, 0.06, 0.16, mat(HIDE_DK), 0, 0.58, 0.02));
    // Belt + buckle
    root.add(box(0.36, 0.055, 0.08, mat(HIDE_DK), 0, 0.14, 0.12));
    root.add(box(0.05, 0.05, 0.04, trim(g), 0.02, 0.14, 0.17));
    // Shoulder caps
    root.add(box(0.14, 0.08, 0.14, mat(HIDE_DK), -0.22, 0.56, 0));
    root.add(box(0.14, 0.08, 0.14, mat(HIDE_DK), 0.22, 0.56, 0));
    // Side lacings
    for (const sx of [-1, 1]) {
      root.add(box(0.02, 0.28, 0.02, mat(STRAP), sx * 0.2, 0.34, 0.16));
    }
    return root;
  },
  // Hide chaps / pants overlay — two thick legs + belt
  hide_pants: (g = 0) => {
    const root = new THREE.Group();
    root.add(cyl(0.15, 0.12, 0.62, mat(HIDE), -0.09, -0.3, 0.03, 12));
    root.add(cyl(0.15, 0.12, 0.62, mat(HIDE_LT), 0.09, -0.3, 0.03, 12));
    // Hip belt
    root.add(box(0.36, 0.07, 0.2, mat(HIDE_DK), 0, -0.01, 0.03));
    root.add(box(0.06, 0.04, 0.05, trim(g), 0.12, -0.01, 0.12));
    // Knee patches
    root.add(box(0.1, 0.1, 0.06, mat(HIDE_DK), -0.09, -0.42, 0.1));
    root.add(box(0.1, 0.1, 0.06, mat(HIDE_DK), 0.09, -0.42, 0.1));
    return root;
  },
  leather_gloves: (g = 0) => {
    const root = new THREE.Group();
    // Cuff + hand + fingers stub — reads as a glove, not a wrist band
    root.add(cyl(0.06, 0.055, 0.1, mat(LEATHER), 0, 0.02, 0, 10));
    root.add(ball(0.058, mat(LEATHER), 0, -0.08, 0.015, 10));
    root.add(box(0.08, 0.04, 0.06, mat(HIDE_DK), 0, -0.12, 0.04)); // knuckles
    root.add(box(0.05, 0.02, 0.04, trim(g), 0, 0.06, 0.05));
    return root;
  },
  trail_boots: (g = 0) => {
    const root = new THREE.Group();
    // Tall shaft
    root.add(cyl(0.08, 0.085, 0.22, mat(BOOT), 0, 0.14, 0, 12));
    // Toe box
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.14, 4, 10), mat(BOOT));
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, 0.055, 0.1);
    root.add(shoe);
    // Thick sole + heel
    root.add(box(0.14, 0.04, 0.3, mat(SOLE), 0, 0.01, 0.08));
    root.add(box(0.12, 0.05, 0.08, mat(SOLE), 0, 0.03, -0.04));
    // Lace plate
    root.add(box(0.06, 0.1, 0.03, mat(LINING), 0, 0.16, 0.08));
    root.add(box(0.04, 0.025, 0.035, trim(g), 0, 0.2, 0.09));
    return root;
  },
  // Full backpack — big enough to read behind the shoulders
  ranger_bag: (g = 0) => {
    const root = new THREE.Group();
    // Main pack body
    root.add(box(0.34, 0.42, 0.2, mat(HIDE), 0, 0.34, -0.28));
    // Lid flap
    root.add(box(0.3, 0.08, 0.22, mat(HIDE_DK), 0, 0.56, -0.3));
    // Bedroll on top
    const roll = cyl(0.07, 0.07, 0.32, mat(CLOTH_DK), 0, 0.66, -0.28, 10);
    roll.rotation.z = Math.PI / 2;
    root.add(roll);
    // Shoulder straps
    root.add(box(0.05, 0.36, 0.04, trim(g), -0.12, 0.34, -0.08));
    root.add(box(0.05, 0.36, 0.04, trim(g), 0.12, 0.34, -0.08));
    // Side pouches
    root.add(box(0.1, 0.14, 0.1, mat(HIDE_LT), -0.22, 0.28, -0.26));
    root.add(box(0.1, 0.14, 0.1, mat(HIDE_LT), 0.22, 0.28, -0.26));
    // Buckle on flap
    root.add(box(0.05, 0.04, 0.03, trim(g), 0, 0.5, -0.4));
    return root;
  },
};

Object.assign(BUILD, WORN_ART_BUILDERS); // ART09: canonical wear meshes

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

export { WORN_GEAR_IDS } from './gear-worn-ids.ts'; // G212: CI-safe id list
