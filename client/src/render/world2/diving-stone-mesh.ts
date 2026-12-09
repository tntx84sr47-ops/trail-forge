/**
 * WORLD W63 (S-c6f903c): the flat diving stone by the swimming hole (shared/world/diving-stone.ts) — a grey slab with a
 * flat walkable top, reaching from the bank out over the shallow rim, its foot down on the riverbed. Rough sides, flat
 * top (the player stands exactly on stone.y). One mesh, built once with the terrain.
 */
import * as THREE from 'three';
import type { World2Model } from '@shared/world/index.ts';
import { divingStone } from '@shared/world/diving-stone.ts';

export function createDivingStoneMesh(w: World2Model): THREE.Mesh | null {
  const s = divingStone(w);
  if (!s) return null;
  const foot = Math.min(s.bedY, s.y - 0.6) - 0.3;
  const h = s.y - foot;
  const g = new THREE.BoxGeometry(s.len, h, s.wid, 6, 3, 4);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  // deterministic roughness: sides and bottom wobble, the top stays flat (a few cm of chamfer at the rim)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 4.1 + z * 2.3) * 0.5 + Math.sin(x * 1.7 - z * 5.2 + y * 3.1) * 0.5;
    const top = y > h / 2 - 1e-4;
    const rim = Math.abs(x) > s.len / 2 - 1e-4 || Math.abs(z) > s.wid / 2 - 1e-4;
    if (top) {
      if (rim) {
        pos.setX(i, x * 0.97);
        pos.setZ(i, z * 0.94);
      }
      continue;
    }
    pos.setX(i, x + (rim ? n * 0.16 : 0));
    pos.setZ(i, z + (rim ? n * 0.18 : 0));
    pos.setY(i, y + (y < -h / 2 + 1e-4 ? n * 0.15 : n * 0.05));
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6f6b62, roughness: 0.97, metalness: 0, flatShading: true }));
  m.name = 'w63-diving-stone';
  m.position.set(s.x, foot + h / 2, s.z);
  m.rotation.y = Math.atan2(-s.dz, s.dx); // local X along the jump direction
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
