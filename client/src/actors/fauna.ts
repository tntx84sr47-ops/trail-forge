import * as THREE from 'three';
import type { AnimalState, HorseState, NpcState } from '../mock-game';

function M(c: number | string, rough = 0.85) {
  return new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: 0.05 });
}

function addShadow(m: THREE.Mesh) {
  // Fauna skips shadows — dense world stays readable on soft-GL
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

/** Distinct low-poly animals so the field never feels empty. */
export function createAnimalMesh(kind: string): THREE.Group {
  const g = new THREE.Group();
  g.userData.kind = kind;
  // Slightly oversized so herds read from third-person distance
  g.scale.setScalar(1.35);

  const quad = (bodyC: number, scale = 1, legs = 4) => {
    const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * scale, 0.7 * scale, 5, 10), M(bodyC)));
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.7 * scale;
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 10, 8), M(bodyC)));
    head.position.set(0.55 * scale, 0.85 * scale, 0);
    g.add(body, head);
    for (let i = 0; i < legs; i++) {
      const lx = i < 2 ? -0.22 : 0.22;
      const lz = i % 2 === 0 ? -0.22 : 0.22;
      const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.06 * scale, 0.55 * scale, 6), M(0x2a1a10)));
      leg.position.set(lx * scale, 0.28 * scale, lz * scale);
      g.add(leg);
    }
    return { body, head };
  };

  if (kind === 'deer' || kind === 'elk') {
    const s = kind === 'elk' ? 1.25 : 1;
    const { head } = quad(0x9a6b3f, s);
    const ant = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.55 * s, 5), M(0xd8c4a0)));
    ant.position.copy(head.position).add(new THREE.Vector3(0.05, 0.35 * s, 0.12));
    const ant2 = ant.clone();
    ant2.position.z *= -1;
    g.add(ant, ant2);
  } else if (kind === 'boar') {
    const { head } = quad(0x4a3a30, 0.9);
    const tusk = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 5), M(0xf0e8d8)));
    tusk.rotation.z = Math.PI / 2;
    tusk.position.copy(head.position).add(new THREE.Vector3(0.2, -0.05, 0.1));
    g.add(tusk, tusk.clone().translateZ(-0.2));
  } else if (kind === 'wolf') {
    quad(0x6a6a72, 0.95);
  } else if (kind === 'fox') {
    const { head } = quad(0xc45a28, 0.7);
    const ear = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), M(0xc45a28)));
    ear.position.copy(head.position).add(new THREE.Vector3(0, 0.2, 0.08));
    g.add(ear, ear.clone().translateZ(-0.16));
  } else if (kind === 'rabbit') {
    const { head } = quad(0xd8c8b0, 0.4, 2);
    const ear = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.22, 3, 6), M(0xd8c8b0)));
    ear.position.copy(head.position).add(new THREE.Vector3(0, 0.2, 0.05));
    g.add(ear, ear.clone().translateZ(-0.1));
  } else if (kind === 'bird' || kind === 'ibis' || kind === 'heron' || kind === 'pelican' || kind === 'flamingo' || kind === 'peacock') {
    const colors: Record<string, number> = {
      bird: 0x334455,
      ibis: 0xffffff,
      heron: 0xb0c0c8,
      pelican: 0xe8e0c8,
      flamingo: 0xf0a0b0,
      peacock: 0x2a6a8a,
    };
    const c = colors[kind] ?? 0x445566;
    const body = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), M(c)));
    body.position.y = 0.85;
    const wingL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.28), M(c)));
    const wingR = wingL.clone();
    wingL.position.set(0, 0.88, 0.22);
    wingR.position.set(0, 0.88, -0.22);
    const beak = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24, 5), M(kind === 'flamingo' ? 0xe08040 : 0xd4a040)));
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.28, 0.9, 0);
    const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 5), M(0xe8a060)));
    leg.position.set(0, 0.35, 0);
    g.add(body, wingL, wingR, beak, leg);
    g.userData.fly = true;
    g.userData.wingL = wingL;
    g.userData.wingR = wingR;
  } else if (kind === 'fish' || kind === 'manatee') {
    const body = addShadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(kind === 'manatee' ? 0.45 : 0.18, 10, 8),
        M(kind === 'manatee' ? 0x6a7a80 : 0x3a8aaa),
      ),
    );
    body.scale.set(1.6, 0.7, 0.8);
    body.position.y = 0.25;
    const fin = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 4), M(0x2a6a7a)));
    fin.position.set(-0.35, 0.25, 0);
    g.add(body, fin);
    g.userData.swim = true;
  } else if (kind === 'alligator' || kind === 'crocodile') {
    const green = kind === 'crocodile' ? 0x3a5a28 : 0x3f5a32;
    const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.32, 0.5), M(green)));
    body.position.y = 0.28;
    const snout = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.3), M(0x4a6a38)));
    snout.position.set(0.95, 0.24, 0);
    const jaw = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.26), M(0x2a3a20)));
    jaw.position.set(0.9, 0.14, 0);
    const tail = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 6), M(green)));
    tail.rotation.z = Math.PI / 2;
    tail.position.set(-1.15, 0.28, 0);
    const ridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.12), M(0x2a4018)));
    ridge.position.set(0.05, 0.46, 0);
    for (const lz of [-0.22, 0.22]) {
      for (const lx of [-0.35, 0.45]) {
        const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.28, 5), M(0x2a3a18)));
        leg.position.set(lx, 0.12, lz);
        leg.rotation.z = lz > 0 ? 0.35 : -0.35;
        g.add(leg);
      }
    }
    const eyeL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), M(0xd4c840)));
    const eyeR = eyeL.clone();
    eyeL.position.set(0.72, 0.38, 0.14);
    eyeR.position.set(0.72, 0.38, -0.14);
    g.add(body, snout, jaw, tail, ridge, eyeL, eyeR);
    g.userData.shore = true;
    g.scale.setScalar(1.15);
  } else if (kind === 'iguana' || kind === 'anolis' || kind === 'gecko') {
    const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.35, 4, 8), M(kind === 'iguana' ? 0x4a8a3a : 0x6aaa4a)));
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.12;
    g.add(body);
  } else {
    quad(0x8a6a45, 1);
  }
  return g;
}

export function createHorseMesh(): THREE.Group {
  const g = new THREE.Group();
  const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.0, 5, 10), M(0x6b4a32)));
  body.rotation.z = Math.PI / 2;
  body.position.y = 1.15;
  const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.75, 8), M(0x6b4a32)));
  neck.position.set(0.6, 1.55, 0);
  neck.rotation.z = -0.55;
  const head = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.24), M(0x5a3a28)));
  head.position.set(1.0, 1.85, 0);
  const mane = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.08), M(0x2a1a10)));
  mane.position.set(0.55, 1.75, 0);
  for (const x of [-0.25, 0.25]) {
    for (const z of [-0.22, 0.22]) {
      const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.95, 6), M(0x3a2a1a)));
      leg.position.set(x, 0.48, z);
      g.add(leg);
    }
  }
  g.add(body, neck, head, mane);
  return g;
}

const nativePalettes = [
  { skin: '#e0b898', cloth: '#6a3a1a', hair: '#1a120c', accent: '#c4a15a' },
  { skin: '#c9956a', cloth: '#2f4a3a', hair: '#2a1a10', accent: '#8a4a2a' },
  { skin: '#f0d0b0', cloth: '#f2efe8', hair: '#d8c8a0', accent: '#4a6a8a' },
  { skin: '#b07a4a', cloth: '#5a2a1a', hair: '#0e0a08', accent: '#d4543a' },
];

export function createNpcMesh(n: NpcState): THREE.Group {
  const g = new THREE.Group();
  const pal = nativePalettes[n.palette % nativePalettes.length];
  const scale = n.role === 'child' ? 0.62 : n.role === 'elder' ? 0.92 : 1;
  const hips = new THREE.Group();
  hips.scale.setScalar(scale);
  const torso = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 5, 10), M(pal.cloth)));
  torso.position.y = 1.15;
  const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), M(pal.skin)));
  head.position.y = 1.58;
  const hair = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), M(pal.hair)));
  hair.position.y = 1.62;
  hair.scale.set(1.05, n.gender === 'f' ? 0.75 : 1.0, 1.1);
  const sash = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 14), M(pal.accent)));
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.05;
  if (n.role === 'hunter') {
    const spear = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 5), M('#8a6a40')));
    spear.position.set(0.35, 1.1, 0);
    hips.add(spear);
  }
  if (n.role === 'trader') {
    const basket = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 8), M('#a07840')));
    basket.position.set(-0.35, 1.0, 0.1);
    hips.add(basket);
  }
  const legL = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.4, 4, 8), M('#3a2a1a')));
  const legR = legL.clone();
  legL.position.set(-0.1, 0.42, 0);
  legR.position.set(0.1, 0.42, 0);
  hips.add(torso, head, hair, sash, legL, legR);
  g.add(hips);
  g.userData.role = n.role;
  g.userData.mood = n.mood;
  return g;
}

export class FaunaView {
  readonly group = new THREE.Group();
  private animals = new Map<string, THREE.Group>();
  private horses = new Map<string, THREE.Group>();
  private npcs = new Map<string, THREE.Group>();
  private t = 0;

  sync(animals: AnimalState[], horses: HorseState[], npcs: NpcState[], dt = 0, focus?: { x: number; z: number }) {
    this.t += dt;
    const fx = focus?.x ?? 0;
    const fz = focus?.z ?? 0;
    for (const a of animals) {
      let m = this.animals.get(a.id);
      if (!m) {
        m = createAnimalMesh(a.kind);
        this.animals.set(a.id, m);
        this.group.add(m);
      }
      const dist = Math.hypot(a.x - fx, a.z - fz);
      const fly = !!m.userData.fly;
      // Birds stay visible farther — flocks are the sky life
      m.visible = dist < (fly ? 130 : 88);
      if (!m.visible) continue;
      const swim = !!m.userData.swim;
      const y = fly ? a.y + Math.sin(this.t * 2.4 + a.x) * 0.55 : swim ? a.y + 0.4 : a.y;
      m.position.set(a.x, y, a.z);
      m.rotation.y = a.yaw;
      if (fly) {
        const flap = Math.sin(this.t * 14 + a.z) * 0.55;
        m.rotation.z = flap * 0.2;
        if (m.userData.wingL) m.userData.wingL.rotation.x = flap;
        if (m.userData.wingR) m.userData.wingR.rotation.x = -flap;
      }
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
      m.visible = !h.mounted && Math.hypot(h.x - fx, h.z - fz) < 100;
    }
    for (const n of npcs) {
      let m = this.npcs.get(n.id);
      if (!m) {
        m = createNpcMesh(n);
        this.npcs.set(n.id, m);
        this.group.add(m);
      }
      m.position.set(n.x, n.y, n.z);
      m.rotation.y = n.yaw;
      m.visible = Math.hypot(n.x - fx, n.z - fz) < 110;
    }
  }
}
