import { questSpeaker } from './npc-speaker'; // ==== LEAD ==== D-2b
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Poser } from './pose';
import { dynamicPart, faunaMotion, legPivot, quadParts, finishQuadHead } from './animal-rig';
import { BIRDS } from './animal-motion';
import { hasFaunaModel, updateFaunaClip } from './glb-fauna';
import { createVillager, syncFarVillagers, syncVillagerProps } from './npc-look'; // ==== WORLD ==== N1, N6, WQ1
import { npcLife } from './npc-life'; // ==== WORLD ==== N1
import { isAbed } from '@shared/world/village-day.ts'; // ==== WORLD ==== WQ2
import { villagerClipIn, pickShownVillagers, villagerDrawCap, villagerRankDist, turnToward } from './npc-style'; // ==== WORLD ==== N2, N6, WQ1
import type { AnimalState, HorseState, NpcState } from '@shared/index.ts';
import { syncHorseAnatomy, disposeHorseAnatomy, swayHorseHair } from './horse-anatomy-live.ts'; // ==== LEAD ==== anatomical horse
import { publishRiderSeat, riderSeat, setHorseGround } from './horse-gait.ts'; // ==== GROK ==== horse gait seat + hoof ground
import { frameRider, mountHeld } from './horse-fx.ts';
import { bindHorseHooves, playHorseHoof } from './horse-hoof-sfx.ts'; // ==== GROK ==== hoof on the real footfall
import { HorseGroundFx, noteHorseHoof, takeHorseMarks, tickHorseFx } from './horse-fx-live.ts';
import { syncHorseTackArt } from './horse-tack-live.ts'; // ==== LEAD ==== ChatGPT horse tack art seat (?gfx=1 only)
import { applyMoveCue } from './horse-move-cue.ts'; // ==== LEAD ==== HORSE-2 4b rear / piaffe cue
import { horseDrawCap, paintHorse } from '../render/world2/horse-coat.ts'; // ==== WORLD ==== WQ3 H1a (H3: draw cap)
import { FAUNA_DRAW_DIST_FLY, FAUNA_DRAW_DIST_GROUND, FAUNA_DRAW_MAX, FAUNA_MESH_BUDGET } from '../world/lod.ts';
import { haptics } from '../feel/haptics.ts';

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

  /** Recognizable mammal: chest+barrel+rump, neck, head+snout, ears, tail, jointed legs. */
  const mammal = (opts: {
    coat: number;
    belly?: number;
    scale?: number;
    long?: number;
    tall?: number;
    snout?: number;
    earH?: number;
    earSpread?: number;
    bushyTail?: boolean;
    antlers?: boolean;
    elk?: boolean;
    tusks?: boolean;
    mask?: number;
    eye?: number;
  }) => {
    const s = opts.scale ?? 1;
    const coat = M(opts.coat);
    const belly = M(opts.belly ?? opts.coat);
    const dark = M(0x2a2218);
    const antlerC = M(0xc4a574);
    const L = opts.long ?? 1;
    const T = opts.tall ?? 1;
    // Keep segments low: touched_* creatures must stay ≤1500 tris after G7 bake+overlays.
    const chest = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 8, 6), coat));
    chest.scale.set(1.05 * L, 0.95 * T, 0.9);
    chest.position.set(0.22 * s * L, 0.72 * s * T, 0);
    const barrel = addShadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.24 * s * T, 0.55 * s * L, 3, 6), coat));
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(-0.05 * s, 0.68 * s * T, 0);
    const rump = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.25 * s, 8, 6), coat));
    rump.scale.set(0.95, 0.9 * T, 0.95);
    rump.position.set(-0.42 * s * L, 0.7 * s * T, 0);
    const under = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 7, 5), belly));
    under.scale.set(1.4 * L, 0.7, 0.85);
    under.position.set(0, 0.52 * s * T, 0);
    const neck = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.08 * s, 0.14 * s, 0.38 * s * T, 6), coat));
    neck.position.set(0.42 * s * L, 0.95 * s * T, 0);
    neck.rotation.z = -0.55;
    const head = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.16 * s, 8, 6), coat));
    head.position.set(0.62 * s * L, 1.12 * s * T, 0);
    head.scale.set(1.05, 0.95, 0.9);
    const snoutLen = (opts.snout ?? 0.22) * s;
    const snout = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.09 * s, snoutLen, 6), coat));
    snout.rotation.z = Math.PI / 2;
    snout.position.set(0.62 * s * L + snoutLen * 0.45, 1.05 * s * T, 0);
    const nose = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 5, 4), dark));
    nose.position.set(0.62 * s * L + snoutLen * 0.85, 1.04 * s * T, 0);
    const eyeC = M(opts.eye ?? 0xd4c840);
    const eyeL = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.035 * s, 5, 4), eyeC));
    const eyeR = eyeL.clone();
    eyeL.position.set(0.7 * s * L, 1.16 * s * T, 0.09 * s);
    eyeR.position.set(0.7 * s * L, 1.16 * s * T, -0.09 * s);
    g.add(chest, barrel, rump, under, neck, head, snout, nose, eyeL, eyeR);

    const earH = (opts.earH ?? 0.14) * s;
    const earSpread = (opts.earSpread ?? 0.08) * s;
    for (const side of [-1, 1]) {
      const ear = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.045 * s, earH, 5), coat));
      ear.position.set(0.58 * s * L, 1.22 * s * T + earH * 0.35, side * earSpread);
      ear.rotation.z = side * 0.15;
      ear.rotation.x = side * 0.2;
      g.add(ear);
    }
    if (opts.mask != null) {
      const mask = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.12 * s, 7, 5), M(opts.mask)));
      mask.scale.set(0.9, 0.55, 1.1);
      mask.position.set(0.68 * s * L, 1.1 * s * T, 0);
      g.add(mask);
    }
    if (opts.tusks) {
      for (const side of [-1, 1]) {
        const tusk = addShadow(new THREE.Mesh(new THREE.ConeGeometry(0.025 * s, 0.16 * s, 5), M(0xf0e8d8)));
        tusk.rotation.z = Math.PI / 2 + side * 0.35;
        tusk.rotation.y = side * 0.4;
        tusk.position.set(0.78 * s * L, 0.98 * s * T, side * 0.1 * s);
        g.add(tusk);
      }
      const ridge = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.55 * s * L, 0.08 * s, 0.06 * s, 1, 1, 1), dark));
      ridge.position.set(-0.05 * s, 0.88 * s * T, 0);
      g.add(ridge);
    }
    if (opts.antlers) {
      const reach = opts.elk ? 0.55 : 0.42;
      for (const side of [-1, 1] as const) {
        const beam = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.022 * s, 0.032 * s, reach * s, 4), antlerC));
        // Root on the skull, beam runs BACK and OUT (almost horizontal) — never a vertical spike.
        beam.position.set(0.52 * s * L, 1.28 * s * T, side * 0.07 * s);
        beam.rotation.z = -1.25;
        beam.rotation.y = side * 0.75;
        g.add(beam);
        const tine = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.012 * s, 0.018 * s, 0.2 * s * (opts.elk ? 1.2 : 1), 4), antlerC));
        tine.position.set(0.42 * s * L, 1.42 * s * T, side * 0.22 * s);
        tine.rotation.z = -0.55;
        tine.rotation.y = side * 0.35;
        g.add(tine);
      }
    }
    const tailLen = (opts.bushyTail ? 0.55 : 0.35) * s;
    const tail = addShadow(
      new THREE.Mesh(
        opts.bushyTail
          ? new THREE.ConeGeometry(0.12 * s, tailLen, 6)
          : new THREE.CylinderGeometry(0.03 * s, 0.05 * s, tailLen, 5),
        opts.bushyTail && opts.coat === 0xc45a28 ? M(0xe8e0d8) : coat,
      ),
    );
    if (opts.bushyTail) {
      tail.rotation.z = Math.PI / 2 + 0.35;
      tail.position.set(-0.55 * s * L - tailLen * 0.25, 0.78 * s * T, 0);
    } else {
      tail.rotation.z = Math.PI / 2 + 0.5;
      tail.position.set(-0.55 * s * L, 0.72 * s * T, 0);
    }
    g.add(tail);
    dynamicPart(g, tail);
    g.userData.motionTail = tail;

    quadParts(g, barrel, head, s, {
      thick: opts.tusks ? 0.085 : 0.072,
      stanceX: 0.34 * L,
      stanceZ: 0.15,
      bodyY: 0.62 * s * T,
    });
    return { body: barrel, head };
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
    mammal({
      coat: colors[kind] ?? 0x6a7a50,
      scale,
      long: kind === 'otter' ? 1.15 : 0.9,
      tall: kind === 'bobcat' ? 1.05 : 0.85,
      snout: kind === 'raccoon' ? 0.14 : 0.16,
      earH: kind === 'bobcat' ? 0.12 : 0.1,
      bushyTail: kind === 'raccoon' || kind === 'bobcat' || kind === 'opossum',
      mask: kind === 'raccoon' ? 0x1a1a1a : undefined,
    });
  } else if (kind === 'deer' || kind === 'elk') {
    mammal({
      coat: 0x9a6b3f,
      belly: 0xd4c4a0,
      scale: kind === 'elk' ? 1.2 : 1,
      long: kind === 'elk' ? 1.15 : 1,
      tall: kind === 'elk' ? 1.15 : 1.05,
      snout: 0.2,
      earH: 0.12,
      antlers: true,
      elk: kind === 'elk',
    });
  } else if (kind === 'boar') {
    mammal({
      coat: 0x4a3a30,
      belly: 0x5a4a38,
      scale: 0.95,
      long: 1.05,
      tall: 0.85,
      snout: 0.28,
      earH: 0.1,
      tusks: true,
    });
  } else if (kind === 'wolf') {
    mammal({
      coat: 0x6a6a72,
      belly: 0x9a9aa0,
      scale: 1.0,
      long: 1.1,
      tall: 1.0,
      snout: 0.28,
      earH: 0.16,
      earSpread: 0.1,
      bushyTail: true,
      eye: 0xc8a040,
    });
  } else if (kind === 'fox') {
    mammal({
      coat: 0xc45a28,
      belly: 0xf0e8d8,
      scale: 0.72,
      long: 1.05,
      tall: 0.9,
      snout: 0.24,
      earH: 0.16,
      earSpread: 0.09,
      bushyTail: true,
      eye: 0xd4a020,
    });
  } else if (kind === 'frog') {
    mammal({ coat: 0x78904a, scale: 0.32, long: 0.7, tall: 0.55, snout: 0.08, earH: 0.02 });
  } else if (kind === 'rabbit') {
    mammal({
      coat: 0xd8c8b0,
      belly: 0xf5efe6,
      scale: 0.42,
      long: 0.75,
      tall: 0.7,
      snout: 0.1,
      earH: 0.28,
      earSpread: 0.06,
      bushyTail: false,
    });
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
  } else {
    mammal({ coat: 0x8a6a45, scale: 1, long: 1, tall: 1, snout: 0.2, earH: 0.12 });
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
  const blanket = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.48, 2, 2, 2), blanketC)); // H16: slightly narrower under saddle
  blanket.position.set(-0.05, 1.55, 0);
  // H16: narrower lateral saddle (Z 0.34 was 0.42) so locked thigh wrap clears the box without riderLift chase
  const saddle = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.34, 2, 2, 2), leather));
  saddle.position.set(0.02, 1.66, 0);
  const pommel = addShadow(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), leather)); // H16: smaller pommel — less lap intersect
  pommel.position.set(0.22, 1.78, 0);
  const cantle = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.30, 2, 2, 2), leather)); // H16: lower/narrower cantle
  cantle.position.set(-0.24, 1.78, 0);
  const breast = addShadow(new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 6, 16, Math.PI), leather));
  breast.rotation.x = Math.PI / 2;
  breast.position.set(0.35, 1.15, 0);
  const bagL = addShadow(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.2, 2, 2, 2), M(0x4a3020)));
  const bagR = bagL.clone();
  bagL.position.set(-0.45, 1.4, 0.26);
  bagR.position.set(-0.45, 1.4, -0.26);
  const bedroll = addShadow(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.55, 10), M(0x5a6a4a)));
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(-0.55, 1.72, 0);

  g.add(
    chest, withers, barrel, belly, rump, neck, headG,
    mane, maneFlare, forelock,
    blanket, saddle, pommel, cantle, breast, bagL, bagR, bedroll,
  );
  g.userData.motionHead = headG;
  // ==== LEAD begin: replaceable primitives for ChatGPT's anatomical horse (actors/horse-anatomy-live.ts) ====
  g.userData.anatomyAnchors = {
    body: g, bodyParts: [chest, withers, barrel, belly, rump, neck], maneParts: [mane, maneFlare],
    head: headG, headParts: [skull, jaw, muzzle],
    legs: (g.userData.motionLegs as THREE.Object3D[]).map((pivot, i) => ({ pivot, parts: pivot.children.slice(), hind: i >= 2 })),
  };
  // ==== LEAD end ====
  g.userData.legacyTack = [blanket, saddle, pommel, cantle, breast, bagL, bagR, bedroll]; // ==== LEAD ==== the art binding hides these while it draws the real gear
  dynamicPart(g, headG);
  g.scale.setScalar(1.08);
  return g;
}

/** WORLD N1: villagers are built by actors/npc-look.ts (face, clothes, profession gear, ~same draw calls). */
export function createNpcMesh(n: NpcState): THREE.Group {
  return createVillager(n);
}

/** Which animation a villager plays, from the sim task + profession (the sim only says walk/work/idle). */
export function npcClip(n: NpcState): string {
  return villagerClipIn(n); // ==== WORLD ==== N2/N3 (npc-style.ts: job motions, talk, sit / sleep at night)
}

/** H16 seat lock — do not retune past clearSaddle/withers trade. */
export const RIDER_LIFT = 1.90;

export class FaunaView {
  readonly group = new THREE.Group();
  private animals = new Map<string, THREE.Group>();
  private horses = new Map<string, THREE.Group>();
  private npcs = new Map<string, THREE.Group>();
  /** G207: villager wave starts this frame (drained by main → SFX). */
  private greetPings: { x: number; y: number; z: number }[] = [];
  /** 0..3: raised by the draw-call governor to thin out NPCs/animals when the frame is over budget */
  pressure = 0;

  // ==== LEAD begin: rider seat (owner: "the hero sits INSIDE the horse") ====
  private rideMesh: THREE.Group | null = null;
  /** Extra metres the ridden hero is lifted so the hips sit on the saddle.
   * Lift 1.90 clears saddle (~1.66×1.08) for H16 seat; 1.72/1.78 still clipped; 1.92+ trades withers. */
  riderLift(heroScaleY: number): number {
    const m = this.rideMesh;
    if (!m) return 0;
    return Math.max(0, RIDER_LIFT * m.scale.y + 0.02 - 1.42 * heroScaleY);
  }
  /** World metres the saddle rose or dropped this frame (0 when the gait clock is off). */
  riderBob(): number {
    const s = riderSeat();
    return s.live ? s.y : 0;
  }
  private hoovesBound = false;
  private groundFx: HorseGroundFx | null = null;
  private seatY = 0;
  /** Once: the hoof sound reads ground and weather from the live game. */
  bindHooves(src: () => { state: { weather?: string; builds?: readonly { id: string; mat?: string; x: number; z: number }[] }; waterLevel: number; heightAt(x: number, z: number): number }): void {
    if (this.hoovesBound) return;
    this.hoovesBound = true;
    bindHorseHooves(src);
  }
  /** Mounted horse mesh (H16: keep opaque under camera fade for seat/rein reads). */
  riddenMesh(): THREE.Group | null {
    return this.rideMesh;
  }
  // ==== LEAD end ====
  /** Consume pending villager-greet positions (soft hello SFX). */
  drainGreetPings(): { x: number; y: number; z: number }[] {
    if (!this.greetPings.length) return [];
    const q = this.greetPings;
    this.greetPings = [];
    return q;
  }

  eachBody(cb: (g: THREE.Group, x: number, y: number, z: number, h: number) => void): void {
    for (const m of this.npcs.values()) cb(m, m.position.x, m.position.y, m.position.z, 1.85);
    for (const m of this.horses.values()) cb(m, m.position.x, m.position.y, m.position.z, 1.9);
    for (const m of this.animals.values()) {
      if (!m.userData.fly) cb(m, m.position.x, m.position.y, m.position.z, 1.0);
    }
  }

  sync(animals: AnimalState[], horses: HorseState[], npcs: NpcState[], dt = 0, focus?: { x: number; z: number }, ground?: (x: number, z: number) => number, rider?: { mounted: boolean; anim: string }) {
    setHorseGround(ground ?? null);
    let glbBudget = this.pressure === 0 ? 1 : 0;
    const fx = focus?.x ?? 0;
    const fz = focus?.z ?? 0;
    npcs = npcs.filter((n) => !isAbed(n)); // ==== WORLD ==== WQ2: villagers asleep indoors are not drawn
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
      .slice(0, horseDrawCap(fx, fz)); // ==== WORLD ==== WQ3 H3: 2 as before, all horses of a stable when you stand at it
    this.rideMesh = null; // ==== LEAD ====
    const horseKeep = new Set(nearHorses.map((x) => x.h.id));
    for (const [id, m] of this.horses) {
      if (!horseKeep.has(id)) {
        disposeHorseAnatomy(m); // ==== LEAD ====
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
      // G157/G187: mounted ride → trot/gallop; Dash nudges into gallop blend band (>4.8)
      // ==== LEAD begin: owner: "standing, the horse still runs": the trot hint only while the horse really moves ====
      const lastX = m.userData.hx as number | undefined, lastZ = m.userData.hz as number | undefined;
      const movedSpeed = lastX === undefined || !(dt > 0) ? 0 : Math.hypot(h.x - lastX, h.z - (lastZ ?? h.z)) / dt;
      m.userData.hx = h.x; m.userData.hz = h.z;
      const moving = movedSpeed > 0.35;
      const speedHint = h.mounted && moving ? ((h.dashT ?? 0) > 0 ? 7.2 : 4.0) : undefined;
      // ==== LEAD end ====
      motion.update(h, dt, distance, h.y, speedHint);
      const gaitSpeed = motion.movementSpeed;
      // Prefer Horse.glb for the nearest/ridden mount (8 meshes; reserve budget)
      const enableGlb = distance < 28 && (h.mounted || h.tamed || glbBudget > 0);
      if (enableGlb && glbBudget > 0) glbBudget--;
      updateFaunaClip(m, 'horse', gaitSpeed, dt, enableGlb);
      m.visible = true;
      const held = mountHeld(!!rider?.mounted, !!h.mounted, rider?.anim ?? '');
      if (held || h.mounted) this.rideMesh = m; // ==== LEAD ====
      paintHorse(m, h); // ==== WORLD ==== WQ3 H1a: own coat, marking, size; wild horses carry no tack
      const focusId = nearHorses.find((x) => x.h.mounted)?.h.id ?? nearHorses[0]?.h.id;
      syncHorseAnatomy(m, h, distance, h.id === focusId); // ==== LEAD ==== ChatGPT anatomical body/head/legs/mane; far sculpt when this horse is not the one you are on or looking at
      tickHorseFx(m, dt, gaitSpeed, held || !!h.mounted, h.x, h.y, h.z, h.yaw);
      swayHorseHair(m, gaitSpeed, dt); // ==== LEAD ==== L5c mane sways, sculpted tail
      if (held || h.mounted) {
        const seat = m.userData.horseSeat as { y: number; pitch: number; roll: number; loin: number; lead: number; hands: number; live: boolean } | undefined;
        if (seat) {
          const fr = frameRider({ playerMounted: !!rider?.mounted, horseMounted: !!h.mounted, anim: rider?.anim ?? '', saddle: seat.y, prev: this.seatY, dt });
          this.seatY = fr.y;
          publishRiderSeat({ ...seat, y: fr.y, live: true });
        }
      }
      const lands = m.userData.horseLandings as { x: number; y: number; z: number }[] | undefined;
      if (lands) for (const hit of lands) {
        playHorseHoof(hit.x, hit.y, hit.z);
        noteHorseHoof(hit.x, hit.y, hit.z, h.yaw, gaitSpeed, true);
      }
      syncHorseTackArt(m, h, distance); // ==== LEAD ==== ?gfx=1: the horse's real worn gear by ChatGPT's tack art
      applyMoveCue(m, h, performance.now() / 1000); // ==== LEAD ==== HORSE-2 4b rear / piaffe
    }
    if (!this.rideMesh) {
      this.seatY = frameRider({ playerMounted: false, horseMounted: false, anim: '', saddle: 0, prev: this.seatY, dt }).y;
      publishRiderSeat({ y: this.seatY, pitch: 0, roll: 0, loin: 0, lead: 1, hands: 0, live: false }); // ==== GROK ==== hips ease off the saddle, they do not drop through it
    }
    if (!this.groundFx) { this.groundFx = new HorseGroundFx(); this.group.add(this.groundFx.group); }
    for (const mark of takeHorseMarks()) this.groundFx.spawn(mark);
    this.groundFx.update(dt);
    const alive = new Set(npcs.map((n) => n.id));
    for (const [id, m] of this.npcs) {
      if (!alive.has(id)) {
        this.group.remove(m);
        this.npcs.delete(id);
      }
    }
    const nearNpcs = pickShownVillagers(npcs.map((n) => ({ id: n.id, n, d: villagerRankDist(n, Math.hypot(n.x - fx, n.z - fz)) })), new Set(this.npcs.keys()), villagerDrawCap(this.pressure)).map((x) => x.n); // ==== WORLD ==== N6: was the 1–3 nearest (pop = "teleport")
    const nearNpcIds = new Set(nearNpcs.map((n) => n.id));
    syncFarVillagers(this.group, npcs, nearNpcIds, fx, fz, dt, this.pressure); // ==== WORLD ==== WQ1: 1-mesh villagers beyond the 3 full rigs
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
        m.visible = false; // ==== WORLD ==== N6: the first frame takes the sim yaw as is
        this.npcs.set(n.id, m);
        this.group.add(m);
      }
      // Children may mature — refresh scale via hips
      if (m.userData.hips) {
        const scale = n.role === 'child' ? 0.62 : n.role === 'elder' ? 0.92 : 1;
        (m.userData.hips as THREE.Group).scale.setScalar(scale);
      }
      m.position.set(n.x, n.y, n.z);
      m.rotation.y = m.visible ? turnToward(m.rotation.y, questSpeaker() === n.id && focus ? Math.atan2(focus.x - n.x, focus.z - n.z) : n.yaw, dt) : n.yaw; // ==== WORLD ==== N6 no instant spins; ==== LEAD ==== D-2b the speaker faces the hero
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
        const life = npcLife(m, n, anim, dt, focus, nearNpcs); // ==== WORLD ==== N1 look at player, idle fidgets, age
        // G207: soft greet SFX when a villager starts waving
        // G260: soft liveops haptic with the wave hello (pairs with npc-greet SFX)
        if (life.greetStarted) {
          this.greetPings.push({ x: n.x, y: n.y, z: n.z });
          haptics.pulse('liveops');
        }
        syncVillagerProps(m, n); // ==== WORLD ==== N2/N6: the work's tool, the yard pile in front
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
