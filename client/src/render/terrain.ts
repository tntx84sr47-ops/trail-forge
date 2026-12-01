import * as THREE from 'three';
import type { Game } from '../mock-game';

const SIZE = 1600;

export function createTerrain(game: Game, quality: 'low' | 'medium' | 'high'): THREE.Mesh {
  const seg = quality === 'high' ? 180 : quality === 'medium' ? 120 : 80;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const color = new THREE.Color();
  const florida = game.state.mapId === 'florida';

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = game.heightAt(x, z);
    pos.setY(i, y);
    const n = game.heightAt(x + 1.5, z) - game.heightAt(x - 1.5, z);
    const slope = Math.min(1, Math.abs(n) * 0.15);
    if (y < 4.8) color.set(florida ? '#c2b280' : '#6f7a4e');
    else if (y < 10) color.set(florida ? '#5f8a45' : '#3e6a34');
    else if (y < 18) color.set(florida ? '#8a7a55' : '#5a5344');
    else color.set('#9a9a94');
    color.offsetHSL(0, 0, -slope * 0.08);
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
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  return mesh;
}

export function createWater(game: Game): THREE.Mesh {
  const lake = game.state.lake;
  const geo = new THREE.CircleGeometry(92, 64);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: game.state.mapId === 'florida' ? 0x2a8aaa : 0x2a6a78,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.84,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(lake.x, game.heightAt(lake.x + 60, lake.z) - 0.8, lake.z);
  mesh.name = 'lake';
  return mesh;
}

export function createGrass(game: Game, count: number): THREE.InstancedMesh {
  const blade = new THREE.PlaneGeometry(0.12, 0.55, 1, 2);
  blade.translate(0, 0.275, 0);
  const mat = new THREE.MeshStandardMaterial({
    color: game.state.mapId === 'florida' ? 0x6aaa48 : 0x4a7a38,
    side: THREE.DoubleSide,
    roughness: 1,
  });
  const mesh = new THREE.InstancedMesh(blade, mat, count);
  const dummy = new THREE.Object3D();
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 8) {
    guard++;
    const x = (Math.random() - 0.5) * 900;
    const z = (Math.random() - 0.5) * 900;
    const y = game.heightAt(x, z);
    if (y < 5 || y > 16) continue;
    if (Math.hypot(x - game.state.lake.x, z - game.state.lake.z) < 95) continue;
    dummy.position.set(x, y, z);
    dummy.rotation.y = Math.random() * Math.PI;
    const s = 0.7 + Math.random() * 0.8;
    dummy.scale.set(s, s * (0.8 + Math.random() * 0.6), s);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed++, dummy.matrix);
  }
  mesh.count = placed;
  mesh.name = 'grass';
  return mesh;
}

export function createTrees(game: Game, count: number): THREE.Group {
  const group = new THREE.Group();
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.4, 6);
  const crownGeo =
    game.state.mapId === 'florida'
      ? new THREE.SphereGeometry(1.3, 8, 6)
      : new THREE.ConeGeometry(1.4, 3.2, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.95 });
  const crownMat = new THREE.MeshStandardMaterial({
    color: game.state.mapId === 'florida' ? 0x2f7a3a : 0x2f5a34,
    roughness: 0.9,
  });
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, count);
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
    dummy.position.y = y + (game.state.mapId === 'florida' ? 2.8 : 3.6) * s;
    dummy.updateMatrix();
    crownMesh.setMatrixAt(n, dummy.matrix);
    n++;
  }
  trunkMesh.count = n;
  crownMesh.count = n;
  trunkMesh.castShadow = true;
  crownMesh.castShadow = true;
  group.add(trunkMesh, crownMesh);
  group.name = 'trees';
  return group;
}

export function createCampProps(game: Game): THREE.Group {
  const g = new THREE.Group();
  const tent = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 2.2, 4),
    new THREE.MeshStandardMaterial({ color: 0x8b5a3c, roughness: 0.9 }),
  );
  const y = game.heightAt(game.state.camp.x, game.state.camp.z);
  tent.position.set(game.state.camp.x, y + 1.1, game.state.camp.z);
  tent.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.4, 32),
    new THREE.MeshBasicMaterial({ color: 0xc4a15a, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(game.state.camp.x, y + 0.05, game.state.camp.z);
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.2, 10),
    new THREE.MeshStandardMaterial({ color: 0x6a4a30 }),
  );
  pier.position.set(game.state.lake.x - 70, game.heightAt(game.state.lake.x - 70, game.state.lake.z) + 0.3, game.state.lake.z);
  g.add(tent, ring, pier);
  return g;
}
