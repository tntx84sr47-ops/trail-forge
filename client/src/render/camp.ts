import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { paintedMaterial, boxProject } from './models.ts';
import { createStarterShelter } from './starter-shelter.ts';
import { upgradeCampfire } from './campfire-fx.ts'; // ==== LIVEOPS ==== GFX-CAMPFIRE-FX

/** Extracted from terrain.ts. Names used by main's fire/smoke update are preserved. */
export function createCampProps(game: Game): THREE.Group {
  const g = new THREE.Group();
  g.name = 'camp-props';
  const cx = game.state.camp.x,
    cz = game.state.camp.z,
    y = game.heightAt(cx, cz);

  // G152: coherent A-frame lean-to (ChatGPT T-start-camp) — no gold ring, real depth
  const tent = createStarterShelter();
  tent.position.set(cx, y, cz);
  tent.rotation.y = 0.35;

  const wood = paintedMaterial('wood_planks', 0xffffff, false);
  const bake = (parts: THREE.Mesh[], material: THREE.Material, project = false) => {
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
  };

  const pier = new THREE.Mesh(boxProject(new THREE.BoxGeometry(2, 0.2, 10), 1.4), wood);
  pier.position.set(game.state.lake.x - 70, game.heightAt(game.state.lake.x - 70, game.state.lake.z) + 0.3, game.state.lake.z);
  pier.receiveShadow = true;

  const fire = new THREE.Group();
  fire.name = 'campfire';
  fire.position.set(cx + 2.6, y, cz - 1.4);
  const stoneGeo = new THREE.DodecahedronGeometry(0.22, 0),
    stoneMat = paintedMaterial('stone_wall', 0xe8e0d4, false);
  const stones: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(stoneGeo, stoneMat),
      a = (i / 5) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55);
    s.scale.setScalar(0.7 + (i % 3) * 0.15);
    stones.push(s);
  }
  fire.add(bake(stones, stoneMat, true));
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.7, 6),
    new THREE.MeshBasicMaterial({ color: 0xffa028, transparent: true, opacity: 0.85 }),
  );
  flame.position.y = 0.45;
  flame.name = 'flame';
  const glow = new THREE.PointLight(0xff9030, 1.6, 14, 2);
  glow.position.y = 0.6;
  glow.castShadow = false;
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xc8c8c8,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18 + i * 0.04, 6, 5), smokeMat.clone());
    puff.position.set((i % 2) * 0.08, 0.9 + i * 0.35, 0);
    puff.name = `smoke-${i}`;
    fire.add(puff);
  }
  fire.add(flame, glow);
  upgradeCampfire(fire); // ==== LIVEOPS ==== GFX-CAMPFIRE-FX: shader flame, embers, smoke, glowing char logs (?firefx=0 = old)
  g.add(tent, pier, fire);
  return g;
}
