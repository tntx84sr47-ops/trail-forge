import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AnimalState, HorseState, NpcState } from '@shared/index.ts';

const gltfLoader = new GLTFLoader();
const glbFaunaCache = new Map<string, THREE.Group>();
const GLB_KIND: Record<string, string> = {
  deer: './assets/fauna/Deer.glb',
  elk: './assets/fauna/Stag.glb',
  fox: './assets/fauna/Fox.glb',
};

async function loadGlbFauna(kind: string): Promise<THREE.Group | null> {
  const url = GLB_KIND[kind];
  if (!url) return null;
  if (glbFaunaCache.has(url)) return glbFaunaCache.get(url)!.clone(true);
  try {
    const gltf = await gltfLoader.loadAsync(url);
    const root = gltf.scene;
    root.scale.setScalar(kind === 'fox' ? 0.9 : 1.1);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = false;
      }
    });
    glbFaunaCache.set(url, root);
    return root.clone(true);
  } catch {
    return null;
  }
}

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
    const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * scale, 0.7 * scale, 9, 17), M(bodyC)));
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.7 * scale;
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 17, 14), M(bodyC)));
    head.position.set(0.55 * scale, 0.85 * scale, 0);
    g.add(body, head);
    for (let i = 0; i < legs; i++) {
      const lx = i < 2 ? -0.22 : 0.22;
      const lz = i % 2 === 0 ? -0.22 : 0.22;
      const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.06 * scale, 0.55 * scale, 10), M(0x2a1a10)));
      leg.position.set(lx * scale, 0.28 * scale, lz * scale);
      g.add(leg);
    }
    return { body, head };
  };

  // Florida lizards / small critters — compact quads (not cubes)
  if (
    kind.startsWith('anolis') ||
    kind === 'iguana' ||
    kind === 'gecko' ||
    kind === 'skink' ||
    kind === 'gopher_tortoise' ||
    kind === 'armadillo' ||
    kind === 'raccoon' ||
    kind === 'opossum' ||
    kind === 'otter' ||
    kind === 'bobcat'
  ) {
    const colors: Record<string, number> = {
      anolis_green: 0x4aaa48,
      anolis_brown: 0x8a6a40,
      iguana: 0x3a8a4a,
      gecko: 0xc8b070,
      skink: 0x5a7a9a,
      gopher_tortoise: 0x6a5a40,
      armadillo: 0x9a8a70,
      raccoon: 0x6a6a68,
      opossum: 0xb0a898,
      otter: 0x5a4030,
      bobcat: 0xc4a060,
    };
    const scale = kind.includes('anolis') || kind === 'gecko' || kind === 'skink' ? 0.35 : kind === 'iguana' ? 0.7 : 0.85;
    quad(colors[kind] ?? 0x6a7a50, scale, kind === 'gopher_tortoise' ? 4 : 4);
  } else if (kind === 'deer' || kind === 'elk') {
    const s = kind === 'elk' ? 1.25 : 1;
    const { head } = quad(0x9a6b3f, s);
    const ant = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.55 * s, 9), M(0xd8c4a0)));
    ant.position.copy(head.position).add(new THREE.Vector3(0.05, 0.35 * s, 0.12));
    const ant2 = ant.clone();
    ant2.position.z *= -1;
    g.add(ant, ant2);
  } else if (kind === 'boar') {
    const { head } = quad(0x4a3a30, 0.9);
    const tusk = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 9), M(0xf0e8d8)));
    tusk.rotation.z = Math.PI / 2;
    tusk.position.copy(head.position).add(new THREE.Vector3(0.2, -0.05, 0.1));
    g.add(tusk, tusk.clone().translateZ(-0.2));
  } else if (kind === 'wolf') {
    quad(0x6a6a72, 0.95);
  } else if (kind === 'fox') {
    const { head } = quad(0xc45a28, 0.7);
    const ear = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 7), M(0xc45a28)));
    ear.position.copy(head.position).add(new THREE.Vector3(0, 0.2, 0.08));
    g.add(ear, ear.clone().translateZ(-0.16));
  } else if (kind === 'rabbit') {
    const { head } = quad(0xd8c8b0, 0.4, 2);
    const ear = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.22, 5, 10), M(0xd8c8b0)));
    ear.position.copy(head.position).add(new THREE.Vector3(0, 0.2, 0.05));
    g.add(ear, ear.clone().translateZ(-0.1));
  } else if (kind === 'bird' || kind === 'ibis' || kind === 'heron' || kind === 'pelican' || kind === 'flamingo' || kind === 'peacock' || kind === 'spoonbill' || kind === 'crane' || kind === 'osprey') {
    const colors: Record<string, number> = {
      bird: 0x334455,
      ibis: 0xffffff,
      heron: 0xb0c0c8,
      pelican: 0xe8e0c8,
      flamingo: 0xf0a0b0,
      peacock: 0x2a6a8a,
    };
    const c = colors[kind] ?? 0x445566;
    const body = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 17, 14), M(c)));
    body.position.y = 0.85;
    const wingL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.28, 3, 3, 3), M(c)));
    const wingR = wingL.clone();
    wingL.position.set(0, 0.88, 0.22);
    wingR.position.set(0, 0.88, -0.22);
    const beak = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.24, 9), M(kind === 'flamingo' ? 0xe08040 : 0xd4a040)));
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.28, 0.9, 0);
    const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 9), M(0xe8a060)));
    leg.position.set(0, 0.35, 0);
    g.add(body, wingL, wingR, beak, leg);
    g.userData.fly = true;
    g.userData.wingL = wingL;
    g.userData.wingR = wingR;
  } else if (kind === 'fish' || kind === 'manatee' || kind === 'snook' || kind === 'tarpon') {
    const body = addShadow(
      new THREE.Mesh(
        new THREE.SphereGeometry(kind === 'manatee' ? 0.45 : 0.18, 17, 14),
        M(kind === 'manatee' ? 0x6a7a80 : 0x3a8aaa),
      ),
    );
    body.scale.set(1.6, 0.7, 0.8);
    body.position.y = 0.25;
    const fin = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 7), M(0x2a6a7a)));
    fin.position.set(-0.35, 0.25, 0);
    g.add(body, fin);
    g.userData.swim = true;
  } else if (kind === 'alligator' || kind === 'crocodile') {
    const green = kind === 'crocodile' ? 0x3a5a28 : 0x3f5a32;
    const body = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.32, 0.5, 3, 3, 3), M(green)));
    body.position.y = 0.28;
    const snout = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.3, 3, 3, 3), M(0x4a6a38)));
    snout.position.set(0.95, 0.24, 0);
    const jaw = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.26, 3, 3, 3), M(0x2a3a20)));
    jaw.position.set(0.9, 0.14, 0);
    const tail = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 10), M(green)));
    tail.rotation.z = Math.PI / 2;
    tail.position.set(-1.15, 0.28, 0);
    const ridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.12, 3, 3, 3), M(0x2a4018)));
    ridge.position.set(0.05, 0.46, 0);
    for (const lz of [-0.22, 0.22]) {
      for (const lx of [-0.35, 0.45]) {
        const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.28, 9), M(0x2a3a18)));
        leg.position.set(lx, 0.12, lz);
        leg.rotation.z = lz > 0 ? 0.35 : -0.35;
        g.add(leg);
      }
    }
    const eyeL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), M(0xd4c840)));
    const eyeR = eyeL.clone();
    eyeL.position.set(0.72, 0.38, 0.14);
    eyeR.position.set(0.72, 0.38, -0.14);
    g.add(body, snout, jaw, tail, ridge, eyeL, eyeR);
    g.userData.shore = true;
    g.scale.setScalar(1.15);
  } else if (kind === 'iguana' || kind === 'anolis' || kind === 'gecko') {
    const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.35, 7, 14), M(kind === 'iguana' ? 0x4a8a3a : 0x6aaa4a)));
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
  const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.0, 9, 17), M(0x6b4a32)));
  body.rotation.z = Math.PI / 2;
  body.position.y = 1.15;
  const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.75, 14), M(0x6b4a32)));
  neck.position.set(0.6, 1.55, 0);
  neck.rotation.z = -0.55;
  const head = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.24, 3, 3, 3), M(0x5a3a28)));
  head.position.set(1.0, 1.85, 0);
  const mane = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.08, 3, 3, 3), M(0x2a1a10)));
  mane.position.set(0.55, 1.75, 0);
  for (const x of [-0.25, 0.25]) {
    for (const z of [-0.22, 0.22]) {
      const leg = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.95, 10), M(0x3a2a1a)));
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
  const skin = M(pal.skin);
  const cloth = M(pal.cloth);
  const hairMat = M(pal.hair);
  const accent = M(pal.accent);
  const dark = M('#3a2a1a');

  const torso = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 21, 42), cloth));
  torso.position.y = 1.15;
  g.userData.torsoMat = cloth;
  g.userData.baseCloth = pal.cloth;
  const chest = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.19, 38, 28), cloth));
  chest.position.set(0, 1.28, 0.02);
  chest.scale.set(1.1, 0.62, 0.85);
  const shoulderL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.09, 28, 21), cloth));
  const shoulderR = shoulderL.clone();
  shoulderL.position.set(-0.27, 1.34, 0);
  shoulderR.position.set(0.27, 1.34, 0);

  const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 0.11, 28, 5), skin));
  neck.position.y = 1.46;
  const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 48, 38), skin));
  head.position.y = 1.58;
  const jaw = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.11, 31, 21), skin));
  jaw.position.set(0, 1.48, 0.03);
  jaw.scale.set(1.05, 0.5, 0.9);
  const earL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.035, 21, 17), skin));
  const earR = earL.clone();
  earL.position.set(-0.16, 1.58, 0);
  earR.position.set(0.16, 1.58, 0);
  earL.scale.set(0.55, 1, 0.8);
  earR.scale.set(0.55, 1, 0.8);
  const eyeMat = M('#1a120c');
  const eyeL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.022, 21, 17), eyeMat));
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.045, 1.6, 0.15);
  eyeR.position.set(0.045, 1.6, 0.15);

  const hair = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 42, 31), hairMat));
  hair.position.y = 1.62;
  hair.scale.set(1.05, n.gender === 'f' ? 0.75 : 1.0, 1.1);
  if (n.gender === 'f') {
    const braid = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.28, 14, 24), hairMat));
    braid.position.set(0.12, 1.35, -0.08);
    braid.rotation.x = 0.35;
    hips.add(braid);
  } else if (n.role === 'elder') {
    const bun = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.07, 28, 21), hairMat));
    bun.position.set(0, 1.74, -0.02);
    hips.add(bun);
  }

  const sash = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 21, 48), accent));
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 1.05;
  const belt = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.02, 17, 42), dark));
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.92;

  const pelvis = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 31, 24), cloth));
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.1, 0.45, 0.85);

  const thighL = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 17, 31), dark));
  const thighR = thighL.clone();
  thighL.position.set(-0.1, 0.58, 0);
  thighR.position.set(0.1, 0.58, 0);
  const calfL = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 17, 28), dark));
  const calfR = calfL.clone();
  calfL.position.set(-0.1, 0.28, 0);
  calfR.position.set(0.1, 0.28, 0);
  const footL = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.1, 14, 24), dark));
  const footR = footL.clone();
  footL.rotation.x = Math.PI / 2;
  footR.rotation.x = Math.PI / 2;
  footL.position.set(-0.1, 0.05, 0.04);
  footR.position.set(0.1, 0.05, 0.04);

  const armL = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.28, 17, 28), skin));
  const armR = armL.clone();
  armL.position.set(-0.32, 1.05, 0);
  armR.position.set(0.32, 1.05, 0);
  const handL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 21), skin));
  const handR = handL.clone();
  handL.position.set(-0.32, 0.86, 0.02);
  handR.position.set(0.32, 0.86, 0.02);

  if (n.role === 'hunter') {
    const spear = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 21, 4), M('#8a6a40')));
    spear.position.set(0.35, 1.1, 0);
    const tip = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 17), M('#c0c4c8')));
    tip.position.set(0.35, 1.82, 0);
    hips.add(spear, tip);
  }
  if (n.role === 'trader') {
    const basket = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 28, 5), M('#a07840')));
    basket.position.set(-0.35, 1.0, 0.1);
    const lid = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 17), M('#8a6840')));
    lid.position.set(-0.35, 1.16, 0.1);
    lid.scale.set(1, 0.35, 1);
    hips.add(basket, lid);
  }
  if (n.role === 'rancher') {
    const hat = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 31, 4), dark));
    hat.position.y = 1.74;
    const brim = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 17, 42), dark));
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 1.7;
    hips.add(hat, brim);
  }

  hips.add(
    torso,
    chest,
    shoulderL,
    shoulderR,
    neck,
    head,
    jaw,
    earL,
    earR,
    eyeL,
    eyeR,
    hair,
    sash,
    belt,
    pelvis,
    thighL,
    thighR,
    calfL,
    calfR,
    footL,
    footR,
    armL,
    armR,
    handL,
    handR,
  );
  g.add(hips);
  g.userData.role = n.role;
  g.userData.mood = n.mood;
  g.userData.hips = hips;
  g.userData.thighL = thighL;
  g.userData.thighR = thighR;
  g.userData.armL = armL;
  g.userData.armR = armR;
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
    const animalKeep = new Set<string>();
    const rankedAnimals = animals
      .map((a) => ({
        a,
        d: Math.hypot(a.x - fx, a.z - fz),
        fly: ['bird', 'ibis', 'heron', 'pelican', 'flamingo', 'peacock'].includes(a.kind),
      }))
      .filter((x) => x.d < (x.fly ? 110 : 85))
      .sort((a, b) => a.d - b.d)
      .slice(0, 12);
    for (const { a } of rankedAnimals) {
      animalKeep.add(a.id);
      let m = this.animals.get(a.id);
      if (!m) {
        m = createAnimalMesh(a.kind);
        this.animals.set(a.id, m);
        this.group.add(m);
        // Upgrade deer/fox/elk to Quaternius GLB when ready
        if (GLB_KIND[a.kind]) {
          void loadGlbFauna(a.kind).then((glb) => {
            if (!glb || !this.animals.has(a.id)) return;
            const old = this.animals.get(a.id)!;
            glb.position.copy(old.position);
            glb.rotation.copy(old.rotation);
            this.group.remove(old);
            this.animals.set(a.id, glb);
            this.group.add(glb);
          });
        }
      }
      const fly = !!m.userData.fly;
      const swim = !!m.userData.swim;
      const y = fly ? a.y + Math.sin(this.t * 2.4 + a.x) * 0.55 : swim ? a.y + 0.4 : a.y;
      m.position.set(a.x, y, a.z);
      m.rotation.y = a.yaw;
      m.visible = true;
      if (fly) {
        const flap = Math.sin(this.t * 14 + a.z) * 0.55;
        m.rotation.z = flap * 0.2;
        if (m.userData.wingL) m.userData.wingL.rotation.x = flap;
        if (m.userData.wingR) m.userData.wingR.rotation.x = -flap;
      }
    }
    for (const [id, m] of this.animals) {
      if (!animalKeep.has(id)) {
        this.group.remove(m);
        this.animals.delete(id);
      }
    }
    const nearHorses = horses
      .filter((h) => !h.mounted)
      .map((h) => ({ h, d: Math.hypot(h.x - fx, h.z - fz) }))
      .filter((x) => x.d < 90)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    const horseKeep = new Set(nearHorses.map((x) => x.h.id));
    for (const [id, m] of this.horses) {
      if (!horseKeep.has(id)) {
        this.group.remove(m);
        this.horses.delete(id);
      }
    }
    for (const { h } of nearHorses) {
      let m = this.horses.get(h.id);
      if (!m) {
        m = createHorseMesh();
        this.horses.set(h.id, m);
        this.group.add(m);
      }
      m.position.set(h.x, h.y, h.z);
      m.rotation.y = h.yaw;
      m.visible = true;
    }
    const alive = new Set(npcs.map((n) => n.id));
    for (const [id, m] of this.npcs) {
      if (!alive.has(id)) {
        this.group.remove(m);
        this.npcs.delete(id);
      }
    }
    const nearNpcs = npcs
      .map((n) => ({ n, d: Math.hypot(n.x - fx, n.z - fz) }))
      .filter((x) => x.d < 100)
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
      .map((x) => x.n);
    const nearNpcIds = new Set(nearNpcs.map((n) => n.id));
    for (const [id, m] of this.npcs) {
      if (!nearNpcIds.has(id)) {
        this.group.remove(m);
        this.npcs.delete(id);
      }
    }
    for (const n of nearNpcs) {
      let m = this.npcs.get(n.id);
      if (!m) {
        m = createNpcMesh(n);
        this.npcs.set(n.id, m);
        this.group.add(m);
      }
      // Children may mature — refresh scale via hips
      if (m.userData.hips) {
        const scale = n.role === 'child' ? 0.62 : n.role === 'elder' ? 0.92 : 1;
        (m.userData.hips as THREE.Group).scale.setScalar(scale);
      }
      m.position.set(n.x, n.y, n.z);
      m.rotation.y = n.yaw;
      m.visible = true;

      // Hostile / hired read on cloth color
      if (m.userData.torsoMat) {
        const mat = m.userData.torsoMat as THREE.MeshStandardMaterial;
        if (n.hostile) mat.color.set('#8a2a1a');
        else if (n.hiredT > 0) mat.color.set('#4a7a3a');
        else mat.color.set(m.userData.baseCloth ?? '#6a3a1a');
      }

      const phase = this.t * (n.anim === 'walk' ? 9 : n.anim === 'work' || n.anim === 'build' || n.anim === 'fight' ? 7 : 2);
      const s = Math.sin(phase);
      const thighL = m.userData.thighL as THREE.Object3D | undefined;
      const thighR = m.userData.thighR as THREE.Object3D | undefined;
      const armL = m.userData.armL as THREE.Object3D | undefined;
      const armR = m.userData.armR as THREE.Object3D | undefined;
      if (thighL && thighR && armL && armR) {
        if (n.anim === 'walk') {
          thighL.rotation.x = s * 0.55;
          thighR.rotation.x = -s * 0.55;
          armL.rotation.x = -s * 0.45;
          armR.rotation.x = s * 0.45;
        } else if (n.anim === 'work' || n.anim === 'build' || n.anim === 'fight') {
          thighL.rotation.x = 0.15;
          thighR.rotation.x = -0.1;
          armR.rotation.x = -1.1 + s * (n.anim === 'fight' ? 1.05 : 0.7);
          armL.rotation.x = n.anim === 'fight' ? -0.7 : -0.35;
        } else {
          thighL.rotation.x = s * 0.04;
          thighR.rotation.x = -s * 0.04;
          armL.rotation.x = 0.08;
          armR.rotation.x = -0.08;
        }
      }
    }
  }
}
