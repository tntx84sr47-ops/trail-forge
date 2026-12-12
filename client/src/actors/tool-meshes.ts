import * as THREE from 'three';
import { HELD_ART_BUILDERS } from '../render/gfx/equipment-art';
import { matFor } from '../render/gfx/materials.ts'; // G165 ChatGPT T-27 material table

/**
 * ITEMS OD-2c: shaped hand tools for the hero rig (it used to hold one brown stick for everything). The group sits in the
 * right hand (hero-adult `tool`): the handle runs along -Y from the fist, the working end at the far tip. Low-poly; each
 * kind is built once and reused (one hero rig holds it), so swapping tools each craft allocates nothing.
 * Returns null for kinds it does not shape (the caller keeps its own mesh).
 */
const wood = (c: string) => matFor('wood', c);
const iron = (c: string) => matFor('iron', c);
const stoneM = (c: string) => matFor('stone', c);
const leather = (c: string) => matFor('leather', c);
const cloth = (c: string) => matFor('cloth', c);
const foliage = (c: string) => matFor('foliage', c);
const WOOD = '#7a5432';
const DARK_WOOD = '#5a3b22';
const IRON = '#8d9196';
const STEEL = '#c4c8cc';
const box = (w: number, h: number, d: number, c: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), c);
  m.position.set(x, y, z);
  return m;
};
const cyl = (r1: number, r2: number, h: number, c: THREE.Material, x = 0, y = 0, z = 0, seg = 7) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), c);
  m.position.set(x, y, z);
  return m;
};

const BUILD: Record<string, () => THREE.Object3D> = {
  // Hotbar tools — chunky readable silhouettes (play-cam distance), never a brown stick.
  axe: () => {
    const g = new THREE.Group();
    // Handle through local origin (z=0); slightly slimmer grip so MH tip curl wraps clean
    g.add(cyl(0.024, 0.030, 0.58, wood(WOOD), 0, -0.2, 0));
    g.add(cyl(0.032, 0.032, 0.06, wood(DARK_WOOD), 0, 0.06, 0));
    const blade = box(0.055, 0.2, 0.26, iron(IRON), 0.04, -0.48, 0.04);
    blade.rotation.z = 0.18;
    g.add(blade);
    g.add(box(0.03, 0.16, 0.04, iron(STEEL), 0.08, -0.48, 0.14));
    g.add(box(0.03, 0.08, 0.05, iron(IRON), -0.02, -0.48, 0.03));
    return g;
  },
  pick: () => {
    const g = new THREE.Group();
    g.add(cyl(0.026, 0.032, 0.58, wood(WOOD), 0, -0.18, 0));
    g.add(box(0.36, 0.06, 0.06, iron(IRON), 0, -0.48, 0.02));
    g.add(box(0.06, 0.06, 0.14, iron(IRON), 0.16, -0.48, 0.06));
    g.add(box(0.05, 0.05, 0.12, iron(IRON), -0.16, -0.48, 0.05));
    return g;
  },
  sickle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.022, 0.028, 0.28, wood(WOOD), 0, -0.06, 0));
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 14, Math.PI * 1.2), iron(IRON));
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = -0.4;
    arc.position.set(0.03, -0.26, 0.03);
    g.add(arc);
    return g;
  },
  lasso: () => {
    const g = new THREE.Group();
    g.add(cyl(0.04, 0.045, 0.2, leather('#c4a574'), 0, -0.03, 0.03));
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 14), leather('#d8c49a'));
    loop.position.set(0, -0.22, 0.05);
    loop.rotation.x = 0.5;
    g.add(loop);
    return g;
  },
  // LEAD 2026-12-10 (rules audit L3, "no guns anywhere"): the blowpipe and the throwing net used to be built like a rifle (barrel, stock,
  // iron sights) and a pistol-like launcher. They are now what they are: a long bamboo tube held to the mouth, and a bundle of net with weights.
  // Same footprint along +z as before so the aiming poses and the fire origin are unchanged.
  dart_rifle: () => {
    const g = new THREE.Group();
    const bamboo = wood('#c9b26a');
    const tube = cyl(0.02, 0.022, 0.95, bamboo, 0, 0, 0.3, 10);
    tube.rotation.x = Math.PI / 2;
    g.add(tube);
    for (const z of [0.05, 0.32, 0.58]) { // bamboo nodes
      const ring = cyl(0.027, 0.027, 0.018, wood('#a8924e'), 0, 0, z, 10);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    }
    const mouth = cyl(0.03, 0.026, 0.04, wood(DARK_WOOD), 0, 0, -0.17, 10); // mouthpiece
    mouth.rotation.x = Math.PI / 2;
    g.add(mouth);
    return g;
  },
  net_gun: () => {
    const g = new THREE.Group();
    const grip = cyl(0.018, 0.018, 0.22, wood(WOOD), 0, 0, 0.02, 8); // a short handle, the net is thrown by hand
    grip.rotation.x = Math.PI / 2;
    g.add(grip);
    const bundle = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), cloth('#d0d8c8')); // the folded net
    bundle.scale.set(1, 0.8, 1);
    bundle.position.set(0, 0.02, 0.2);
    g.add(bundle);
    for (let i = 0; i < 4; i++) { // small stone weights on cords
      const a = (i * Math.PI) / 2 + 0.4;
      const wgt = new THREE.Mesh(new THREE.SphereGeometry(0.026, 6, 5), iron(IRON));
      wgt.position.set(Math.cos(a) * 0.13, 0.02 + Math.sin(a) * 0.1, 0.2);
      g.add(wgt);
    }
    return g;
  },
  sling: () => {
    const g = new THREE.Group();
    g.add(cyl(0.014, 0.014, 0.4, leather('#8a6a40'), 0, -0.12, 0.02, 6));
    g.add(box(0.1, 0.05, 0.03, leather('#c4a070'), 0, -0.32, 0.02));
    return g;
  },
  hammer: () => {
    const g = new THREE.Group();
    g.add(cyl(0.028, 0.034, 0.48, wood(WOOD), 0, -0.16, 0));
    g.add(box(0.09, 0.09, 0.22, iron(IRON), 0, -0.4, 0.03));
    g.add(box(0.1, 0.04, 0.05, iron(IRON), 0, -0.4, 0.14));
    return g;
  },
  needle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.006, 0.003, 0.14, iron(STEEL), 0, -0.07, 0, 6));
    const th = cyl(0.004, 0.004, 0.26, cloth('#c9452f'), 0, 0.02, -0.1, 5);
    th.rotation.x = 1.1;
    g.add(th);
    return g;
  },
  knife: () => {
    const g = new THREE.Group();
    // Slimmer grip box so H12 tip curl seats without a fat-handle float
    g.add(box(0.034, 0.14, 0.032, wood(DARK_WOOD), 0, -0.02, 0));
    g.add(box(0.05, 0.018, 0.042, iron(IRON), 0, -0.08, 0));
    g.add(box(0.016, 0.2, 0.045, iron(STEEL), 0, -0.2, 0));
    return g;
  },
  spoon: () => {
    const g = new THREE.Group();
    g.add(cyl(0.016, 0.02, 0.48, wood(WOOD), 0, -0.16, 0));
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), wood(WOOD));
    bowl.position.set(0, -0.42, 0);
    bowl.rotation.x = Math.PI;
    g.add(bowl);
    return g;
  },
  pestle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.028, 0.05, 0.36, stoneM('#9a948a'), 0, -0.14, 0.03));
    return g;
  },
  scraper: () => {
    const g = new THREE.Group();
    g.add(cyl(0.024, 0.024, 0.26, wood(DARK_WOOD), 0, -0.06, 0.02));
    g.add(box(0.2, 0.06, 0.016, iron('#b9bcbf'), 0, -0.22, 0.02));
    return g;
  },
  wood: () => {
    const g = new THREE.Group();
    const log = cyl(0.065, 0.07, 0.5, wood(WOOD), 0, -0.14, 0.05, 10);
    log.rotation.z = Math.PI / 2;
    g.add(log);
    g.add(cyl(0.062, 0.062, 0.025, wood('#c4a878'), 0.24, -0.14, 0.05, 10));
    g.add(cyl(0.062, 0.062, 0.025, wood('#c4a878'), -0.24, -0.14, 0.05, 10));
    return g;
  },
  stone: () => {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), stoneM('#8a8e92'));
    rock.position.set(0, -0.1, 0.05);
    g.add(rock);
    return g;
  },
  rope: () => {
    const g = new THREE.Group();
    g.add(cyl(0.05, 0.05, 0.18, cloth('#c4a574'), 0, -0.05, 0.04, 10));
    g.add(cyl(0.045, 0.045, 0.18, cloth('#a88854'), 0.03, -0.05, 0.06, 10));
    g.add(cyl(0.04, 0.04, 0.16, cloth('#d4b888'), -0.02, -0.05, 0.07, 10));
    return g;
  },
  water_skin: () => {
    const g = new THREE.Group();
    g.add(cyl(0.06, 0.055, 0.24, leather('#6a4a32'), 0, -0.1, 0.04, 10));
    g.add(cyl(0.025, 0.025, 0.08, leather('#8a6a4a'), 0, 0.05, 0.04, 8));
    g.add(box(0.04, 0.03, 0.02, leather('#c4a574'), 0, 0.08, 0.04));
    return g;
  },
  bandage: () => {
    const g = new THREE.Group();
    g.add(box(0.12, 0.05, 0.08, cloth('#e8e0d0'), 0, -0.05, 0.04));
    g.add(box(0.025, 0.055, 0.085, cloth('#c9452f'), 0, -0.05, 0.04));
    return g;
  },
  scrap: () => {
    const g = new THREE.Group();
    g.add(box(0.12, 0.025, 0.1, iron(IRON), 0, -0.06, 0.04));
    g.add(box(0.07, 0.04, 0.06, iron('#6a7076'), 0.03, -0.1, 0.05));
    return g;
  },
  meat: () => {
    const g = new THREE.Group();
    const hunk = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 7), leather('#a85848'));
    hunk.position.set(0, -0.1, 0.04);
    hunk.scale.set(1.3, 0.75, 0.95);
    g.add(hunk);
    return g;
  },
  hide: () => {
    const g = new THREE.Group();
    g.add(box(0.2, 0.025, 0.24, leather('#8a5a38'), 0, -0.07, 0.04));
    g.add(box(0.15, 0.02, 0.18, leather('#6a4028'), 0, -0.055, 0.05));
    return g;
  },
  fiber: () => {
    const g = new THREE.Group();
    g.add(cyl(0.045, 0.05, 0.22, foliage('#c4b878'), 0, -0.08, 0.04, 8));
    g.add(cyl(0.04, 0.04, 0.2, foliage('#a89858'), 0.03, -0.08, 0.05, 8));
    return g;
  },
  // G178: off-hand trail lantern (left fist) — glass cage + warm ember
  lantern: () => {
    const g = new THREE.Group();
    g.add(cyl(0.018, 0.022, 0.16, wood(DARK_WOOD), 0, -0.02, 0.03, 8)); // handle
    g.add(box(0.1, 0.02, 0.1, iron(IRON), 0, -0.12, 0.03)); // base
    g.add(box(0.09, 0.14, 0.09, iron('#6a7078'), 0, -0.2, 0.03)); // frame
    const glass = box(0.075, 0.12, 0.075, cloth('#f0e0a8'), 0, -0.2, 0.03);
    (glass.material as THREE.MeshStandardMaterial).emissive = new THREE.Color('#e8a030');
    (glass.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55;
    g.add(glass);
    g.add(box(0.1, 0.02, 0.1, iron(IRON), 0, -0.28, 0.03)); // roof
    g.add(cyl(0.012, 0.012, 0.04, iron(STEEL), 0, -0.31, 0.03, 6)); // tip
    return g;
  },
};

const BUILT = new Map<string, THREE.Object3D>();
Object.assign(BUILD, HELD_ART_BUILDERS); // ART09: visible held sling, bow, crossbow

export function shapedToolMesh(kind: string | null | undefined): THREE.Object3D | null {
  const f = kind ? BUILD[kind] : undefined;
  if (!f || !kind) return null;
  let proto = BUILT.get(kind);
  if (!proto) {
    proto = f();
    proto.name = `tool:${kind}`;
    proto.traverse((o) => {
      (o as THREE.Mesh).castShadow = true;
    });
    BUILT.set(kind, proto);
  }
  // Clone so hero + Adam can both hold the same kind without stealing the mesh
  return proto.clone(true);
}
export { SHAPED_TOOLS } from './tool-shaped-ids.ts'; // G212: CI-safe id list
