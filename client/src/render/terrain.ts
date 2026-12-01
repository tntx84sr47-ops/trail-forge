import * as THREE from 'three';
import type { Game } from '../mock-game';

const SIZE = 1600;
const SEG = 160;

export function createTerrain(game: Game): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = game.heightAt(x, z);
    pos.setY(i, y);

    // Simple splat-by-height / slope tint
    const n = game.heightAt(x + 1.5, z) - game.heightAt(x - 1.5, z);
    const slope = Math.min(1, Math.abs(n) * 0.15);
    if (y < 4.5) color.setRGB(0.45, 0.5, 0.32);
    else if (y < 10) color.setRGB(0.28 + slope * 0.1, 0.42, 0.22);
    else if (y < 18) color.setRGB(0.36, 0.34, 0.28);
    else color.setRGB(0.55, 0.55, 0.52);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'terrain';
  return mesh;
}

export function createWater(game: Game): THREE.Mesh {
  const lake = game.state.lake;
  const geo = new THREE.CircleGeometry(92, 64);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2a6a78,
    roughness: 0.18,
    metalness: 0.08,
    transparent: true,
    opacity: 0.82,
  });
  const mesh = new THREE.Mesh(geo, mat);
  const y = game.heightAt(lake.x + 60, lake.z) - 0.8;
  mesh.position.set(lake.x, y, lake.z);
  mesh.receiveShadow = true;
  mesh.name = 'lake';
  return mesh;
}

/** Cheap grass blades as InstancedMesh */
export function createGrass(game: Game, count = 40000): THREE.InstancedMesh {
  const blade = new THREE.PlaneGeometry(0.12, 0.55, 1, 2);
  blade.translate(0, 0.275, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x4a7a38,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  const mesh = new THREE.InstancedMesh(blade, mat, count);
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 8) {
    guard++;
    const x = (Math.random() - 0.5) * 900;
    const z = (Math.random() - 0.5) * 900;
    const y = game.heightAt(x, z);
    if (y < 5 || y > 16) continue;
    const dx = x - game.state.lake.x;
    const dz = z - game.state.lake.z;
    if (Math.hypot(dx, dz) < 95) continue;
    dummy.position.set(x, y, z);
    dummy.rotation.y = Math.random() * Math.PI;
    const s = 0.7 + Math.random() * 0.8;
    dummy.scale.set(s, s * (0.8 + Math.random() * 0.6), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed++, dummy.matrix);
  }
  mesh.count = placed;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  mesh.name = 'grass';
  return mesh;
}

export function createTrees(game: Game, count = 220): THREE.Group {
  const group = new THREE.Group();
  group.name = 'trees';
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6);
  const crownGeo = new THREE.ConeGeometry(1.4, 3.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.95 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x2f5a34, roughness: 0.9 });
  const birchMat = new THREE.MeshStandardMaterial({ color: 0x3f6a40, roughness: 0.85 });

  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crownMesh = new THREE.InstancedMesh(crownGeo, pineMat, count);
  const dummy = new THREE.Object3D();
  let n = 0;
  let guard = 0;
  while (n < count && guard < count * 20) {
    guard++;
    const x = (Math.random() - 0.5) * 1100;
    const z = (Math.random() - 0.5) * 1100;
    if (Math.hypot(x, z) < 28) continue;
    const y = game.heightAt(x, z);
    if (y < 6 || y > 20) continue;
    if (Math.hypot(x - game.state.lake.x, z - game.state.lake.z) < 105) continue;
    const s = 0.8 + Math.random() * 1.1;
    dummy.position.set(x, y + 1.2 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = Math.random() * Math.PI;
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(n, dummy.matrix);
    dummy.position.y = y + (2.4 + 1.4) * s;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    crownMesh.setMatrixAt(n, dummy.matrix);
    n++;
  }
  trunkMesh.count = n;
  crownMesh.count = n;
  trunkMesh.castShadow = true;
  crownMesh.castShadow = true;
  crownMesh.material = Math.random() > 0.5 ? pineMat : birchMat;
  group.add(trunkMesh, crownMesh);
  return group;
}
