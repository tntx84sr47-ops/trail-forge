/**
 * G179: wardrobe gear sockets for Jacqueline (stylized) and Adam companions.
 * Reuses G161 mesh builders; sockets are empty until wearGear is called.
 */
import * as THREE from 'three';
import { applyWornGear, type GearSockets } from './gear-meshes.ts';

export function makeGearSockets(): GearSockets {
  const mk = (name: string) => {
    const g = new THREE.Group();
    g.name = name;
    return g;
  };
  return {
    hat: mk('gear-hat'),
    vest: mk('gear-vest'),
    pants: mk('gear-pants'),
    gloveL: mk('gear-glove-l'),
    gloveR: mk('gear-glove-r'),
    bootL: mk('gear-boot-l'),
    bootR: mk('gear-boot-r'),
    bag: mk('gear-bag'),
  };
}

/** Parent sockets onto companion joints; optional uniform scale (Adam ~0.85). */
export function attachCompanionGear(
  socks: GearSockets,
  parts: {
    head: THREE.Object3D;
    torso: THREE.Object3D;
    body?: THREE.Object3D;
    elbowL?: THREE.Object3D;
    elbowR?: THREE.Object3D;
    footL?: THREE.Object3D;
    footR?: THREE.Object3D;
  },
  scale = 1,
): void {
  parts.head.add(socks.hat);
  socks.hat.position.set(0, 0.12, 0);
  parts.torso.add(socks.vest);
  socks.vest.position.set(0, 0.05, 0);
  parts.torso.add(socks.bag);
  socks.bag.position.set(0, 0.1, -0.12);
  const body = parts.body ?? parts.torso;
  body.add(socks.pants);
  if (parts.elbowL) {
    parts.elbowL.add(socks.gloveL);
    socks.gloveL.position.set(0, -0.12, 0);
  }
  if (parts.elbowR) {
    parts.elbowR.add(socks.gloveR);
    socks.gloveR.position.set(0, -0.12, 0);
  }
  if (parts.footL) parts.footL.add(socks.bootL);
  if (parts.footR) parts.footR.add(socks.bootR);
  if (scale !== 1) {
    for (const g of Object.values(socks)) g.scale.setScalar(scale);
  }
}

export function wearCompanionGear(
  socks: GearSockets,
  equipment: Parameters<typeof applyWornGear>[1],
  grades?: Parameters<typeof applyWornGear>[2],
): void {
  applyWornGear(socks, equipment, grades);
}
