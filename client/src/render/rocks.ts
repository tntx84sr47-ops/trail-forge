import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { loadModelKit, rockGeometry, rockMaterial, ROCK_VARIANTS } from './models.ts';

export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mapSeed(game: Game, salt: number): number {
  let h = salt | 0;
  for (const ch of game.state.mapId) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return h;
}

/** Textured GLB boulders scattered around camp; one InstancedMesh per rock variant. */
export async function attachGlbRocks(group: THREE.Group, game: Game, count: number): Promise<void> {
  await loadModelKit();
  const camp = game.state.camp;
  const lake = game.state.lake;
  const rnd = seededRng(mapSeed(game, 77));
  const buckets: THREE.Matrix4[][] = Array.from({ length: ROCK_VARIANTS }, () => []);
  const dummy = new THREE.Object3D();
  let guard = 0;
  let n = 0;
  while (n < count && guard++ < count * 25) {
    const ang = rnd() * Math.PI * 2;
    const r = 9 + Math.pow(rnd(), 0.8) * 190;
    const x = camp.x + Math.cos(ang) * r;
    const z = camp.z + Math.sin(ang) * r;
    const y = game.heightAt(x, z);
    if (y < 5.2 || Math.hypot(x - lake.x, z - lake.z) < 96) continue;
    const big = rnd() < 0.18;
    const s = big ? 1.5 + rnd() * 1.4 : 0.45 + rnd() * 0.85;
    dummy.position.set(x, y - 0.06 * s, z);
    dummy.rotation.set((rnd() - 0.5) * 0.25, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.25);
    dummy.scale.set(s * (0.9 + rnd() * 0.3), s * (0.8 + rnd() * 0.4), s * (0.9 + rnd() * 0.3));
    dummy.updateMatrix();
    buckets[Math.floor(rnd() * ROCK_VARIANTS)]!.push(dummy.matrix.clone());
    n++;
  }
  buckets.forEach((mats, i) => {
    const geo = rockGeometry(i);
    if (!geo || !mats.length) return;
    const mesh = new THREE.InstancedMesh(geo, rockMaterial(), mats.length);
    mats.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.name = 'glb-rocks';
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
}
