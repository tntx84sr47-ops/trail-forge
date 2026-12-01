import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildStage, VillageBuildingType } from '@shared/villages/types.ts';
import type { BuildMat } from '../data/buildables';
import { buildingModel, modelKitReady, type BuildingModel } from '../render/models.ts';

const ROOF = new THREE.MeshStandardMaterial({ color: 0x6b3a28, roughness: 0.9, metalness: 0.02 });
const STONE = new THREE.MeshStandardMaterial({ color: 0x8a8882, roughness: 0.92 });
const DOOR = new THREE.MeshStandardMaterial({ color: 0x352418, roughness: 0.95 });
const WIN = new THREE.MeshBasicMaterial({ color: 0x3d5870 });
const WIN_LIT = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
const TIMBER = new THREE.MeshStandardMaterial({ color: 0x5c4030, roughness: 0.9 });
const THATCH = new THREE.MeshStandardMaterial({ color: 0x9a7a48, roughness: 0.95 });

const WALL_HEX = [0xe2cfa8, 0xd8b98a, 0xe8d8b8, 0xc9a273, 0xdcc49c, 0xcdb48c];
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
    walls: s === 'walls' || s === 'roof' || s === 'done',
    roof: s === 'roof' || s === 'done',
    frame: s === 'frame',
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

function facadeMesh(frontZ: number, lit: boolean): THREE.Mesh {
  const winMat = lit ? WIN_LIT : WIN;
  const door = new THREE.BoxGeometry(0.85, 1.55, 0.08);
  const win = new THREE.PlaneGeometry(0.55, 0.62);
  const doorM = new THREE.Mesh(door);
  doorM.position.set(0, 0.78, frontZ);
  const wl = new THREE.Mesh(win);
  wl.position.set(-1.25, 1.55, frontZ);
  const wr = new THREE.Mesh(win);
  wr.position.set(1.25, 1.55, frontZ);
  for (const m of [doorM, wl, wr]) m.updateMatrix();
  const gDoor = door.clone();
  gDoor.applyMatrix4(doorM.matrix);
  const gWl = win.clone();
  gWl.applyMatrix4(wl.matrix);
  const gWr = win.clone();
  gWr.applyMatrix4(wr.matrix);
  const merged = mergeGeometries([gDoor, gWl, gWr], true)!;
  const doorCount = door.attributes.position.count;
  const winCount = win.attributes.position.count;
  merged.groups = [
    { start: 0, count: doorCount, materialIndex: 0 },
    { start: doorCount, count: winCount, materialIndex: 1 },
    { start: doorCount + winCount, count: winCount, materialIndex: 1 },
  ];
  const mesh = new THREE.Mesh(merged, [DOOR, winMat]);
  mesh.castShadow = false;
  return mesh;
}

function cottage(uid: string, lit: boolean, st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  g.name = 'village-house';
  const { walls, roof, frame } = stageFlags(st);
  const wallMat = WALL_PALETTE[uidHash(uid) % WALL_PALETTE.length]!;

  if (frame) {
    const frameBox = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.1, 3.0), TIMBER);
    frameBox.position.y = 1.15;
    g.add(frameBox);
  }
  if (walls) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 3.2), wallMat);
    body.position.y = 1.25;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body, facadeMesh(1.64, lit));
  }
  if (roof) {
    const r = gableRoof(4.4, 3.5, 1.55);
    r.position.y = 2.42;
    g.add(r);
  }
  return g;
}

function barn(st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  const { walls, roof } = stageFlags(st);
  if (walls) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.7, 4.0), WALL_PALETTE[2]!);
    body.position.y = 1.4;
    body.castShadow = true;
    g.add(body, facadeMesh(2.06, false));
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
  const { walls, roof } = stageFlags(st);
  if (walls) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.0, 4.8), WALL_PALETTE[4]!);
    body.position.y = 1.55;
    body.castShadow = true;
    g.add(body, facadeMesh(2.46, true));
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
    g.add(body, facadeMesh(1.74, true));
  }
  if (roof) {
    const r = gableRoof(4.3, 3.6, 1.1);
    r.position.y = 2.25;
    g.add(r);
  }
  return g;
}

function hearth(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.35, 8), STONE);
  ring.position.y = 0.18;
  const fire = new THREE.Mesh(
    new THREE.ConeGeometry(0.35, 0.55, 6),
    new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.9 }),
  );
  fire.position.y = 0.45;
  const lean = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.12, 2.2), THATCH);
  lean.position.set(0, 2.55, -0.4);
  lean.rotation.x = -0.35;
  g.add(ring, fire, lean);
  return g;
}

function tower(st?: BuildStage): THREE.Group {
  const g = new THREE.Group();
  const { walls, roof } = stageFlags(st);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.75, 0.45, 8), STONE);
  base.position.y = 0.22;
  g.add(base);
  if (walls) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 4.5, 8), STONE);
    shaft.position.y = 2.45;
    shaft.castShadow = true;
    g.add(shaft);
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
  const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.1, 5);
  const posts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const p = new THREE.Mesh(postGeo);
    p.position.set(Math.cos(a) * 2, 0.55, Math.sin(a) * 2);
    p.updateMatrix();
    const pg = postGeo.clone();
    pg.applyMatrix4(p.matrix);
    posts.push(pg);
  }
  g.add(new THREE.Mesh(mergeGeometries(posts, true)!, TIMBER));
  return g;
}

/** Kenney-style cottage kit — pitched roofs, doors, emissive windows (no flat brown slabs). */
function glbForType(t: VillageBuildingType, uid: string): BuildingModel | null {
  switch (t) {
    case 'house':
      return (['house_a', 'house_b', 'house_c'] as const)[uidHash(uid) % 3]!;
    case 'warehouse':
    case 'market':
      return 'barn';
    case 'hall':
      return 'hall';
    case 'workshop':
    case 'forge':
      return 'workshop';
    case 'tower':
      return 'tower';
    default:
      return null;
  }
}

export function createNativeBuildingMesh(
  villageType: VillageBuildingType | undefined,
  uid: string,
  stage: BuildStage | undefined,
  mat: BuildMat,
): THREE.Object3D {
  const kind = glbForType(villageType ?? 'house', uid);
  if (kind && stageFlags(stage).roof && modelKitReady()) {
    const g = buildingModel(kind, WALL_HEX[uidHash(uid) % WALL_HEX.length]!);
    if (g) return g;
  }
  const out = createProceduralBuilding(villageType, uid, stage, mat);
  out.userData.fallback = kind !== null && stageFlags(stage).roof;
  return out;
}

function createProceduralBuilding(
  villageType: VillageBuildingType | undefined,
  uid: string,
  stage: BuildStage | undefined,
  mat: BuildMat,
): THREE.Object3D {
  const lit = uidHash(uid) % 4 !== 1;
  const t = villageType ?? 'house';
  switch (t) {
    case 'house':
      return cottage(uid, lit, stage);
    case 'warehouse':
    case 'market':
      return barn(stage);
    case 'hall':
      return hallBuilding(stage);
    case 'workshop':
    case 'forge':
      return workshop(stage);
    case 'hearth':
      return hearth();
    case 'tower':
      return tower(stage);
    case 'field':
      return penField();
    default: {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2, 2.2),
        mat === 'stone' ? STONE : WALL_PALETTE[uidHash(uid) % WALL_PALETTE.length]!,
      );
      body.position.y = 1;
      const g = new THREE.Group();
      g.add(body);
      if (stageFlags(stage).roof) {
        const r = gableRoof(2.5, 2.5, 0.85);
        r.position.y = 2.05;
        g.add(r);
      }
      return g;
    }
  }
}