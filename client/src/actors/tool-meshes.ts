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
  // Hotbar tools — chunky readable silhouettes (play-cam distance), never a brown stick.
  axe: () => {
    const g = new THREE.Group();
    g.add(cyl(0.028, 0.034, 0.58, mat(WOOD), 0, -0.2, 0.02));
    g.add(cyl(0.036, 0.036, 0.06, mat(DARK_WOOD), 0, 0.06, 0.02)); // grip wrap
    const blade = box(0.055, 0.2, 0.26, mat(IRON, 0.7, 0.35), 0.04, -0.48, 0.06);
    blade.rotation.z = 0.18;
    g.add(blade);
    // Cutting edge flare
    g.add(box(0.03, 0.16, 0.04, mat('#c4c8cc', 0.8, 0.28), 0.08, -0.48, 0.16));
    g.add(box(0.03, 0.08, 0.05, mat(IRON, 0.75, 0.32), -0.02, -0.48, 0.05)); // poll
    return g;
  },
  pick: () => {
    const g = new THREE.Group();
    g.add(cyl(0.026, 0.032, 0.58, mat(WOOD), 0, -0.18, 0.02));
    g.add(box(0.36, 0.06, 0.06, mat(IRON, 0.75, 0.35), 0, -0.48, 0.04));
    g.add(box(0.06, 0.06, 0.14, mat(IRON, 0.75, 0.32), 0.16, -0.48, 0.08));
    g.add(box(0.05, 0.05, 0.12, mat(IRON, 0.75, 0.32), -0.16, -0.48, 0.07));
    return g;
  },
  sickle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.022, 0.028, 0.28, mat(WOOD), 0, -0.06, 0.02));
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 6, 14, Math.PI * 1.2), mat(IRON, 0.75, 0.32));
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = -0.4;
    arc.position.set(0.03, -0.26, 0.05);
    g.add(arc);
    return g;
  },
  lasso: () => {
    const g = new THREE.Group();
    g.add(cyl(0.04, 0.045, 0.2, mat('#c4a574'), 0, -0.03, 0.03));
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 6, 14), mat('#d8c49a'));
    loop.position.set(0, -0.22, 0.05);
    loop.rotation.x = 0.5;
    g.add(loop);
    return g;
  },
  dart_rifle: () => {
    const g = new THREE.Group();
    const barrel = cyl(0.032, 0.038, 0.82, mat(DARK_WOOD), 0, 0, 0.26, 10);
    barrel.rotation.x = Math.PI / 2;
    g.add(barrel);
    g.add(box(0.08, 0.1, 0.18, mat(WOOD), 0, -0.08, 0.06));
    g.add(cyl(0.016, 0.016, 0.1, mat(IRON, 0.65, 0.35), 0, 0.03, 0.64, 8));
    g.add(box(0.04, 0.04, 0.08, mat(IRON, 0.6, 0.4), 0, 0.06, 0.2)); // sight
    return g;
  },
  net_gun: () => {
    const g = new THREE.Group();
    const barrel = cyl(0.036, 0.04, 0.62, mat(WOOD), 0, 0, 0.2, 10);
    barrel.rotation.x = Math.PI / 2;
    g.add(barrel);
    g.add(box(0.12, 0.1, 0.14, mat('#5a6a4a'), 0, -0.08, 0.05));
    const net = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat('#d0d8c8', 0, 0.95));
    net.position.set(0, 0.02, 0.48);
    g.add(net);
    return g;
  },
  sling: () => {
    const g = new THREE.Group();
    g.add(cyl(0.014, 0.014, 0.4, mat('#8a6a40'), 0, -0.12, 0.02, 6));
    g.add(box(0.1, 0.05, 0.03, mat('#c4a070'), 0, -0.32, 0.02));
    return g;
  },
  hammer: () => {
    const g = new THREE.Group();
    g.add(cyl(0.028, 0.034, 0.48, mat(WOOD), 0, -0.16, 0.02));
    g.add(box(0.09, 0.09, 0.22, mat(IRON, 0.75, 0.4), 0, -0.4, 0.05));
    g.add(box(0.1, 0.04, 0.05, mat(IRON, 0.75, 0.32), 0, -0.4, 0.16)); // face
    return g;
  },
  needle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.006, 0.003, 0.14, mat('#d8dbe0', 0.85, 0.28), 0, -0.07, 0.03, 6));
    const th = cyl(0.004, 0.004, 0.26, mat('#c9452f', 0, 0.9), 0, 0.02, -0.07, 5);
    th.rotation.x = 1.1;
    g.add(th);
    return g;
  },
  knife: () => {
    const g = new THREE.Group();
    g.add(box(0.045, 0.14, 0.04, mat(DARK_WOOD), 0, -0.02, 0.03));
    g.add(box(0.06, 0.02, 0.05, mat(IRON, 0.6, 0.4), 0, -0.08, 0.035)); // guard
    g.add(box(0.018, 0.2, 0.05, mat('#c4c8cc', 0.8, 0.28), 0, -0.2, 0.04));
    return g;
  },
  spoon: () => {
    const g = new THREE.Group();
    g.add(cyl(0.016, 0.02, 0.48, mat(WOOD), 0, -0.16, 0.02));
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(WOOD));
    bowl.position.set(0, -0.42, 0.02);
    bowl.rotation.x = Math.PI;
    g.add(bowl);
    return g;
  },
  pestle: () => {
    const g = new THREE.Group();
    g.add(cyl(0.028, 0.05, 0.36, mat('#9a948a', 0, 0.95), 0, -0.14, 0.03));
    return g;
  },
  scraper: () => {
    const g = new THREE.Group();
    g.add(cyl(0.024, 0.024, 0.26, mat(DARK_WOOD), 0, -0.06, 0.02));
    g.add(box(0.2, 0.06, 0.016, mat('#b9bcbf', 0.75, 0.35), 0, -0.22, 0.02));
    return g;
  },
  // Held resources / utility — readable props, not a brown stick
  wood: () => {
    const g = new THREE.Group();
    const log = cyl(0.065, 0.07, 0.5, mat(WOOD), 0, -0.14, 0.05, 10);
    log.rotation.z = Math.PI / 2;
    g.add(log);
    g.add(cyl(0.062, 0.062, 0.025, mat('#c4a878'), 0.24, -0.14, 0.05, 10));
    g.add(cyl(0.062, 0.062, 0.025, mat('#c4a878'), -0.24, -0.14, 0.05, 10));
    return g;
  },
  stone: () => {
    const g = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1, 0), mat('#8a8e92', 0.15, 0.9));
    rock.position.set(0, -0.1, 0.05);
    g.add(rock);
    return g;
  },
  rope: () => {
    const g = new THREE.Group();
    g.add(cyl(0.05, 0.05, 0.18, mat('#c4a574'), 0, -0.05, 0.04, 10));
    g.add(cyl(0.045, 0.045, 0.18, mat('#a88854'), 0.03, -0.05, 0.06, 10));
    g.add(cyl(0.04, 0.04, 0.16, mat('#d4b888'), -0.02, -0.05, 0.07, 10));
    return g;
  },
  water_skin: () => {
    const g = new THREE.Group();
    g.add(cyl(0.06, 0.055, 0.24, mat('#6a4a32'), 0, -0.1, 0.04, 10));
    g.add(cyl(0.025, 0.025, 0.08, mat('#8a6a4a'), 0, 0.05, 0.04, 8));
    g.add(box(0.04, 0.03, 0.02, mat('#c4a574'), 0, 0.08, 0.04));
    return g;
  },
  bandage: () => {
    const g = new THREE.Group();
    g.add(box(0.12, 0.05, 0.08, mat('#e8e0d0'), 0, -0.05, 0.04));
    g.add(box(0.025, 0.055, 0.085, mat('#c9452f'), 0, -0.05, 0.04));
    return g;
  },
  scrap: () => {
    const g = new THREE.Group();
    g.add(box(0.12, 0.025, 0.1, mat(IRON, 0.75, 0.35), 0, -0.06, 0.04));
    g.add(box(0.07, 0.04, 0.06, mat('#6a7076', 0.65, 0.45), 0.03, -0.1, 0.05));
    return g;
  },
  meat: () => {
    const g = new THREE.Group();
    const hunk = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 7), mat('#a85848', 0, 0.95));
    hunk.position.set(0, -0.1, 0.04);
    hunk.scale.set(1.3, 0.75, 0.95);
    g.add(hunk);
    return g;
  },
  hide: () => {
    const g = new THREE.Group();
    g.add(box(0.2, 0.025, 0.24, mat('#8a5a38'), 0, -0.07, 0.04));
    g.add(box(0.15, 0.02, 0.18, mat('#6a4028'), 0, -0.055, 0.05));
    return g;
  },
  fiber: () => {
    const g = new THREE.Group();
    g.add(cyl(0.045, 0.05, 0.22, mat('#c4b878'), 0, -0.08, 0.04, 8));
    g.add(cyl(0.04, 0.04, 0.2, mat('#a89858'), 0.03, -0.08, 0.05, 8));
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
