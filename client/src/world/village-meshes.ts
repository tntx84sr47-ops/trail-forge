import * as THREE from 'three';
import type { BuildStage, VillageBuildingType } from '@shared/villages/types.ts';
import type { BuildMat } from '../data/buildables';

const ROOF = new THREE.MeshStandardMaterial({ color: 0x6b3a28, roughness: 0.9, metalness: 0.02 });
const STONE = new THREE.MeshStandardMaterial({ color: 0x8a8882, roughness: 0.92 });
const DOOR = new THREE.MeshStandardMaterial({ color: 0x352418, roughness: 0.95 });
const WIN = new THREE.MeshBasicMaterial({ color: 0x3d5870 });
const WIN_LIT = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
const TIMBER = new THREE.MeshStandardMaterial({ color: 0x5c4030, roughness: 0.9 });
const THATCH = new THREE.MeshStandardMaterial({ color: 0x9a7a48, roughness: 0.95 });

const WALL_PALETTE = [0xc8a882, 0xb89068, 0xd4b896, 0xa07850, 0xccb090, 0xbea078].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.86, metalness: 0.01 }),
);

function uidHash(uid: string): number {
  let h = 0;
  for (let i = 0; i < uid.length; i++) h = (h * 31 + uid.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function stageFlags(stage?: BuildStage) {
  const s = stage ?? 'done';
  return {
    foundation: s === 'plan' || s === 'foundation' || s === 'frame' || s === 'walls' || s === 'roof' || s === 'done',
    frame: s === 'frame' || s === 'walls' || s === 'roof' || s === 'done',
    walls: s === 'walls' || s === 'roof' || s === 'done',
    roof: s === 'roof' || s === 'done',
    scaffold: s === 'plan' || s === 'foundation' || s === 'frame',
  };
}

function gableRoof(w: number, d: number, rise: number): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  const hw = w / 2;
  const hd = d / 2;
  const pos = new Float32Array([
    -hw, 0, -hd, hw, 0, -hd, 0, rise, 0, -hw, 0, hd, hw, 0, hd, 0, rise, 0,
    -hw, 0, -hd, 0, rise, 0, hw, 0, -hd, -hw, 0, hd, 0, rise, 0, hw, 0, hd,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, ROOF);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function addWindow(g: THREE.Group, x: number, y: number, z: number, ry: number, lit: boolean) {
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.62), lit ? WIN_LIT : WIN);
  pane.position.set(x, y, z);
  pane.rotation.y = ry;
  g.add(pane);
}

function addDoor(g: THREE.Group, z: number) {
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, 0.08), DOOR);
  door.position.set(0, 0.78, z);
  g.add(door);
}

function cottage(uid: string, lit: boolean, st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village-house';
  const { foundation, walls, roof, scaffold } = stageFlags(st);
  const wallMat = WALL_PALETTE[uidHash(uid) % WALL_PALETTE.length]!;

  if (foundation) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 3.6), STONE);
    slab.position.y = 0.11;
    slab.receiveShadow = true;
    g.add(slab);
  }
  if (scaffold && !walls) {
    for (const sx of [-1.6, 1.6]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.12), TIMBER);
      post.position.set(sx, 1.2, 1.5);
      g.add(post);
      const post2 = post.clone();
      post2.position.z = -1.5;
      g.add(post2);
    }
  }
  if (walls) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.35, 3.2), wallMat);
    body.position.y = 1.3;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.82, 0.18, 3.22), TIMBER);
    band.position.y = 2.52;
    g.add(band);
    addDoor(g, 1.64);
    addWindow(g, -1.25, 1.55, 1.62, 0, lit);
    addWindow(g, 1.25, 1.55, 1.62, 0, lit && uidHash(uid) % 3 === 0);
    addWindow(g, 0, 1.55, -1.62, Math.PI, false);
  }
  if (roof) {
    const r = gableRoof(4.4, 3.5, 1.55);
    r.position.y = 2.42;
    g.add(r);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.35), STONE);
    chimney.position.set(1.1, 3.35, -0.6);
    g.add(chimney);
  }
  return g;
}

function barn(st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village-warehouse';
  const { walls, roof } = stageFlags(st);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.2, 4.4), STONE);
  slab.position.y = 0.1;
  g.add(slab);
  if (walls) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.6, 4.0), WALL_PALETTE[2]!);
    body.position.y = 1.4;
    body.castShadow = true;
    g.add(body);
    addDoor(g, 2.06);
    const loft = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.1), TIMBER);
    loft.position.set(0, 2.15, 2.06);
    g.add(loft);
  }
  if (roof) {
    const r = gableRoof(5.4, 4.5, 1.35);
    r.position.y = 2.65;
    g.add(r);
  }
  return g;
}

function hallBuilding(st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village-hall';
  const { walls, roof } = stageFlags(st);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.22, 5.2), STONE);
  slab.position.y = 0.11;
  g.add(slab);
  if (walls) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.0, 4.8), WALL_PALETTE[4]!);
    body.position.y = 1.55;
    body.castShadow = true;
    g.add(body);
    addDoor(g, 2.46);
    addWindow(g, -2, 1.85, 2.46, 0, true);
    addWindow(g, 2, 1.85, 2.46, 0, true);
  }
  if (roof) {
    const r = gableRoof(6.5, 5.2, 2.0);
    r.position.y = 3.05;
    g.add(r);
  }
  return g;
}

function workshop(st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  const { walls, roof } = stageFlags(st);
  if (walls) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.2, 3.4), WALL_PALETTE[1]!);
    body.position.y = 1.15;
    g.add(body);
    addDoor(g, 1.74);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.75, 0.85), TIMBER);
    bench.position.set(-0.8, 0.38, 0.4);
    g.add(bench);
  }
  if (roof) {
    const r = gableRoof(4.3, 3.6, 1.1);
    r.position.y = 2.25;
    g.add(r);
  }
  return g;
}

function hearth(st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  const { walls, roof } = stageFlags(st);
  if (walls) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.35, 8), STONE);
    ring.position.y = 0.18;
    g.add(ring);
    const fire = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 0.55, 6),
      new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.9 }),
    );
    fire.position.y = 0.45;
    g.add(fire);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6), TIMBER);
    post.position.set(0, 1.3, -1.1);
    g.add(post);
    const lean = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 2.2), THATCH);
    lean.position.set(0, 2.55, -0.4);
    lean.rotation.x = -0.35;
    g.add(lean);
  }
  if (roof) void roof;
  return g;
}

function tower(st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  const { walls, roof } = stageFlags(st);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.4, 8), STONE);
  base.position.y = 0.2;
  g.add(base);
  if (walls) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 4.5, 8), STONE);
    shaft.position.y = 2.45;
    shaft.castShadow = true;
    g.add(shaft);
    addWindow(g, 1.36, 2.8, 0, Math.PI / 2, false);
  }
  if (roof) {
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.4, 8), ROOF);
    cap.position.y = 5.2;
    g.add(cap);
  }
  return g;
}

function penField(): THREE.Group {
  const g = new THREE.Group();
  const plot = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.08, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x5a4a30, roughness: 0.95 }),
  );
  plot.position.y = 0.04;
  g.add(plot);
  for (let i = 0; i < 4; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.1, 5), TIMBER);
    const a = (i / 4) * Math.PI * 2;
    post.position.set(Math.cos(a) * 2, 0.55, Math.sin(a) * 2);
    g.add(post);
  }
  return g;
}

/** Kenney-style cottage kit — pitched roofs, doors, emissive windows (no flat brown slabs). */
export function createNativeBuildingMesh(
  villageType: VillageBuildingType | undefined,
  uid: string,
  stage: BuildStage | undefined,
  mat: BuildMat,
): THREE.Object3D {
  const lit = uidHash(uid) % 4 !== 1;
  const t = villageType ?? 'house';
  let g: THREE.Group;
  switch (t) {
    case 'house':
      g = cottage(uid, lit, stage);
      break;
    case 'warehouse':
    case 'market':
      g = barn(stage);
      break;
    case 'hall':
      g = hallBuilding(stage);
      break;
    case 'workshop':
    case 'forge':
      g = workshop(stage);
      break;
    case 'hearth':
      g = hearth(stage);
      break;
    case 'tower':
      g = tower(stage);
      break;
    case 'field':
    case 'pen':
      g = penField();
      break;
  default: {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 2, 2.2),
      mat === 'stone' ? STONE : WALL_PALETTE[uidHash(uid) % WALL_PALETTE.length]!,
    );
    body.position.y = 1;
    g = new THREE.Group();
    g.add(body);
    if (stageFlags(stage).roof) {
      const r = gableRoof(2.5, 2.5, 0.85);
      r.position.y = 2.05;
      g.add(r);
    }
    break;
  }
  }
  return g;
}