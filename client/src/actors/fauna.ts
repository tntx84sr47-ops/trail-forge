import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Poser } from './pose';
import { dynamicPart, faunaMotion, legPivot, quadParts, finishQuadHead } from './animal-rig';
import { BIRDS } from './animal-motion';
import { hasFaunaModel, updateFaunaClip } from './glb-fauna';
import { joint, into, mergeStatic } from './character';
import type { AnimalState, HorseState, NpcState } from '@shared/index.ts';
import { FAUNA_DRAW_DIST_FLY, FAUNA_DRAW_DIST_GROUND, FAUNA_DRAW_MAX, FAUNA_MESH_BUDGET } from '../world/lod.ts';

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
function bakeAnimal(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const keep = new Set<THREE.Object3D>([g.userData.wingL, g.userData.wingR, ...(g.userData.motionParts ?? [])].filter(Boolean));
  const list: THREE.Mesh[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !keep.has(m) && !Array.isArray(m.material) && !m.material.transparent) list.push(m);
  });
  if (list.length < 3) return g;
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const geos = list.map((m) => {
    const geo = m.geometry.clone();
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const flat = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(flat.attributes)) if (k !== 'position' && k !== 'normal') flat.deleteAttribute(k);
    const col = (m.material as THREE.MeshStandardMaterial).color;
    const n = flat.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = col.r;
      arr[i * 3 + 1] = col.g;
      arr[i * 3 + 2] = col.b;
    }
    flat.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return flat;
  });
  const merged = mergeGeometries(geos, false);
  if (!merged) return g;
  for (const m of list) {
    m.parent?.remove(m);
    m.geometry.dispose();
  }
  const body = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.04 }));
  g.add(body);
  return g;
}

export function createAnimalMesh(kind: string): THREE.Group {
  const g = buildAnimalMesh(kind);
  finishQuadHead(g);
  return bakeAnimal(g);
}

function buildAnimalMesh(kind: string): THREE.Group {
  const g = new THREE.Group();
  g.userData.kind = kind;
  // Slightly oversized so herds read from third-person distance
  g.scale.setScalar(1.35);

  const quad = (bodyC: number, scale = 1, _legs = 4) => {
    // Body + head only (2 draw calls) — silhouette reads at third-person distance
    const body = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.28 * scale, 0.7 * scale, 5, 8), M(bodyC)));
    body.rotation.z = Math.PI / 2;
    body.position.y = 0.7 * scale;
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 10, 8), M(bodyC)));
    head.position.set(0.55 * scale, 0.85 * scale, 0);
    g.add(body, head);
    quadParts(g, body, head, scale);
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
  } else if (kind === 'frog') {
    quad(0x78904a, 0.28);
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
    const wingL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.055, 0.64, 1, 1, 2), M(c)));
    const wingR = wingL.clone();
    wingR.geometry = wingL.geometry.clone();
    wingL.geometry.translate(0,0,.29); wingR.geometry.translate(0,0,-.29);
    wingL.position.set(0,.88,.14); wingR.position.set(0,.88,-.14);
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
    dynamicPart(g, fin); g.userData.motionTail = fin;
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
        legPivot(g, leg, .28, (lx > 0 ? 0 : 2) + (lz > 0 ? 0 : 1));
      }
    }
    const eyeL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), M(0xd4c840)));
    const eyeR = eyeL.clone();
    eyeL.position.set(0.72, 0.38, 0.14);
    eyeR.position.set(0.72, 0.38, -0.14);
    g.add(body, snout, jaw, tail, ridge, eyeL, eyeR);
    dynamicPart(g, tail); g.userData.motionTail = tail;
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

/**
 * Trail horse silhouette from docs/art/turnarounds/horse.jpg —
 * bay coat, white blaze, black mane/tail, western saddle + bags.
 * Intentionally chunky so third-person camp cam never reads “barrel + sticks”.
 */
export function createHorseMesh(): THREE.Group {
  const g = new THREE.Group();
  const bay = M(0x8a5533);
  const bayDeep = M(0x6a3e24);
  const dark = M(0x1a120c);
  const leather = M(0x6b4228, 0.65);
  const blanketC = M(0x3d4a3a);
  const blaze = M(0xf5efe6);
  const hoof = M(0x14100c);

  // Body volume: chest → barrel → rump (overlapping spheres = horse, not one capsule)
  const chest = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 12), bay));
  chest.scale.set(1.05, 1.0, 0.92);
  chest.position.set(0.38, 1.28, 0);
  const withers = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), bay));
  withers.scale.set(0.85, 0.7, 0.95);
  withers.position.set(0.15, 1.48, 0);
  const barrel = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.7, 8, 14), bayDeep));
  barrel.rotation.z = Math.PI / 2;
  barrel.position.set(-0.08, 1.22, 0);
  const belly = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), bayDeep));
  belly.scale.set(1.35, 0.75, 0.9);
  belly.position.set(-0.05, 1.05, 0);
  const rump = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), bay));
  rump.scale.set(1.0, 0.95, 0.95);
  rump.position.set(-0.62, 1.28, 0);

  // Arched neck + head group
  const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, 0.78, 12), bay));
  neck.position.set(0.72, 1.72, 0);
  neck.rotation.z = -0.7;
  const headG = new THREE.Group();
  headG.position.set(1.12, 2.05, 0);
  const skull = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), bay));
  skull.scale.set(1.2, 1.0, 0.9);
  const jaw = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), bayDeep));
  jaw.scale.set(1.3, 0.7, 0.85);
  jaw.position.set(0.1, -0.1, 0);
  const muzzle = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.36, 10), bay));
  muzzle.rotation.z = Math.PI / 2;
  muzzle.position.set(0.28, -0.05, 0);
  const nose = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), dark));
  nose.position.set(0.46, -0.04, 0);
  const blazeMesh = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.045, 2, 2, 2), blaze));
  blazeMesh.position.set(0.14, 0.1, 0);
  const earL = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 6), bay));
  const earR = earL.clone();
  earL.position.set(0.0, 0.22, 0.1);
  earR.position.set(0.0, 0.22, -0.1);
  earL.rotation.set(0.15, 0, 0.2);
  earR.rotation.set(-0.15, 0, 0.2);
  const eyeL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), dark));
  const eyeR = eyeL.clone();
  eyeL.position.set(0.12, 0.04, 0.14);
  eyeR.position.set(0.12, 0.04, -0.14);
  headG.add(skull, jaw, muzzle, nose, blazeMesh, earL, earR, eyeL, eyeR);

  // Black mane crest + forelock + full tail
  const mane = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.55, 6, 10), dark));
  mane.rotation.z = -0.7;
  mane.position.set(0.55, 1.92, 0);
  const maneFlare = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.14, 2, 2, 2), dark));
  maneFlare.position.set(0.5, 1.82, 0);
  maneFlare.rotation.z = -0.55;
  const forelock = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.1, 2, 2, 2), dark));
  forelock.position.set(1.05, 2.18, 0);
  const tail = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.7, 6, 10), dark));
  tail.position.set(-1.05, 1.05, 0);
  tail.rotation.z = 0.55;
  dynamicPart(g, tail);
  g.userData.motionTail = tail;

  // Thick jointed legs (thigh → gaskin → cannon → hoof)
  const placeLeg = (x: number, z: number, idx: number, hind: boolean) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 1.12, z);
    const thighR = hind ? 0.12 : 0.11;
    const thigh = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(thighR, hind ? 0.32 : 0.28, 5, 8), bay));
    thigh.position.y = -0.24;
    const mid = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.22, 5, 8), bayDeep));
    mid.position.y = -0.55;
    const cannon = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.28, 5, 8), bayDeep));
    cannon.position.y = -0.85;
    const foot = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.1, 8), hoof));
    foot.position.y = -1.08;
    pivot.add(thigh, mid, cannon, foot);
    g.add(pivot);
    dynamicPart(g, pivot);
    const legs = (g.userData.motionLegs ??= []) as THREE.Object3D[];
    legs[idx] = pivot;
  };
  placeLeg(0.4, 0.22, 0, false);
  placeLeg(0.4, -0.22, 1, false);
  placeLeg(-0.5, 0.24, 2, true);
  placeLeg(-0.5, -0.24, 3, true);

  // Western trail tack (turnaround)
  const blanket = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.58, 2, 2, 2), blanketC));
  blanket.position.set(-0.05, 1.55, 0);
  const saddle = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.42, 2, 2, 2), leather));
  saddle.position.set(0.02, 1.66, 0);
  const pommel = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), leather));
  pommel.position.set(0.22, 1.78, 0);
  const cantle = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.4, 2, 2, 2), leather));
  cantle.position.set(-0.24, 1.78, 0);
  const breast = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 6, 16, Math.PI), leather));
  breast.rotation.x = Math.PI / 2;
  breast.position.set(0.35, 1.15, 0);
  const bagL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.2, 2, 2, 2), M(0x4a3020)));
  const bagR = bagL.clone();
  bagL.position.set(-0.45, 1.4, 0.32);
  bagR.position.set(-0.45, 1.4, -0.32);
  const bedroll = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.55, 10), M(0x5a6a4a)));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(-0.55, 1.72, 0);

  g.add(
    chest, withers, barrel, belly, rump, neck, headG,
    mane, maneFlare, forelock,
    blanket, saddle, pommel, cantle, breast, bagL, bagR, bedroll,
  );
  g.userData.motionHead = headG;
  dynamicPart(g, headG);
  g.scale.setScalar(1.08);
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
  const dark = M('#3a2a1a');

  // Compact NPC with a real joint hierarchy: hip -> knee, shoulder -> elbow (14 meshes)
  const body = new THREE.Group();
  const HIP: [number, number, number] = [0, 0.9, 0];
  const torsoP = joint(body, HIP);
  const headP = joint(torsoP, [0, 1.5, 0], HIP);
  const torso = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.45, 6, 10), cloth));
  torso.position.y = 1.15;
  const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin));
  head.position.y = 1.58;
  const hair = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), hairMat));
  hair.position.y = 1.62;
  hair.scale.set(1.05, n.gender === 'f' ? 0.75 : 1.0, 1.1);
  const pelvis = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), cloth));
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.1, 0.45, 0.85);
  into(torsoP, torso);
  into(headP, head, hair);

  const mkLeg = (x: number) => {
    const hipAbs: [number, number, number] = [x, 0.86, 0];
    const kneeAbs: [number, number, number] = [x, 0.46, 0];
    const hp = joint(body, hipAbs);
    const kp = joint(hp, kneeAbs, hipAbs);
    const thigh = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.26, 5, 8), dark));
    thigh.position.set(x, 0.66, 0);
    const shin = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.3, 5, 8), dark));
    shin.position.set(x, 0.23, 0);
    into(hp, thigh);
    into(kp, shin);
    return { hip: hp, knee: kp };
  };
  const mkArm = (x: number) => {
    const shAbs: [number, number, number] = [x, 1.4, 0];
    const elAbs: [number, number, number] = [x, 1.12, 0];
    const sp = joint(torsoP, shAbs, HIP);
    const ep = joint(sp, elAbs, shAbs);
    const upper = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 5, 8), skin));
    upper.position.set(x, 1.26, 0);
    const fore = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 5, 8), skin));
    fore.position.set(x, 0.96, 0.01);
    into(sp, upper);
    into(ep, fore);
    return { shoulder: sp, elbow: ep };
  };
  const legL = mkLeg(-0.1);
  const legR = mkLeg(0.1);
  const armL = mkArm(-0.31);
  const armR = mkArm(0.31);

  if (n.role === 'hunter') {
    const spear = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8, 1), M('#8a6a40')));
    spear.position.set(0.35, 1.0, 0.06);
    const tip = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 8), M('#c0c4c8')));
    tip.position.set(0.35, 1.78, 0.06);
    into(armR.elbow, spear, tip);
  }
  if (n.role === 'trader') {
    const basket = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 14, 1), M('#a07840')));
    basket.position.set(-0.35, 1.0, 0.1);
    const lid = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), M('#8a6840')));
    lid.position.set(-0.35, 1.16, 0.1);
    lid.scale.set(1, 0.35, 1);
    into(armL.elbow, basket, lid);
  }
  if (n.role === 'rancher') {
    const hat = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 16, 1), dark));
    hat.position.y = 1.74;
    const brim = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 24), dark));
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 1.7;
    into(headP, hat, brim);
  }

  // Work props, shown only when relevant (hidden meshes cost no draw call)
  const tool = new THREE.Group();
  const toolStick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6, 1), M('#6a4a2a'));
  toolStick.position.y = -0.1;
  const toolHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.07), M('#8a8d92'));
  toolHead.position.y = 0.26;
  tool.add(toolStick, toolHead);
  tool.position.set(0, -0.22, 0.06);
  tool.rotation.x = Math.PI / 2;
  tool.visible = false;
  armR.elbow.add(tool);
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 8, 1), M('#7a5230'));
  log.rotation.z = Math.PI / 2;
  log.position.set(-0.05, 1.5, -0.05);
  log.visible = false;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), M('#8d8f94'));
  rock.position.set(-0.05, 1.55, -0.02);
  rock.visible = false;
  const sack = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), M('#b8a070'));
  sack.position.set(-0.05, 1.5, -0.12);
  sack.scale.set(1, 1.15, 0.9);
  sack.visible = false;
  torsoP.add(log, rock, sack);
  log.position.y -= 0.9;
  rock.position.y -= 0.9;
  sack.position.y -= 0.9;

  for (const m of [head, hair]) m.castShadow = false;
  for (const m of [torso, pelvis]) m.castShadow = true;
  body.add(pelvis);
  hips.add(body);
  g.add(hips);
  const tint = mergeStatic(g, body, [tool, log, rock, sack]);
  tint.color.set('#ffffff');
  g.userData.torsoMat = tint;
  g.userData.baseCloth = '#ffffff';
  g.userData.role = n.role;
  g.userData.mood = n.mood;
  g.userData.hips = hips;
  g.userData.tool = tool;
  g.userData.cargoMeshes = { log, rock, sack };
  g.userData.poser = new Poser(
    { body, torso: torsoP, torsoY: 0.9, head: headP, armL, armR, legL, legR },
    g,
    { stride: 2.8 },
  );
  return g;
}

/** Which animation a villager plays, from the sim task + profession (the sim only says walk/work/idle). */
export function npcClip(n: NpcState): string {
  if (n.anim === 'fight') return 'fight';
  if (n.anim === 'build') return 'hammer';
  if (n.anim === 'work') {
    if (n.taskKind === 'build') return 'hammer';
    if (n.taskKind === 'farm') return 'harvest';
    if (n.profession === 'lumberjack') return 'chop';
    if (n.profession === 'mason') return 'mine';
    if (n.profession === 'builder') return 'hammer';
    if (n.profession === 'forager' || n.profession === 'farmer') return 'harvest';
    return 'chop';
  }
  if (n.anim === 'walk') {
    if (n.cargo) return 'carry';
    if (n.profession === 'child') return 'run';
    return 'walk';
  }
  if (n.taskKind === 'trade' || n.taskKind === 'care') return 'talk';
  return 'idle';
}

export class FaunaView {
  readonly group = new THREE.Group();
  private animals = new Map<string, THREE.Group>();
  private horses = new Map<string, THREE.Group>();
  private npcs = new Map<string, THREE.Group>();
  /** 0..3: raised by the draw-call governor to thin out NPCs/animals when the frame is over budget */
  pressure = 0;

  eachBody(cb: (g: THREE.Group, x: number, y: number, z: number, h: number) => void): void {
    for (const m of this.npcs.values()) cb(m, m.position.x, m.position.y, m.position.z, 1.85);
    for (const m of this.horses.values()) cb(m, m.position.x, m.position.y, m.position.z, 1.9);
    for (const m of this.animals.values()) {
      if (!m.userData.fly) cb(m, m.position.x, m.position.y, m.position.z, 1.0);
    }
  }

  sync(animals: AnimalState[], horses: HorseState[], npcs: NpcState[], dt = 0, focus?: { x: number; z: number }) {
    let glbBudget = this.pressure === 0 ? 1 : 0;
    const fx = focus?.x ?? 0;
    const fz = focus?.z ?? 0;
    const animalKeep = new Set<string>();
    const rankedAnimals = animals
      .map((a) => ({
        a,
        d: Math.hypot(a.x - fx, a.z - fz),
        fly: BIRDS.has(a.kind),
      }))
      .filter((x) => x.d < (x.fly ? FAUNA_DRAW_DIST_FLY : FAUNA_DRAW_DIST_GROUND))
      .sort((a, b) => a.d - b.d)
      // Draw-call budget: few nearby animals; keep procedural (GLB multiplies submeshes)
      .slice(0, Math.max(1, FAUNA_DRAW_MAX - this.pressure));
    // Rigged animals are several meshes each (legs, head); cap the total so the hill stays under the draw-call budget.
    let meshBudget = Math.max(8, FAUNA_MESH_BUDGET - 6 * this.pressure);
    const drawn: typeof rankedAnimals = [];
    for (const r of rankedAnimals) {
      const cost = this.animals.get(r.a.id)?.userData.drawCost ?? 8;
      if (drawn.length > 0 && cost > meshBudget) continue;
      meshBudget -= cost;
      drawn.push(r);
    }
    for (const { a } of drawn) {
      animalKeep.add(a.id);
      let m = this.animals.get(a.id);
      if (!m) {
        m = createAnimalMesh(a.kind);
        let cost = 0;
        m.traverse((o) => { if ((o as THREE.Mesh).isMesh) cost++; });
        m.userData.drawCost = cost;
        this.animals.set(a.id, m);
        this.group.add(m);
      }
      const motion = faunaMotion(m, a.kind), distance = Math.hypot(a.x-fx,a.z-fz);
      motion.update(a, dt, distance, m.userData.swim ? a.y+.4 : a.y);
      const enableGlb = glbBudget > 0 && distance < 18 && hasFaunaModel(a.kind);
      if (enableGlb) glbBudget--;
      updateFaunaClip(m, a.kind, motion.movementSpeed, dt, enableGlb);
      m.visible = true;
    }
    for (const [id, m] of this.animals) {
      if (!animalKeep.has(id)) {
        this.group.remove(m);
        this.animals.delete(id);
      }
    }
    // Keep the ridden mount visible under the hero (ride_horse lifts bodyY ~0.5 expecting a horse).
    const nearHorses = horses
      .map((h) => ({ h, d: Math.hypot(h.x - fx, h.z - fz) }))
      // Quaternius Horse.glb ≈ 8 draw calls; beyond 45 m it is a speck
      .filter((x) => x.d < 45)
      .sort((a, b) => {
        if (a.h.mounted !== b.h.mounted) return a.h.mounted ? -1 : 1;
        return a.d - b.d;
      })
      .slice(0, 2);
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
      const motion = faunaMotion(m, 'horse'), distance = Math.hypot(h.x-fx,h.z-fz);
      motion.update(h, dt, distance);
      // Prefer Horse.glb for the nearest/ridden mount (8 meshes; reserve budget)
      const enableGlb = distance < 28 && (h.mounted || h.tamed || glbBudget > 0);
      if (enableGlb && glbBudget > 0) glbBudget--;
      updateFaunaClip(m, 'horse', motion.movementSpeed, dt, enableGlb);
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
      .filter((x) => x.d < 80)
      .sort((a, b) => a.d - b.d)
      .slice(0, Math.max(1, 3 - Math.min(2, this.pressure)))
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
        if (n.hostile) mat.color.set('#d06050');
        else if (n.hiredT > 0) mat.color.set('#8fcf80');
        else mat.color.set(m.userData.baseCloth ?? '#6a3a1a');
      }

      const poser = m.userData.poser as Poser | undefined;
      if (poser) {
        const anim = npcClip(n);
        poser.setAnim(anim);
        const before = poser.phase;
        poser.update(Math.min(dt, 0.1));
        const tool = m.userData.tool as THREE.Object3D;
        tool.visible = anim === 'chop' || anim === 'mine' || anim === 'hammer' || anim === 'harvest';
        const cm = m.userData.cargoMeshes as { log: THREE.Object3D; rock: THREE.Object3D; sack: THREE.Object3D };
        const res = n.cargo?.resource;
        cm.log.visible = res === 'wood';
        cm.rock.visible = res === 'stone';
        cm.sack.visible = !!res && res !== 'wood' && res !== 'stone';
        const strikeAt = Math.PI * 1.5;
        const TAU = Math.PI * 2;
        if ((anim === 'chop' || anim === 'mine' || anim === 'hammer') && Math.floor((poser.phase - strikeAt) / TAU) !== Math.floor((before - strikeAt) / TAU)) {
          const fwd = 0.75;
          this.emitChips(
            n.x + Math.sin(n.yaw) * fwd,
            n.y + (anim === 'hammer' ? 0.7 : 0.35),
            n.z + Math.cos(n.yaw) * fwd,
            anim === 'mine' ? 0xb8bcc4 : anim === 'hammer' ? 0xd8c090 : 0xc8a068,
          );
        }
        m.userData.clip = anim;
      }
    }
    this.updateChips(dt);
  }

  private chips: { mesh: THREE.Points; pos: Float32Array; vel: Float32Array; life: Float32Array; i: number } | null = null;
  private ensureChips() {
    if (this.chips) return this.chips;
    const N = 96;
    const pos = new Float32Array(N * 3).fill(-9999);
    const vel = new Float32Array(N * 3);
    const life = new Float32Array(N);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xc8a068, size: 0.09, sizeAttenuation: true, transparent: true, opacity: 0.95, depthWrite: false });
    const mesh = new THREE.Points(geo, mat);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    this.chips = { mesh, pos, vel, life, i: 0 };
    return this.chips;
  }
  emitChips(x: number, y: number, z: number, color: number) {
    const c = this.ensureChips();
    (c.mesh.material as THREE.PointsMaterial).color.setHex(color);
    for (let k = 0; k < 6; k++) {
      const i = c.i++ % c.life.length;
      c.pos[i * 3] = x;
      c.pos[i * 3 + 1] = y;
      c.pos[i * 3 + 2] = z;
      c.vel[i * 3] = (Math.random() - 0.5) * 1.6;
      c.vel[i * 3 + 1] = 1.2 + Math.random() * 1.4;
      c.vel[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
      c.life[i] = 0.5;
    }
  }
  private updateChips(dt: number) {
    const c = this.chips;
    if (!c) return;
    for (let i = 0; i < c.life.length; i++) {
      if (c.life[i] <= 0) {
        c.pos[i * 3 + 1] = -9999;
        continue;
      }
      c.life[i] -= dt;
      c.vel[i * 3 + 1] -= 6 * dt;
      c.pos[i * 3] += c.vel[i * 3] * dt;
      c.pos[i * 3 + 1] += c.vel[i * 3 + 1] * dt;
      c.pos[i * 3 + 2] += c.vel[i * 3 + 2] * dt;
    }
    (c.mesh.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  /** Clip name currently playing on a villager (for tests) */
  clipOf(id: string): string | undefined {
    return this.npcs.get(id)?.userData.clip;
  }
  poserOf(id: string): Poser | undefined {
    return this.npcs.get(id)?.userData.poser;
  }
}
