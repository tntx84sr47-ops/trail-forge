import * as THREE from 'three';
import type { AnimalState, HorseState, NpcState } from '../mock-game';

function M(c: number) {
  return new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
}

export function createAnimalMesh(kind: string): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.55, 4, 8), M(0x8a6a45));
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.55;
  body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), M(0x7a5a38));
  head.position.set(0.45, 0.65, 0);
  if (kind === 'bird' || kind === 'ibis' || kind === 'heron' || kind === 'pelican' || kind === 'flamingo' || kind === 'peacock') {
    body.scale.set(0.5, 0.5, 0.5);
    head.scale.set(0.7, 0.7, 0.7);
    head.position.set(0.25, 0.9, 0);
    body.material = M(0xd0d0d0);
  }
  if (kind === 'fish' || kind === 'manatee') {
    body.rotation.set(0, 0, 0);
    body.position.y = 0.2;
    body.material = M(0x4a7a8a);
  }
  if (kind === 'alligator') body.material = M(0x3f5a32);
  if (kind === 'rabbit' || kind === 'anolis' || kind === 'gecko') body.scale.setScalar(0.45);
  g.add(body, head);
  g.userData.kind = kind;
  return g;
}

export function createHorseMesh(): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 0.9, 4, 8), M(0x6b4a32));
  body.rotation.z = Math.PI / 2;
  body.position.y = 1.1;
  body.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 8), M(0x6b4a32));
  neck.position.set(0.55, 1.45, 0);
  neck.rotation.z = -0.6;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.22), M(0x5a3a28));
  head.position.set(0.9, 1.7, 0);
  for (const x of [-0.2, 0.2]) {
    for (const z of [-0.2, 0.2]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.9, 6), M(0x3a2a1a));
      leg.position.set(x, 0.45, z);
      g.add(leg);
    }
  }
  g.add(body, neck, head);
  return g;
}

export function createNpcMesh(role: string): THREE.Group {
  const g = new THREE.Group();
  const scale = role === 'child' ? 0.65 : 1;
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.2, 0.4, 4, 8),
    M(role === 'trader' ? 0x8a5a2a : role === 'rancher' ? 0x4a6a3a : 0x6a7ab0),
  );
  torso.position.y = 1.1 * scale;
  torso.scale.setScalar(scale);
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, 10, 8), M(0xe0b898));
  head.position.y = 1.55 * scale;
  g.add(torso, head);
  return g;
}

export class FaunaView {
  readonly group = new THREE.Group();
  private animals = new Map<string, THREE.Group>();
  private horses = new Map<string, THREE.Group>();
  private npcs = new Map<string, THREE.Group>();

  sync(animals: AnimalState[], horses: HorseState[], npcs: NpcState[]) {
    for (const a of animals) {
      let m = this.animals.get(a.id);
      if (!m) {
        m = createAnimalMesh(a.kind);
        this.animals.set(a.id, m);
        this.group.add(m);
      }
      m.position.set(a.x, a.y, a.z);
      m.rotation.y = a.yaw;
    }
    for (const h of horses) {
      let m = this.horses.get(h.id);
      if (!m) {
        m = createHorseMesh();
        this.horses.set(h.id, m);
        this.group.add(m);
      }
      m.position.set(h.x, h.y, h.z);
      m.rotation.y = h.yaw;
      m.visible = !h.mounted;
    }
    for (const n of npcs) {
      let m = this.npcs.get(n.id);
      if (!m) {
        m = createNpcMesh(n.role);
        this.npcs.set(n.id, m);
        this.group.add(m);
      }
      m.position.set(n.x, n.y, n.z);
      m.rotation.y = n.yaw;
    }
  }
}
