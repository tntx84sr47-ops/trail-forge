import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Poser } from './pose';
import { shapedToolMesh } from './tool-meshes.ts';
import { attachCompanionGear, makeGearSockets, wearCompanionGear } from './companion-gear.ts';

export type HeroId = 'hero' | 'jacqueline';
export type CompanionId = 'adam';

export interface HeroTextures {
  face: THREE.Texture;
  shirt: THREE.Texture;
  jeans: THREE.Texture;
  cast?: THREE.Texture;
}

export interface AdamTextures {
  face: THREE.Texture;
  shirt: THREE.Texture;
  pants: THREE.Texture;
}

export interface CharacterRig {
  root: THREE.Object3D;
  id: string;
  /** Extra yaw so GLB forward matches game facing (Quaternius often needs π). */
  facingOffset?: number;
  setAnim(name: string): void;
  update(dt: number, camera?: THREE.Camera): void;
  setVisibleBody(visible: boolean): void;
  holdTool(kind: string | null): void;
  /** G178: off-hand prop (left fist), e.g. trail lantern at night. */
  holdOffhand?(kind: string | null): void;
  /** G161: show worn equipment meshes on body (adult hero). */
  wearGear?(equipment: Partial<Record<'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'bag', string | undefined>>, grades?: Partial<Record<'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'bag', number | undefined>>): void;
  setCarried?(on: boolean): void;
  setSlots?(slots: { shirt: string; pants: string; hair: string; accent: string }): void;
  /** Joint animation driver (hierarchical rigs) */
  poser?: import('./pose').Poser;
}

/** Create a joint pivot at an absolute rest position (rig frame); `into` re-parents rest-pose meshes under it. */
export function joint(parent: THREE.Object3D, abs: [number, number, number], parentAbs: [number, number, number] = [0, 0, 0]) {
  const g = new THREE.Group();
  g.userData.abs = abs;
  g.position.set(abs[0] - parentAbs[0], abs[1] - parentAbs[1], abs[2] - parentAbs[2]);
  parent.add(g);
  return g;
}
export function into(pv: THREE.Object3D, ...objs: THREE.Object3D[]) {
  const a = pv.userData.abs as [number, number, number];
  for (const o of objs) {
    o.position.x -= a[0];
    o.position.y -= a[1];
    o.position.z -= a[2];
    pv.add(o);
  }
}

function M(color: string | number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.05, ...opts });
}

function prep(tex: THREE.Texture) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}


/**
 * Merge static rest-pose meshes sharing one material under each joint (and the hips) into one mesh,
 * so a textured rig costs a handful of draw calls instead of 30-50. Skips tools, translucent
 * and named parts (cast, ponytail) that other code looks up.
 */
export function mergeStatic(root: THREE.Object3D, hips: THREE.Object3D, skip: THREE.Object3D[] = []) {
  root.updateMatrixWorld(true);
  const vertexMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.03 });
  const containers: THREE.Object3D[] = [hips];
  hips.traverse((o) => {
    if (o !== hips && o.userData.abs) containers.push(o);
  });
  const skipSet = new Set(skip);
  for (const c of containers) {
    const buckets = new Map<THREE.Material, THREE.Mesh[]>();
    const walk = (o: THREE.Object3D) => {
      for (const ch of o.children) {
        if (skipSet.has(ch) || ch.userData.abs || ch.name) continue;
        const m = ch as THREE.Mesh;
        if (m.isMesh) {
          const mat = m.material;
          if (Array.isArray(mat) || mat.transparent || !m.visible) continue;
          const plain = !(mat as THREE.MeshStandardMaterial).map;
          const key = plain ? vertexMat : mat;
          const list = buckets.get(key) ?? [];
          list.push(m);
          buckets.set(key, list);
        } else walk(ch);
      }
    };
    walk(c);
    const inv = new THREE.Matrix4().copy(c.matrixWorld).invert();
    for (const [material, list] of buckets) {
      if (list.length < 2) continue;
      const geos = list.map((m) => {
        const g = m.geometry.clone();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        const flat = g.index ? g.toNonIndexed() : g;
        for (const k of Object.keys(flat.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') flat.deleteAttribute(k);
        const n = flat.attributes.position.count;
        if (!flat.attributes.uv) flat.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
        if (material === vertexMat) {
          const col = (m.material as THREE.MeshStandardMaterial).color;
          const arr = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) {
            arr[i * 3] = col.r;
            arr[i * 3 + 1] = col.g;
            arr[i * 3 + 2] = col.b;
          }
          flat.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        }
        return flat;
      });
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = list.some((m) => m.castShadow);
      for (const m of list) {
        m.parent?.remove(m);
        m.geometry.dispose();
      }
      c.add(mesh);
    }
  }
  return vertexMat;
}

/** Soft-GL / budget path: ~10 meshes, still a readable silhouette (no boxes). */
export function createHeroCompact(textures?: HeroTextures): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-hero';
  const hips = new THREE.Group();
  const shirt = textures?.shirt
    ? new THREE.MeshStandardMaterial({ map: prep(textures.shirt), roughness: 0.75 })
    : M('#3a3a42');
  const jeans = textures?.jeans
    ? new THREE.MeshStandardMaterial({ map: prep(textures.jeans), roughness: 0.85 })
    : M('#3a5a88');
  const skin = M('#e8c4a8');
  const hair = M('#1a120c');
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.5, 6, 10), shirt);
  torso.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skin);
  head.position.y = 1.58;
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 8), hair);
  hairCap.position.set(0, 1.64, -0.02);
  hairCap.scale.set(1.05, 0.7, 1.1);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), jeans);
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.1, 0.5, 0.9);
  const thighL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.28, 5, 8), jeans);
  const thighR = thighL.clone();
  thighL.position.set(-0.1, 0.55, 0);
  thighR.position.set(0.1, 0.55, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.28, 5, 8), skin);
  const armR = armL.clone();
  armL.position.set(-0.3, 1.05, 0);
  armR.position.set(0.3, 1.05, 0);
  const tool = new THREE.Group();
  tool.position.set(0.32, 0.9, 0.1);
  hips.add(torso, head, hairCap, pelvis, thighL, thighR, armL, armR, tool);
  root.add(hips);
  let anim = 'idle';
  let phase = 0;
  return {
    root,
    id: 'hero',
    setSlots() {},
    setAnim(name) {
      anim = name;
    },
    holdTool(kind) {
      while (tool.children.length) tool.remove(tool.children[0]!);
      if (!kind) return;
      const shaped = shapedToolMesh(kind);
      if (shaped) tool.add(shaped);
      else tool.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), M(0x6a4a2a)));
    },
    setVisibleBody(v) {
      hips.visible = v;
    },
    update(dt) {
      phase += dt * (anim === 'sprint' || anim === 'run' ? 10 : anim === 'walk' ? 6 : 2);
      const s = Math.sin(phase);
      if (anim === 'idle') {
        thighL.rotation.x = s * 0.04;
        thighR.rotation.x = -s * 0.04;
      } else {
        thighL.rotation.x = s * 0.5;
        thighR.rotation.x = -s * 0.5;
        armL.rotation.x = -s * 0.45;
        armR.rotation.x = s * 0.45;
      }
    },
  };
}

export function createAdamCompact(textures?: AdamTextures): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-adam';
  const hips = new THREE.Group();
  const shirt = textures?.shirt
    ? new THREE.MeshStandardMaterial({ map: prep(textures.shirt), roughness: 0.75 })
    : M('#c45a48');
  const pants = textures?.pants
    ? new THREE.MeshStandardMaterial({ map: prep(textures.pants), roughness: 0.85 })
    : M('#3a4a68');
  const skin = M('#f0d0b0');
  const hat = M('#c43028');
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.4, 6, 10), shirt);
  torso.position.y = 0.95;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skin);
  head.position.y = 1.32;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), hat);
  cap.position.set(0, 1.4, 0);
  cap.scale.set(1.05, 0.55, 1.05);
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), pants);
  pelvis.position.y = 0.72;
  const thighL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 5, 8), pants);
  const thighR = thighL.clone();
  thighL.position.set(-0.08, 0.45, 0);
  thighR.position.set(0.08, 0.45, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.22, 5, 8), skin);
  const armR = armL.clone();
  armL.position.set(-0.24, 0.9, 0);
  armR.position.set(0.24, 0.9, 0);
  const tool = new THREE.Group();
  hips.add(torso, head, cap, pelvis, thighL, thighR, armL, armR, tool);
  root.add(hips);
  let anim = 'idle';
  let phase = 0;
  let carried = false;
  return {
    root,
    id: 'adam',
    setSlots() {},
    setAnim(name) {
      anim = name;
    },
    setCarried(on) {
      carried = on;
    },
    holdTool(kind) {
      while (tool.children.length) tool.remove(tool.children[0]!);
      if (!kind) return;
      tool.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.06), M(0x6a4a2a)));
    },
    setVisibleBody(v) {
      hips.visible = v;
    },
    update(dt) {
      phase += dt * (anim === 'walk' || anim === 'run' ? 7 : 2);
      const s = Math.sin(phase);
      if (carried) {
        thighL.rotation.x = 0.8;
        thighR.rotation.x = 0.8;
        return;
      }
      thighL.rotation.x = s * 0.45;
      thighR.rotation.x = -s * 0.45;
      armL.rotation.x = -s * 0.4;
      armR.rotation.x = s * 0.4;
    },
  };
}

/** Jacqueline: stylized painted portrait + dark-grey/pink tee, jeans, left-leg cast. */
export function createHeroStylized(textures?: HeroTextures): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-hero';

  if (textures) {
    prep(textures.face);
    prep(textures.shirt);
    prep(textures.jeans);
    if (textures.cast) prep(textures.cast);
    textures.shirt.wrapS = textures.shirt.wrapT = THREE.RepeatWrapping;
    textures.shirt.repeat.set(2.2, 2.8);
    textures.jeans.wrapS = textures.jeans.wrapT = THREE.RepeatWrapping;
    textures.jeans.repeat.set(1.6, 2.2);
  }

  const mats = {
    skin: M('#e8c4a8'),
    hair: M('#ebd29a'), // light blonde
    shirt: textures
      ? new THREE.MeshStandardMaterial({ map: textures.shirt, roughness: 0.75, metalness: 0.02 })
      : M('#3a3d42'),
    jeans: textures
      ? new THREE.MeshStandardMaterial({ map: textures.jeans, roughness: 0.85, metalness: 0.02 })
      : M('#7aa0c8'),
    cast: textures?.cast
      ? new THREE.MeshStandardMaterial({ map: textures.cast, roughness: 0.92, metalness: 0.0 })
      : M('#e6e8ec'),
    castWrap: M('#2860b4'),
    belt: M('#141414'),
    buckle: M('#c8ccd0', { metalness: 0.75, roughness: 0.32 }),
    shoe: M('#111111'),
    sole: M('#f5f5f2'),
    lace: M('#ffffff'),
  };

  const hips = new THREE.Group();

  // Athletic build (shoulders / arms / legs split for silhouette). WORLD S-a1768ba: segment counts sized for the screen (was ~169k
  // triangles in view on v2 High, more than all trees; Adam got the same in c89a6ce8) — smooth shading keeps the look.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.52, 11, 31), mats.shirt);
  torso.position.y = 1.22;
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 35, 27), mats.shirt);
  chest.position.set(0, 1.36, 0.02);
  chest.scale.set(1.12, 0.65, 0.82);
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 16), mats.shirt);
  const shoulderR = shoulderL.clone();
  shoulderL.position.set(-0.28, 1.4, 0);
  shoulderR.position.set(0.28, 1.4, 0);

  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.22, 21, 2), mats.shirt);
  const sleeveR = sleeveL.clone();
  sleeveL.position.set(-0.33, 1.18, 0);
  sleeveR.position.set(0.33, 1.18, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.12, 21, 2), mats.skin);
  neck.position.y = 1.52;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 40, 30), mats.skin);
  head.position.y = 1.66;
  head.castShadow = true;
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 12), mats.skin);
  const earR = earL.clone();
  earL.position.set(-0.165, 1.66, 0);
  earR.position.set(0.165, 1.66, 0);
  earL.scale.set(0.55, 1, 0.8);
  earR.scale.set(0.55, 1, 0.8);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), mats.skin);
  jaw.position.set(0, 1.56, 0.04);
  jaw.scale.set(1.05, 0.55, 0.9);

  let faceBillboard: THREE.Mesh | null = null;
  if (textures?.face) {
    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.face,
      roughness: 0.48,
      metalness: 0.0,
      transparent: true,
      alphaTest: 0.12,
      depthWrite: false,
    });
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34, 4, 4), faceMat);
    faceFront.position.set(0, 1.66, 0.17);
    hips.add(faceFront);
    const billMat = faceMat.clone();
    billMat.side = THREE.DoubleSide;
    faceBillboard = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4, 4, 4), billMat);
    faceBillboard.position.set(0, 1.74, 0);
    faceBillboard.renderOrder = 2;
    root.add(faceBillboard);
  } else {
    const eye = M('#2a2218');
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 16, 12), eye);
    const eyeR = eyeL.clone();
    eyeL.position.set(-0.05, 1.68, 0.155);
    eyeR.position.set(0.05, 1.68, 0.155);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 14), mats.hair);
    const browL = brow.clone();
    const browR = brow.clone();
    browL.position.set(-0.05, 1.705, 0.15);
    browR.position.set(0.05, 1.705, 0.15);
    browL.rotation.z = 0.15;
    browR.rotation.z = -0.15;
    hips.add(eyeL, eyeR, browL, browR);
  }

  // Center-parted light hair + ponytail
  const hairSide = new THREE.Mesh(new THREE.SphereGeometry(0.178, 35, 27), mats.hair);
  hairSide.position.set(0, 1.68, -0.01);
  hairSide.scale.set(1.06, 0.72, 1.05);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 18), mats.hair);
  hairTop.position.set(0, 1.82, 0.02);
  hairTop.scale.set(1.15, 0.85, 0.95);
  const hairFringe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 16), mats.hair);
  hairFringe.position.set(0.02, 1.78, 0.1);
  hairFringe.scale.set(1.3, 0.55, 0.7);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), mats.hair);
  hairBack.position.set(0, 1.72, -0.1);
  hairBack.scale.set(1.15, 0.7, 0.75);
  const ponytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.28, 6, 16), mats.hair);
  ponytail.name = 'ponytail';
  ponytail.position.set(0.02, 1.55, -0.18);
  ponytail.rotation.x = 0.55;
  const ponyTie = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 14), M('#d4789c'));
  ponyTie.position.set(0.02, 1.72, -0.14);
  ponyTie.rotation.x = Math.PI / 2;

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.028, 12, 37), mats.belt);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.96;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.04), mats.buckle);
  buckle.position.set(0, 0.96, 0.225);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.195, 30, 22), mats.jeans);
  pelvis.position.y = 0.9;
  pelvis.scale.set(1.12, 0.48, 0.85);

  const thighL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 9, 25), mats.jeans);
  const thighR = thighL.clone();
  thighL.position.set(-0.105, 0.62, 0);
  thighR.position.set(0.105, 0.62, 0);
  const kneeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 14), mats.jeans);
  const kneeR = kneeL.clone();
  kneeL.position.set(-0.105, 0.42, 0.02);
  kneeR.position.set(0.105, 0.42, 0.02);
  // Left leg in plaster cast + blue wrap; right jeans
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 9, 25), mats.cast);
  legL.name = 'cast';
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.28, 9, 25), mats.jeans);
  legL.position.set(-0.105, 0.22, 0);
  legR.position.set(0.105, 0.22, 0);
  const wrapBand = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 17), mats.castWrap);
  wrapBand.rotation.x = Math.PI / 2;
  wrapBand.position.set(-0.105, 0.32, 0);
  const wrapBand2 = wrapBand.clone();
  wrapBand2.position.set(-0.105, 0.18, 0);
  thighL.castShadow = true;
  thighR.castShadow = true;
  legL.castShadow = true;
  legR.castShadow = true;

  const makeShoe = (x: number, casted = false) => {
    const g = new THREE.Group();
    if (casted) {
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.16, 8, 20), mats.cast);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(0, 0.08, 0.05);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), mats.castWrap);
      tip.position.set(0, 0.06, 0.14);
      g.add(boot, tip);
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.12, 8, 20), mats.shoe);
      body.rotation.x = Math.PI / 2;
      body.position.set(0, 0.07, 0.06);
      const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 8, 20), mats.sole);
      sole.rotation.x = Math.PI / 2;
      sole.position.set(0, 0.02, 0.05);
      const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.08, 4, 14), mats.lace);
      lace.rotation.x = Math.PI / 2;
      lace.position.set(0, 0.12, 0.08);
      g.add(body, sole, lace);
    }
    g.position.set(x, 0, 0);
    return g;
  };

  const upperArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 9, 20), mats.skin);
  const upperArmR = upperArmL.clone();
  upperArmL.position.set(-0.34, 1.18, 0);
  upperArmR.position.set(0.34, 1.18, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 9, 20), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.34, 0.98, 0);
  armR.position.set(0.34, 0.98, 0);
  const makeHand = (x: number) => {
    const g = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.048, 18, 14), mats.skin);
    g.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 4, 11), mats.skin);
      f.position.set((i - 1.5) * 0.018, -0.055, 0.02 + i * 0.008);
      f.rotation.x = 0.4;
      g.add(f);
    }
    g.position.set(x, 0.86, 0.02);
    return g;
  };
  const handL = makeHand(-0.34);
  const handR = makeHand(0.34);

  const tool = new THREE.Group();
  tool.position.set(0.36, 0.92, 0.18);

  const shoeL = makeShoe(-0.105, true);
  const shoeR = makeShoe(0.105, false);
  const faceBits = [...hips.children];
  const HIP: [number, number, number] = [0, 0.92, 0];
  const torsoP = joint(hips, HIP);
  const headP = joint(torsoP, [0, 1.58, 0], HIP);
  const headParts: THREE.Object3D[] = [head, earL, earR, jaw, hairSide, hairTop, hairFringe, hairBack, ponytail, ponyTie];
  into(headP, ...headParts, ...faceBits);
  const mkArm = (side: -1 | 1, upper: THREE.Mesh, sleeve: THREE.Mesh, shoulderBall: THREE.Mesh, fore: THREE.Mesh, hand: THREE.Group) => {
    const sp = joint(torsoP, [side * 0.31, 1.38, 0], HIP);
    const ep = joint(sp, [side * 0.34, 1.07, 0], [side * 0.31, 1.38, 0]);
    into(sp, shoulderBall, sleeve, upper);
    into(ep, fore, hand);
    return { shoulder: sp, elbow: ep };
  };
  const armLJ = mkArm(-1, upperArmL, sleeveL, shoulderL, armL, handL);
  const armRJ = mkArm(1, upperArmR, sleeveR, shoulderR, armR, handR);
  into(armRJ.elbow, tool);
  tool.position.set(0, -0.15, 0.1);
  const HIPS_L: [number, number, number] = [-0.105, 0.88, 0];
  const HIPS_R: [number, number, number] = [0.105, 0.88, 0];
  const mkLeg = (hipAbs: [number, number, number], thigh: THREE.Mesh, knee: THREE.Mesh, shin: THREE.Mesh, shoe: THREE.Group, extra: THREE.Object3D[]) => {
    const hp = joint(hips, hipAbs);
    const kneeAbs: [number, number, number] = [hipAbs[0], 0.42, 0];
    const kp = joint(hp, kneeAbs, hipAbs);
    const footAbs: [number, number, number] = [hipAbs[0], 0.1, 0];
    const fp = joint(kp, footAbs, kneeAbs);
    into(hp, thigh);
    into(kp, knee, shin, ...extra);
    into(fp, shoe);
    return { hip: hp, knee: kp, foot: fp };
  };
  const legLJ = mkLeg(HIPS_L, thighL, kneeL, legL, shoeL, [wrapBand, wrapBand2]);
  const legRJ = mkLeg(HIPS_R, thighR, kneeR, legR, shoeR, []);
  into(torsoP, torso, chest, neck);
  hips.add(pelvis, belt, buckle);
  root.add(hips);
  ponytail.name = 'ponytail';
  mergeStatic(root, hips, [tool]);

  const poser = new Poser(
    { body: hips, torso: torsoP, torsoY: 0.92, head: headP, armL: armLJ, armR: armRJ, legL: legLJ, legR: legRJ },
    root,
    { idle: 'crossed', stiffKneeL: true, persona: 'open', speakKey: 'jacqueline' }, // ==== LEAD ==== persona: ChatGPT idle layer
  );
  faceBillboard?.userData && (faceBillboard.userData.followHead = headP);

  // G179: Jacqueline stylized wardrobe sockets (hat/vest/bag/…)
  const gearSock = makeGearSockets();
  attachCompanionGear(gearSock, {
    head: headP,
    torso: torsoP,
    body: hips,
    elbowL: armLJ.elbow,
    elbowR: armRJ.elbow,
    footL: legLJ.foot,
    footR: legRJ.foot,
  }, 0.95);

  function makeToolMesh(kind: string | null) {
    while (tool.children.length) tool.remove(tool.children[0]);
    if (!kind) return;
    const shaped = shapedToolMesh(kind);
    if (shaped) {
      tool.add(shaped);
      return;
    }
    const long = kind.includes('rifle') || kind.includes('gun');
    const mesh = new THREE.Mesh(
      long ? new THREE.BoxGeometry(0.07, 0.07, 0.75) : new THREE.BoxGeometry(0.09, 0.5, 0.09),
      M(0x6a4a2a),
    );
    if (long) mesh.position.set(0, 0.05, 0.22);
    tool.add(mesh);
  }

  const headC = new THREE.Vector3();
  return {
    root,
    id: 'hero',
    setSlots() {},
    setAnim: (name) => poser.setAnim(name),
    setCarried: (on) => poser.setCarried(on),
    holdTool: makeToolMesh,
    wearGear: (eq, grades) => wearCompanionGear(gearSock, eq, grades),
    poser,
    setVisibleBody(v) {
      hips.visible = v;
      // The painted portrait is a camera-facing card. Cast look hides it; do not turn it back on.
      if (faceBillboard && !faceBillboard.userData.castHidden) faceBillboard.visible = v;
    },
    update(dt, camera) {
      poser.update(dt);
      if (faceBillboard && camera && faceBillboard.visible && !faceBillboard.userData.castHidden) {
        headC.set(0, 0.1, 0);
        headP.localToWorld(headC);
        root.worldToLocal(headC);
        const camLocal = camera.position.clone();
        root.worldToLocal(camLocal);
        const toward = camLocal.clone().sub(headC);
        if (toward.lengthSq() > 1e-6) toward.normalize();
        else toward.set(0, 0, 1);
        faceBillboard.position.set(headC.x + toward.x * 0.28, headC.y + toward.y * 0.05, headC.z + toward.z * 0.28);
        faceBillboard.lookAt(camLocal);
      }
    },
  };
}

/** Toddler companion Adam — stylized painted portrait (ginger hair, striped tee). */
export function createAdamCompanion(textures?: AdamTextures): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-adam';
  root.scale.setScalar(0.78);

  if (textures) {
    prep(textures.face);
    prep(textures.shirt);
    prep(textures.pants);
    textures.shirt.wrapS = textures.shirt.wrapT = THREE.ClampToEdgeWrapping;
    textures.pants.wrapS = textures.pants.wrapT = THREE.RepeatWrapping;
    textures.pants.repeat.set(1.4, 1.8);
  }

  const mats = {
    skin: M('#e8c4a8'),
    hair: M('#c45a28'), // ginger / strawberry
    shirt: textures
      ? new THREE.MeshStandardMaterial({ map: textures.shirt, roughness: 0.78, metalness: 0.02 })
      : M('#b8c4cc'),
    pants: textures
      ? new THREE.MeshStandardMaterial({ map: textures.pants, roughness: 0.82, metalness: 0.02 })
      : M('#8fbc9a'),
    sock: M('#d8d8d8'),
  };

  const hips = new THREE.Group();
  // Toddler proportions; segment counts sized for a ~150 px tall figure at DPR 3 (smooth shading hides the rest)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 10, 32), mats.shirt);
  torso.position.y = 1.05;
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 22), mats.shirt);
  chest.position.set(0, 1.12, 0.02);
  chest.scale.set(1.15, 0.7, 0.9);
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), mats.shirt);
  const shoulderR = shoulderL.clone();
  shoulderL.position.set(-0.26, 1.18, 0);
  shoulderR.position.set(0.26, 1.18, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 22, 2), mats.skin);
  neck.position.y = 1.32;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 40, 30), mats.skin);
  head.position.y = 1.5;
  head.castShadow = true;
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 10), mats.skin);
  const earR = earL.clone();
  earL.position.set(-0.185, 1.5, 0);
  earR.position.set(0.185, 1.5, 0);
  earL.scale.set(0.55, 1, 0.8);
  earR.scale.set(0.55, 1, 0.8);

  let faceBillboard: THREE.Mesh | null = null;
  if (textures?.face) {
    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.face,
      roughness: 0.5,
      metalness: 0,
      transparent: true,
      alphaTest: 0.12,
      depthWrite: false,
    });
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36, 4, 4), faceMat);
    faceFront.position.set(0, 1.5, 0.185);
    hips.add(faceFront);
    const billMat = faceMat.clone();
    billMat.side = THREE.DoubleSide;
    faceBillboard = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4, 4, 4), billMat);
    faceBillboard.position.set(0, 1.55, 0);
    faceBillboard.renderOrder = 2;
    root.add(faceBillboard);
  }

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.205, 36, 26), mats.hair);
  hair.position.set(0, 1.54, -0.01);
  hair.scale.set(1.05, 0.78, 1.05);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), mats.hair);
  tuft.position.set(0.02, 1.7, 0.06);
  tuft.scale.set(1.1, 0.85, 0.9);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 12), mats.hair);
  fringe.position.set(0.04, 1.62, 0.12);
  fringe.scale.set(1.2, 0.55, 0.7);
  const hairSide = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 12), mats.hair);
  hairSide.position.set(-0.12, 1.55, 0.02);
  hairSide.scale.set(0.9, 0.7, 0.85);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 26, 18), mats.pants);
  pelvis.position.y = 0.82;
  pelvis.scale.set(1.15, 0.5, 0.9);

  const thighL = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.18, 8, 22), mats.pants);
  const thighR = thighL.clone();
  thighL.position.set(-0.1, 0.55, 0);
  thighR.position.set(0.1, 0.55, 0);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.16, 8, 22), mats.pants);
  const legR = legL.clone();
  legL.position.set(-0.1, 0.3, 0);
  legR.position.set(0.1, 0.3, 0);

  const sockL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.12, 20, 2), mats.sock);
  const sockR = sockL.clone();
  sockL.position.set(-0.1, 0.08, 0.02);
  sockR.position.set(0.1, 0.08, 0.02);
  const shoeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.08, 6, 16), mats.sock);
  const shoeR = shoeL.clone();
  shoeL.rotation.x = Math.PI / 2;
  shoeR.rotation.x = Math.PI / 2;
  shoeL.position.set(-0.1, 0.03, 0.04);
  shoeR.position.set(0.1, 0.03, 0.04);

  const upperL = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.09, 8, 20), mats.skin);
  const upperR = upperL.clone();
  upperL.position.set(-0.29, 1.07, 0);
  upperR.position.set(0.29, 1.07, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.1, 8, 20), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.29, 0.87, 0);
  armR.position.set(0.29, 0.87, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), mats.skin);
  const handR = handL.clone();
  handL.position.set(-0.29, 0.76, 0.02);
  handR.position.set(0.29, 0.76, 0.02);

  const tool = new THREE.Group();
  tool.name = 'adam-held-tool';
  tool.position.set(0.32, 0.88, 0.12);

  const faceBits = [...hips.children];
  const HIP: [number, number, number] = [0, 0.8, 0];
  const torsoP = joint(hips, HIP);
  const headP = joint(torsoP, [0, 1.42, 0], HIP);
  into(headP, head, earL, earR, hair, tuft, fringe, hairSide, ...faceBits);
  into(torsoP, torso, chest, neck);
  const mkArm = (side: -1 | 1, upper: THREE.Mesh, shoulderBall: THREE.Mesh, fore: THREE.Mesh, hand: THREE.Mesh) => {
    const sp = joint(torsoP, [side * 0.28, 1.17, 0], HIP);
    const ep = joint(sp, [side * 0.29, 0.97, 0], [side * 0.28, 1.17, 0]);
    into(sp, shoulderBall, upper);
    into(ep, fore, hand);
    return { shoulder: sp, elbow: ep };
  };
  const armLJ = mkArm(-1, upperL, shoulderL, armL, handL);
  const armRJ = mkArm(1, upperR, shoulderR, armR, handR);
  into(armRJ.elbow, tool);
  tool.position.set(0, -0.12, 0.1);
  const mkLeg = (x: number, thigh: THREE.Mesh, shin: THREE.Mesh, sock: THREE.Mesh, shoe: THREE.Mesh) => {
    const hipAbs: [number, number, number] = [x, 0.76, 0];
    const kneeAbs: [number, number, number] = [x, 0.4, 0];
    const footAbs: [number, number, number] = [x, 0.1, 0];
    const hp = joint(hips, hipAbs);
    const kp = joint(hp, kneeAbs, hipAbs);
    const fp = joint(kp, footAbs, kneeAbs);
    into(hp, thigh);
    into(kp, shin);
    into(fp, sock, shoe);
    return { hip: hp, knee: kp, foot: fp };
  };
  const legLJ = mkLeg(-0.1, thighL, legL, sockL, shoeL);
  const legRJ = mkLeg(0.1, thighR, legR, sockR, shoeR);
  hips.add(pelvis);
  root.add(hips);
  mergeStatic(root, hips, [tool]);

  const poser = new Poser(
    { body: hips, torso: torsoP, torsoY: 0.8, head: headP, armL: armLJ, armR: armRJ, legL: legLJ, legR: legRJ },
    root,
    { stride: 3.0, persona: 'child', speakKey: 'adam' }, // ==== LEAD ====
  );
  // G179: Adam wardrobe sockets (smaller scale)
  const gearSock = makeGearSockets();
  attachCompanionGear(gearSock, {
    head: headP,
    torso: torsoP,
    body: hips,
    elbowL: armLJ.elbow,
    elbowR: armRJ.elbow,
    footL: legLJ.foot,
    footR: legRJ.foot,
  }, 0.82);
  const headC = new THREE.Vector3();

  return {
    root,
    id: 'adam',
    setSlots() {},
    setAnim: (name) => poser.setAnim(name),
    setCarried: (on) => poser.setCarried(on),
    wearGear: (eq, grades) => wearCompanionGear(gearSock, eq, grades),
    poser,
    holdTool(kind) {
      while (tool.children.length) tool.remove(tool.children[0]);
      if (!kind) return;
      const shaped = shapedToolMesh(kind);
      if (shaped) tool.add(shaped);
      else tool.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), M(0x6a4a2a)));
    },
    setVisibleBody(v) {
      hips.visible = v;
      // The painted portrait is a camera-facing card. Cast look hides it; do not turn it back on.
      if (faceBillboard && !faceBillboard.userData.castHidden) faceBillboard.visible = v;
    },
    update(dt, camera) {
      poser.update(dt);
      if (faceBillboard && camera && faceBillboard.visible && !faceBillboard.userData.castHidden) {
        headC.set(0, 0.08, 0);
        headP.localToWorld(headC);
        root.worldToLocal(headC);
        const camLocal = camera.position.clone();
        root.worldToLocal(camLocal);
        const toward = camLocal.clone().sub(headC);
        if (toward.lengthSq() > 1e-6) toward.normalize();
        else toward.set(0, 0, 1);
        faceBillboard.position.set(headC.x + toward.x * 0.26, headC.y + toward.y * 0.04, headC.z + toward.z * 0.26);
        faceBillboard.lookAt(camLocal);
      }
    },
  };
}

/** @deprecated use createHeroStylized */
export const createHeroFromPhoto = createHeroStylized;

export function createCharacter(id: HeroId | CompanionId, textures?: HeroTextures, adamTextures?: AdamTextures): CharacterRig {
  if (id === 'adam') return createAdamCompanion(adamTextures);
  return createHeroStylized(textures);
}
