import * as THREE from 'three';

/**
 * ITEMS OD-2c: shaped hand tools for the hero rig (it used to hold one brown stick for everything). The group sits in the
 * right hand (hero-adult `tool`): the handle runs along -Y from the fist, the working end at the far tip. Low-poly; each
 * kind is built once and reused (one hero rig holds it), so swapping tools each craft allocates nothing.
 * Returns null for kinds it does not shape (the caller keeps its own mesh).
 */
const M = new Map<string, THREE.MeshStandardMaterial>();
const mat = (c: string, metal = 0, rough = 0.8) => {
  const k = `${c}:${metal}:${rough}`;
  let m = M.get(k);
  if (!m) M.set(k, (m = new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough })));
  return m;
};
const WOOD = '#7a5432';
const DARK_WOOD = '#5a3b22';
const IRON = '#8d9196';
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
  hammer: () => {
    const g = new THREE.Group();
    g.add(cyl(0.022, 0.026, 0.4, mat(WOOD), 0, -0.13, 0.02));
    const head = box(0.07, 0.07, 0.17, mat(IRON, 0.7, 0.45), 0, -0.33, 0.04);
    g.add(head);
    g.add(box(0.075, 0.03, 0.04, mat(IRON, 0.7, 0.35), 0, -0.33, 0.13)); // striking face
    return g;
  },
  needle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.004, 0.002, 0.11, mat('#d8dbe0', 0.8, 0.3), 0, -0.06, 0.03, 5));
    // thread trailing back towards the fabric
    const th = cyl(0.003, 0.003, 0.22, mat('#c9452f', 0, 0.9), 0, 0.02, -0.06, 4);
    th.rotation.x = 1.1;
    g.add(th);
    return g;
  },
  knife: () => {
    const g = new THREE.Group();
    g.add(box(0.035, 0.11, 0.03, mat(DARK_WOOD), 0, -0.02, 0.03));
    const blade = box(0.012, 0.15, 0.04, mat('#c4c8cc', 0.75, 0.3), 0, -0.15, 0.035);
    g.add(blade);
    return g;
  },
  spoon: () => {
    const g = new THREE.Group();
    g.add(cyl(0.012, 0.014, 0.42, mat(WOOD), 0, -0.14, 0.02));
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(WOOD));
    bowl.position.set(0, -0.36, 0.02);
    bowl.rotation.x = Math.PI;
    g.add(bowl);
    return g;
  },
  pestle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.022, 0.04, 0.3, mat('#9a948a', 0, 0.95), 0, -0.13, 0.03));
    return g;
  },
  scraper: () => {
    const g = new THREE.Group();
    g.add(cyl(0.02, 0.02, 0.22, mat(DARK_WOOD), 0, -0.05, 0.02));
    g.add(box(0.16, 0.05, 0.012, mat('#b9bcbf', 0.7, 0.4), 0, -0.18, 0.02));
    return g;
  },
};

const BUILT = new Map<string, THREE.Object3D>();
export function shapedToolMesh(kind: string | null | undefined): THREE.Object3D | null {
  const f = kind ? BUILD[kind] : undefined;
  if (!f || !kind) return null;
  const hit = BUILT.get(kind);
  if (hit) return hit;
  const g = f();
  BUILT.set(kind, g);
  g.name = `tool:${kind}`;
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}
export const SHAPED_TOOLS = Object.keys(BUILD);
