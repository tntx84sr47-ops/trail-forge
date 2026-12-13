/**
 * Starter camp lean-to (A-frame) — readable shelter at third-person camp cam.
 * Matches painted tent_small + ChatGPT T-start-camp brief (open doorway, poles, floor, bedroll).
 *
 * Root bug of the old camp.ts tent: side "walls" were PlaneGeometry in XY with only
 * rotation.z — zero depth along Z — so ends floated and the silhouette looked like
 * torn striped cardboard, not a shelter.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintedMaterial, boxProject } from './models.ts';

const W = 2.8;
const D = 3.4;
const H = 2.15;
const HALF_W = W / 2;
const HALF_D = D / 2;

function canvasTex(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#d4c094';
  c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = i % 2 ? 'rgba(160,130,85,.18)' : 'rgba(100,75,45,.1)';
    c.fillRect(8 + i * 24, 0, 14, 128);
  }
  c.strokeStyle = 'rgba(70,48,28,.4)';
  c.lineWidth = 4;
  c.strokeRect(3, 3, 122, 122);
  for (let j = 0; j < 128; j += 5) {
    c.fillStyle = `rgba(55,38,20,${0.025 + (j % 8) * 0.006})`;
    c.fillRect(0, j, 128, 2);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/** W19: same-material parts in the tent's space, uvs kept (box-projected wood, plain cloth ends). */
function bakeKeep(parts: THREE.Mesh[], material: THREE.Material, name: string): THREE.Mesh {
  const geos = parts.map((m) => {
    m.updateMatrix();
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, material);
  for (const g of geos) g.dispose();
  mesh.name = name;
  mesh.castShadow = parts.some((p) => p.castShadow);
  mesh.receiveShadow = parts.some((p) => p.receiveShadow);
  return mesh;
}

/** W19: plain-colour parts as one vertex-coloured mesh. */
function bakeColours(parts: THREE.Mesh[], name: string): THREE.Mesh {
  const geos = parts.map((m) => {
    m.updateMatrix();
    const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const c = (m.material as THREE.MeshStandardMaterial).color;
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const beddingMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  beddingMat.userData.tfWetKind = 4;
  const mesh = new THREE.Mesh(mergeGeometries(geos, false)!, beddingMat);
  for (const g of geos) g.dispose();
  mesh.name = name;
  return mesh; // like the bedroll / pack it replaces: no shadow calls
}

function bake(parts: THREE.Mesh[], material: THREE.Material, project = false): THREE.Mesh {
  const geos = parts.map((m) => {
    m.updateMatrix();
    const base = m.geometry.clone();
    base.applyMatrix4(m.matrix);
    const flat = base.index ? base.toNonIndexed() : base;
    if (flat !== base) base.dispose();
    for (const k of Object.keys(flat.attributes)) if (k !== 'position' && k !== 'normal') flat.deleteAttribute(k);
    return flat;
  });
  const merged = mergeGeometries(geos, false)!;
  for (const q of geos) q.dispose();
  if (project) boxProject(merged, 0.9);
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function roofPanel(sign: number): THREE.BufferGeometry {
  // Thick A-frame slab with real Z-depth (old bug was XY planes → zero depth).
  // Box starts vertical along Y; pitch = angle FROM VERTICAL so eaves go out and
  // the ridge meets at the top. G152 used atan2(H, HALF_W) (from horizontal) with
  // the wrong sign → inverted V / butterfly roof.
  const roofLen = Math.hypot(HALF_W, H) + 0.08; // slight ground overlap
  const pitch = Math.atan2(HALF_W, H);
  const slab = new THREE.BoxGeometry(0.08, roofLen, D * 0.98, 1, 1, 1);
  // Left (sign=-1): tip toward +X → rotateZ(-pitch); right: tip toward -X → +pitch.
  slab.rotateZ(sign * pitch);
  slab.translate(sign * (HALF_W / 2), H / 2, 0);
  return slab;
}

function endClosed(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-HALF_W, 0.02, 0, HALF_W, 0.02, 0, 0, H, 0]), 3),
  );
  g.computeVertexNormals();
  return g;
}

/** Open doorway: left + right flaps, clear triangular entrance in the middle. */
function endOpen(): THREE.BufferGeometry {
  const gap = 0.62;
  const L = new THREE.BufferGeometry();
  L.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-HALF_W, 0.02, 0, -gap, 0.02, 0, 0, H, 0]), 3),
  );
  L.computeVertexNormals();
  const R = new THREE.BufferGeometry();
  R.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([gap, 0.02, 0, HALF_W, 0.02, 0, 0, H, 0]), 3),
  );
  R.computeVertexNormals();
  const merged = mergeGeometries([L, R], false)!;
  L.dispose();
  R.dispose();
  return merged;
}

/**
 * Build the starter A-frame lean-to at local origin (ridge along Z, door at +Z).
 * Caller positions/rotates the returned group at camp.
 */
export function createStarterShelter(): THREE.Group {
  const tent = new THREE.Group();
  tent.name = 'camp-tent';

  const cloth = new THREE.MeshStandardMaterial({
    map: canvasTex(),
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  cloth.userData.tfWetKind = 1;
  const endCloth = new THREE.MeshStandardMaterial({
    color: 0xcbb892,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  endCloth.userData.tfWetKind = 1;
  const wood = paintedMaterial('wood_planks', 0xffffff, false);
  const poleMat = paintedMaterial('log_wall', 0xe5c8a8, false);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0x6a4a28, roughness: 0.95 });

  // Match roofPanel: angle from vertical so poles lean inward to the ridge.
  const pitch = Math.atan2(HALF_W, H);

  const wallL = new THREE.Mesh(roofPanel(-1), cloth);
  wallL.name = 'tent-wall-l';
  wallL.castShadow = wallL.receiveShadow = true;
  const wallR = new THREE.Mesh(roofPanel(1), cloth);
  wallR.name = 'tent-wall-r';
  wallR.castShadow = wallR.receiveShadow = true;

  const floor = new THREE.Mesh(boxProject(new THREE.PlaneGeometry(W * 0.92, D * 0.92), 1.2), wood);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.03, 0);
  floor.name = 'tent-floor';
  floor.receiveShadow = true;

  const back = new THREE.Mesh(endClosed(), endCloth);
  back.position.set(0, 0, -HALF_D + 0.01);
  back.castShadow = true;
  const front = new THREE.Mesh(endOpen(), endCloth);
  front.position.set(0, 0, HALF_D - 0.01);
  front.castShadow = true;

  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, D + 0.2, 8), poleMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, H - 0.02, 0);

  const poles: THREE.Mesh[] = [];
  const addA = (z: number) => {
    for (const sign of [-1, 1] as const) {
      const len = Math.hypot(HALF_W, H) + 0.1;
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, len, 8), poleMat);
      p.position.set(sign * (HALF_W / 2), H / 2, z);
      p.rotation.z = sign * pitch;
      poles.push(p);
    }
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.02, 6, 12), ropeMat);
    knot.position.set(0, H - 0.02, z);
    knot.rotation.y = Math.PI / 2;
    poles.push(knot);
  };
  addA(HALF_D - 0.06);
  addA(-HALF_D + 0.06);

  for (const z of [-HALF_D * 0.5, HALF_D * 0.5]) {
    for (const sign of [-1, 1] as const) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.55, 6), poleMat);
      stake.position.set(sign * (HALF_W + 0.14), 0.18, z);
      stake.rotation.z = sign * 0.4;
      poles.push(stake);
    }
  }

  const bedroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 1.05, 10),
    new THREE.MeshStandardMaterial({ color: 0x4a5a3a, roughness: 0.9 }),
  );
  (bedroll.material as THREE.MeshStandardMaterial).userData.tfWetKind = 4;
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(-0.35, 0.16, -0.55);
  const pack = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.28, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.88 }),
  );
  (pack.material as THREE.MeshStandardMaterial).userData.tfWetKind = 4;
  pack.position.set(0.55, 0.2, -0.7);
  const crate = new THREE.Mesh(boxProject(new THREE.BoxGeometry(0.45, 0.38, 0.45), 1), wood);
  crate.position.set(0.7, 0.22, 0.35);
  const lanternPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.1, 6), poleMat);
  lanternPole.position.set(-HALF_W + 0.28, 0.55, HALF_D - 0.25);
  const lantern = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.2, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xc7a76c, emissive: 0xffb64e, emissiveIntensity: 0.35, roughness: 0.5 }),
  );
  lantern.position.set(-HALF_W + 0.28, 1.15, HALF_D - 0.25);

  // W19: 11 → 7 draw calls. The two textured cloth walls stay their own named meshes (e2e g152 / g155 read them).
  tent.add(
    wallL,
    wallR,
    bakeKeep([front, back], endCloth, 'tent-ends'),
    bake([ridge, ...poles, lanternPole], poleMat, true),
    bakeKeep([floor, crate], wood, 'tent-floor'),
    bakeColours([bedroll, pack], 'tent-bedding'),
    lantern,
  );
  return tent;
}
