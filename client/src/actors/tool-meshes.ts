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
  // Hotbar tools — readable silhouettes, not a brown stick for every job.
  axe: () => {
    const g = new THREE.Group();
    g.add(cyl(0.02, 0.024, 0.48, mat(WOOD), 0, -0.16, 0.02));
    const blade = box(0.04, 0.14, 0.18, mat(IRON, 0.65, 0.4), 0.02, -0.38, 0.05);
    blade.rotation.z = 0.15;
    g.add(blade);
    g.add(box(0.02, 0.06, 0.04, mat(IRON, 0.7, 0.35), -0.01, -0.38, 0.05));
    return g;
  },
  pick: () => {
    const g = new THREE.Group();
    g.add(cyl(0.02, 0.024, 0.5, mat(WOOD), 0, -0.16, 0.02));
    g.add(box(0.28, 0.05, 0.05, mat(IRON, 0.7, 0.4), 0, -0.4, 0.03));
    g.add(box(0.05, 0.05, 0.1, mat(IRON, 0.7, 0.35), 0.12, -0.4, 0.06));
    g.add(box(0.04, 0.04, 0.08, mat(IRON, 0.7, 0.35), -0.12, -0.4, 0.05));
    return g;
  },
  sickle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.016, 0.02, 0.22, mat(WOOD), 0, -0.04, 0.02));
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 5, 10, Math.PI * 1.15), mat(IRON, 0.7, 0.35));
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = -0.4;
    arc.position.set(0.02, -0.22, 0.04);
    g.add(arc);
    return g;
  },
  lasso: () => {
    const g = new THREE.Group();
    g.add(cyl(0.03, 0.035, 0.16, mat('#c4a574'), 0, -0.02, 0.03));
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 5, 12), mat('#d8c49a'));
    loop.position.set(0, -0.18, 0.04);
    loop.rotation.x = 0.5;
    g.add(loop);
    return g;
  },
  dart_rifle: () => {
    const g = new THREE.Group();
    const barrel = cyl(0.028, 0.032, 0.72, mat(DARK_WOOD), 0, 0, 0.22, 8);
    barrel.rotation.x = Math.PI / 2;
    g.add(barrel);
    g.add(box(0.06, 0.08, 0.14, mat(WOOD), 0, -0.06, 0.05));
    g.add(cyl(0.012, 0.012, 0.08, mat(IRON, 0.6, 0.4), 0, 0.02, 0.55, 6));
    return g;
  },
  net_gun: () => {
    const g = new THREE.Group();
    const barrel = cyl(0.03, 0.034, 0.55, mat(WOOD), 0, 0, 0.18, 8);
    barrel.rotation.x = Math.PI / 2;
    g.add(barrel);
    g.add(box(0.1, 0.08, 0.12, mat('#5a6a4a'), 0, -0.06, 0.04));
    const net = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), mat('#d0d8c8', 0, 0.95));
    net.position.set(0, 0.02, 0.42);
    g.add(net);
    return g;
  },
  sling: () => {
    const g = new THREE.Group();
    g.add(cyl(0.01, 0.01, 0.35, mat('#8a6a40'), 0, -0.1, 0.02, 5));
    g.add(box(0.08, 0.04, 0.02, mat('#c4a070'), 0, -0.28, 0.02));
    return g;
  },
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
  // G161: held resources / utility — readable props, not a brown stick
  wood: () => {
    const g = new THREE.Group();
    const log = cyl(0.05, 0.055, 0.42, mat(WOOD), 0, -0.12, 0.04, 8);
    log.rotation.z = Math.PI / 2;
    g.add(log);
    g.add(cyl(0.048, 0.048, 0.02, mat('#c4a878'), 0.2, -0.12, 0.04, 8));
    return g;
  },
  stone: () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(0.08, 0), mat('#8a8e92', 0.15, 0.9)));
    g.children[0]!.position.set(0, -0.08, 0.04);
    return g;
  },
  rope: () => {
    const g = new THREE.Group();
    g.add(cyl(0.04, 0.04, 0.14, mat('#c4a574'), 0, -0.04, 0.03, 8));
    g.add(cyl(0.035, 0.035, 0.14, mat('#a88854'), 0.02, -0.04, 0.05, 8));
    return g;
  },
  water_skin: () => {
    const g = new THREE.Group();
    g.add(cyl(0.05, 0.045, 0.2, mat('#6a4a32'), 0, -0.08, 0.03, 8));
    g.add(cyl(0.02, 0.02, 0.06, mat('#8a6a4a'), 0, 0.04, 0.03, 6));
    return g;
  },
  bandage: () => {
    const g = new THREE.Group();
    g.add(box(0.1, 0.04, 0.06, mat('#e8e0d0'), 0, -0.04, 0.03));
    g.add(box(0.02, 0.045, 0.065, mat('#c9452f'), 0, -0.04, 0.03));
    return g;
  },
  scrap: () => {
    const g = new THREE.Group();
    g.add(box(0.1, 0.02, 0.08, mat(IRON, 0.7, 0.4), 0, -0.05, 0.03));
    g.add(box(0.06, 0.03, 0.05, mat('#6a7076', 0.6, 0.5), 0.02, -0.08, 0.04));
    return g;
  },
  meat: () => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 7, 6), mat('#a85848', 0, 0.95)));
    g.children[0]!.position.set(0, -0.08, 0.03);
    g.children[0]!.scale.set(1.2, 0.7, 0.9);
    return g;
  },
  hide: () => {
    const g = new THREE.Group();
    g.add(box(0.16, 0.02, 0.2, mat('#8a5a38'), 0, -0.06, 0.03));
    g.add(box(0.12, 0.015, 0.16, mat('#6a4028'), 0, -0.05, 0.04));
    return g;
  },
  fiber: () => {
    const g = new THREE.Group();
    g.add(cyl(0.035, 0.04, 0.18, mat('#c4b878'), 0, -0.06, 0.03, 7));
    return g;
  },
};

const BUILT = new Map<string, THREE.Object3D>();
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
export const SHAPED_TOOLS = Object.keys(BUILD);
