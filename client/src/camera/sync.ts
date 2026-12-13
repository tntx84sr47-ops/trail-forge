/**
 * Each frame: solids the boom must not sit inside, and crowns that cover the hero.
 * Cover is read by the rig on the next update. ?cam=0 restores every crown.
 */
import * as THREE from 'three';
import type { Game } from '@shared/index.ts';
import type { Sphere } from '@shared/camera-play.ts';
import { camOn } from '../ui/play-flags.ts';
import { fadeTreesBetween } from './tree-fade.ts';
import { setVeil } from '../render/veil.ts';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();

export const camProbe = {
  faded: 0,
  solids: 0,
  boom: 0,
  x: 0,
  y: 0,
  z: 0,
  hit: 99,
  fov: 60,
  tree: null as { x: number; y: number; z: number } | null,
};

if (typeof window !== 'undefined') {
  (window as unknown as { __tfCam: typeof camProbe }).__tfCam = camProbe;
}

function nearestTree(root: THREE.Object3D, hx: number, hz: number): { x: number; y: number; z: number } | null {
  let best: { x: number; y: number; z: number } | null = null;
  let bestD = 80 * 80;
  root.traverse((o) => {
    const mesh = o as THREE.InstancedMesh;
    if (!mesh.isInstancedMesh) return;
    if (mesh.name === 'tree-colliders' || mesh.name === 'tree-impostors') return;
    const n = mesh.count;
    for (let i = 0; i < n; i++) {
      mesh.getMatrixAt(i, _m);
      _p.setFromMatrixPosition(_m);
      const d = ( _p.x - hx) * (_p.x - hx) + (_p.z - hz) * (_p.z - hz);
      if (d < bestD && d > 1) {
        bestD = d;
        best = { x: _p.x, y: _p.y, z: _p.z };
      }
    }
  });
  return best;
}

type Near = Sphere & { d: number };

function consider(out: Near[], x: number, y: number, z: number, r: number, hx: number, hz: number): void {
  const d = (x - hx) * (x - hx) + (z - hz) * (z - hz);
  if (d > 18 * 18) return;
  out.push({ x, y, z, r, d });
}

export function syncCamPlay(game: Game, rig: { cover: Sphere[]; camera: THREE.PerspectiveCamera }, trees: THREE.Object3D): void {
  const p = game.state.player.position;
  const on = camOn();
  const cover = rig.cover;
  cover.length = 0;
  camProbe.tree = nearestTree(trees, p.x, p.z);
  if (on) {
    const near: Near[] = [];
    trees.traverse((o) => {
      const mesh = o as THREE.InstancedMesh;
      if (!mesh.isInstancedMesh || mesh.name === 'tree-colliders' || mesh.name === 'tree-impostors') return;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, _m);
        _p.setFromMatrixPosition(_m);
        consider(near, _p.x, _p.y + 1.5, _p.z, 0.85, p.x, p.z);
      }
    });
    for (let i = 0; i < game.state.resources.length; i++) {
      const r = game.state.resources[i]!;
      if (r.hp <= 0 || r.kind !== 'stone') continue;
      consider(near, r.x, r.y + 1.2, r.z, 2.2, p.x, p.z);
    }
    for (let i = 0; i < game.state.builds.length; i++) {
      const b = game.state.builds[i]!;
      consider(near, b.x, b.y + 1.5, b.z, 2.1, p.x, p.z);
    }
    near.sort((a, b) => a.d - b.d);
    for (let i = 0; i < near.length && cover.length < 24; i++) {
      const s = near[i]!;
      cover.push({ x: s.x, y: s.y, z: s.z, r: s.r });
    }
  }
  const c = rig.camera.position;
  setVeil(on, c.x, c.y, c.z, p.x, p.y + 1.3, p.z);
  camProbe.faded = fadeTreesBetween(trees, c, p.x, p.y + 1.3, p.z, on);
  camProbe.fov = rig.camera.fov;
  camProbe.solids = cover.length;
  camProbe.x = c.x;
  camProbe.y = c.y;
  camProbe.z = c.z;
  let hit = 99;
  for (let i = 0; i < cover.length; i++) {
    const s = cover[i]!;
    const d = Math.hypot(c.x - s.x, c.y - s.y, c.z - s.z);
    if (d < hit) hit = d;
  }
  camProbe.hit = hit;
  camProbe.boom = Math.hypot(c.x - p.x, c.y - (p.y + 1.3), c.z - p.z);
}
