import * as THREE from 'three';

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
  setCarried?(on: boolean): void;
  setSlots?(slots: { shirt: string; pants: string; hair: string; accent: string }): void;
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
      tool.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), M(0x6a4a2a)));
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

  // Higher-poly athletic build (shoulders / arms / legs split for silhouette)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.52, 24, 48), mats.shirt);
  torso.position.y = 1.22;
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 48, 38), mats.shirt);
  chest.position.set(0, 1.36, 0.02);
  chest.scale.set(1.12, 0.65, 0.82);
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.095, 35, 28), mats.shirt);
  const shoulderR = shoulderL.clone();
  shoulderL.position.set(-0.28, 1.4, 0);
  shoulderR.position.set(0.28, 1.4, 0);

  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.22, 35, 7), mats.shirt);
  const sleeveR = sleeveL.clone();
  sleeveL.position.set(-0.33, 1.18, 0);
  sleeveR.position.set(0.33, 1.18, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.12, 35, 5), mats.skin);
  neck.position.y = 1.52;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 55, 42), mats.skin);
  head.position.y = 1.66;
  head.castShadow = true;
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 24, 21), mats.skin);
  const earR = earL.clone();
  earL.position.set(-0.165, 1.66, 0);
  earR.position.set(0.165, 1.66, 0);
  earL.scale.set(0.55, 1, 0.8);
  earR.scale.set(0.55, 1, 0.8);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 35, 24), mats.skin);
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
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34, 17, 21), faceMat);
    faceFront.position.set(0, 1.66, 0.17);
    hips.add(faceFront);
    const billMat = faceMat.clone();
    billMat.side = THREE.DoubleSide;
    faceBillboard = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4, 17, 21), billMat);
    faceBillboard.position.set(0, 1.74, 0);
    faceBillboard.renderOrder = 2;
    root.add(faceBillboard);
  } else {
    const eye = M('#2a2218');
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 28, 21), eye);
    const eyeR = eyeL.clone();
    eyeL.position.set(-0.05, 1.68, 0.155);
    eyeR.position.set(0.05, 1.68, 0.155);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 10, 21), mats.hair);
    const browL = brow.clone();
    const browR = brow.clone();
    browL.position.set(-0.05, 1.705, 0.15);
    browR.position.set(0.05, 1.705, 0.15);
    browL.rotation.z = 0.15;
    browR.rotation.z = -0.15;
    hips.add(eyeL, eyeR, browL, browR);
  }

  // Center-parted light hair + ponytail
  const hairSide = new THREE.Mesh(new THREE.SphereGeometry(0.178, 48, 38), mats.hair);
  hairSide.position.set(0, 1.68, -0.01);
  hairSide.scale.set(1.06, 0.72, 1.05);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 42, 31), mats.hair);
  hairTop.position.set(0, 1.82, 0.02);
  hairTop.scale.set(1.15, 0.85, 0.95);
  const hairFringe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 35, 28), mats.hair);
  hairFringe.position.set(0.02, 1.78, 0.1);
  hairFringe.scale.set(1.3, 0.55, 0.7);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.11, 35, 28), mats.hair);
  hairBack.position.set(0, 1.72, -0.1);
  hairBack.scale.set(1.15, 0.7, 0.75);
  const ponytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.28, 14, 24), mats.hair);
  ponytail.name = 'ponytail';
  ponytail.position.set(0.02, 1.55, -0.18);
  ponytail.rotation.x = 0.55;
  const ponyTie = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 12, 24), M('#d4789c'));
  ponyTie.position.set(0.02, 1.72, -0.14);
  ponyTie.rotation.x = Math.PI / 2;

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.028, 24, 62), mats.belt);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.96;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.04, 4, 4, 4), mats.buckle);
  buckle.position.set(0, 0.96, 0.225);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.195, 42, 31), mats.jeans);
  pelvis.position.y = 0.9;
  pelvis.scale.set(1.12, 0.48, 0.85);

  const thighL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.32, 21, 38), mats.jeans);
  const thighR = thighL.clone();
  thighL.position.set(-0.105, 0.62, 0);
  thighR.position.set(0.105, 0.62, 0);
  const kneeL = new THREE.Mesh(new THREE.SphereGeometry(0.07, 31, 24), mats.jeans);
  const kneeR = kneeL.clone();
  kneeL.position.set(-0.105, 0.42, 0.02);
  kneeR.position.set(0.105, 0.42, 0.02);
  // Left leg in plaster cast + blue wrap; right jeans
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.3, 21, 38), mats.cast);
  legL.name = 'cast';
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.28, 21, 38), mats.jeans);
  legL.position.set(-0.105, 0.22, 0);
  legR.position.set(0.105, 0.22, 0);
  const wrapBand = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 12, 28), mats.castWrap);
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
      const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.16, 17, 31), mats.cast);
      boot.rotation.x = Math.PI / 2;
      boot.position.set(0, 0.08, 0.05);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 18), mats.castWrap);
      tip.position.set(0, 0.06, 0.14);
      g.add(boot, tip);
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.12, 17, 31), mats.shoe);
      body.rotation.x = Math.PI / 2;
      body.position.set(0, 0.07, 0.06);
      const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 17, 31), mats.sole);
      sole.rotation.x = Math.PI / 2;
      sole.position.set(0, 0.02, 0.05);
      const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.08, 10, 21), mats.lace);
      lace.rotation.x = Math.PI / 2;
      lace.position.set(0, 0.12, 0.08);
      g.add(body, sole, lace);
    }
    g.position.set(x, 0, 0);
    return g;
  };

  const upperArmL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 21, 31), mats.skin);
  const upperArmR = upperArmL.clone();
  upperArmL.position.set(-0.34, 1.18, 0);
  upperArmR.position.set(0.34, 1.18, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.18, 21, 31), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.34, 0.98, 0);
  armR.position.set(0.34, 0.98, 0);
  const makeHand = (x: number) => {
    const g = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.048, 31, 24), mats.skin);
    g.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 10, 17), mats.skin);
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

  hips.add(
    torso,
    chest,
    shoulderL,
    shoulderR,
    sleeveL,
    sleeveR,
    neck,
    head,
    earL,
    earR,
    jaw,
    hairSide,
    hairTop,
    hairFringe,
    hairBack,
    ponytail,
    ponyTie,
    belt,
    buckle,
    pelvis,
    thighL,
    thighR,
    kneeL,
    kneeR,
    legL,
    legR,
    wrapBand,
    wrapBand2,
    makeShoe(-0.105, true),
    makeShoe(0.105, false),
    upperArmL,
    upperArmR,
    armL,
    armR,
    handL,
    handR,
    tool,
  );
  root.add(hips);

  let anim = 'idle';
  let phase = 0;
  let animTimer = 0;

  function makeToolMesh(kind: string | null) {
    while (tool.children.length) tool.remove(tool.children[0]);
    if (!kind) return;
    const long = kind.includes('rifle') || kind.includes('gun');
    const mesh = new THREE.Mesh(
      long ? new THREE.BoxGeometry(0.07, 0.07, 0.75) : new THREE.BoxGeometry(0.09, 0.5, 0.09),
      M(0x6a4a2a),
    );
    if (long) mesh.position.set(0, 0.05, 0.22);
    tool.add(mesh);
  }

  return {
    root,
    id: 'hero',
    setSlots() {},
    setAnim(name) {
      if (name !== anim) {
        anim = name;
        animTimer = 0.4;
      }
    },
    holdTool: makeToolMesh,
    setVisibleBody(v) {
      hips.visible = v;
      if (faceBillboard) faceBillboard.visible = v;
    },
    update(dt, camera) {
      animTimer = Math.max(0, animTimer - dt);
      if (faceBillboard && camera && faceBillboard.visible) {
        // Sit just in front of the hair, always facing the camera
        const camLocal = camera.position.clone();
        root.worldToLocal(camLocal);
        const toward = camLocal.clone().sub(new THREE.Vector3(0, 1.7, 0));
        if (toward.lengthSq() > 1e-6) toward.normalize();
        else toward.set(0, 0, 1);
        faceBillboard.position.set(toward.x * 0.28, 1.7 + toward.y * 0.05, toward.z * 0.28);
        faceBillboard.lookAt(camLocal);
      }
      const rate =
        anim === 'sprint' ? 11 : anim === 'run' ? 8.5 : anim === 'walk' ? 5.5 : anim.startsWith('swing') || anim === 'use_tool' ? 7 : 2;
      phase += dt * rate;
      const s = Math.sin(phase);
      hips.position.y = 0;
      torso.rotation.set(0, 0, 0);
      armL.rotation.set(0, 0, 0);
      armR.rotation.set(0, 0, 0);
      upperArmL.rotation.set(0, 0, 0);
      upperArmR.rotation.set(0, 0, 0);
      thighL.rotation.set(0, 0, 0);
      thighR.rotation.set(0, 0, 0);
      legL.rotation.set(0, 0, 0);
      legR.rotation.set(0, 0, 0);
      handL.position.set(-0.34, 0.86 + armL.rotation.x * -0.2, 0.02);
      handR.position.set(0.34, 0.86 + armR.rotation.x * -0.2, 0.02);

      if (anim === 'idle') {
        // relaxed idle: arms crossed, hand near chin
        armL.rotation.x = -0.95;
        armL.rotation.z = 0.45;
        armR.rotation.x = -1.15;
        armR.rotation.z = -0.55;
        armR.rotation.y = -0.55;
        upperArmL.rotation.copy(armL.rotation);
        upperArmR.rotation.copy(armR.rotation);
        handR.position.set(0.08, 1.45, 0.18);
        torso.position.y = 1.22 + Math.sin(phase) * 0.01;
      } else if (anim === 'jump' || anim === 'fall') {
        thighL.rotation.x = anim === 'jump' ? -0.45 : 0.5;
        thighR.rotation.x = anim === 'jump' ? -0.4 : 0.45;
        armL.rotation.x = -0.7;
        armR.rotation.x = -0.55;
        upperArmL.rotation.x = armL.rotation.x;
        upperArmR.rotation.x = armR.rotation.x;
      } else if (anim === 'aim_dart') {
        armR.rotation.x = -1.2;
        armL.rotation.x = -0.9;
        upperArmL.rotation.x = armL.rotation.x;
        upperArmR.rotation.x = armR.rotation.x;
      } else if (anim === 'swing_axe' || anim === 'swing_pick' || anim === 'use_tool' || anim === 'throw_lasso' || anim === 'throw_net') {
        armR.rotation.x = -1.1 + s * 0.85;
        armL.rotation.x = 0.25;
        upperArmL.rotation.x = armL.rotation.x;
        upperArmR.rotation.x = armR.rotation.x;
        torso.rotation.y = s * 0.15;
      } else if (anim === 'crouch') {
        hips.position.y = -0.28;
        thighL.rotation.x = 0.7;
        thighR.rotation.x = 0.7;
      } else if (anim === 'swim') {
        thighL.rotation.x = s * 0.5;
        thighR.rotation.x = -s * 0.5;
        armL.rotation.x = -s * 0.8;
        armR.rotation.x = s * 0.8;
        upperArmL.rotation.x = armL.rotation.x;
        upperArmR.rotation.x = armR.rotation.x;
      } else if (anim === 'ride_horse') {
        hips.position.y = 0.55;
        thighL.rotation.x = 0.9;
        thighR.rotation.x = 0.9;
      } else {
        thighL.rotation.x = s * 0.48;
        thighR.rotation.x = -s * 0.48;
        legL.rotation.x = s * 0.2;
        legR.rotation.x = -s * 0.2;
        armL.rotation.x = -s * 0.5;
        armR.rotation.x = s * 0.5;
        upperArmL.rotation.x = armL.rotation.x * 0.85;
        upperArmR.rotation.x = armR.rotation.x * 0.85;
      }
      if (animTimer <= 0 && (anim.startsWith('swing') || anim === 'use_tool' || anim.startsWith('throw'))) anim = 'idle';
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
  // Toddler proportions with denser meshes
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 21, 42), mats.shirt);
  torso.position.y = 1.05;
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 42, 31), mats.shirt);
  chest.position.set(0, 1.12, 0.02);
  chest.scale.set(1.15, 0.7, 0.9);
  const shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.09, 31, 24), mats.shirt);
  const shoulderR = shoulderL.clone();
  shoulderL.position.set(-0.26, 1.18, 0);
  shoulderR.position.set(0.26, 1.18, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 31, 5), mats.skin);
  neck.position.y = 1.32;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 48, 38), mats.skin);
  head.position.y = 1.5;
  head.castShadow = true;
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 24, 21), mats.skin);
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
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36, 17, 21), faceMat);
    faceFront.position.set(0, 1.5, 0.185);
    hips.add(faceFront);
    const billMat = faceMat.clone();
    billMat.side = THREE.DoubleSide;
    faceBillboard = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4, 17, 21), billMat);
    faceBillboard.position.set(0, 1.55, 0);
    faceBillboard.renderOrder = 2;
    root.add(faceBillboard);
  }

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.205, 45, 35), mats.hair);
  hair.position.set(0, 1.54, -0.01);
  hair.scale.set(1.05, 0.78, 1.05);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 31, 24), mats.hair);
  tuft.position.set(0.02, 1.7, 0.06);
  tuft.scale.set(1.1, 0.85, 0.9);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 28, 21), mats.hair);
  fringe.position.set(0.04, 1.62, 0.12);
  fringe.scale.set(1.2, 0.55, 0.7);
  const hairSide = new THREE.Mesh(new THREE.SphereGeometry(0.08, 28, 21), mats.hair);
  hairSide.position.set(-0.12, 1.55, 0.02);
  hairSide.scale.set(0.9, 0.7, 0.85);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 35, 28), mats.pants);
  pelvis.position.y = 0.82;
  pelvis.scale.set(1.15, 0.5, 0.9);

  const thighL = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.18, 17, 31), mats.pants);
  const thighR = thighL.clone();
  thighL.position.set(-0.1, 0.55, 0);
  thighR.position.set(0.1, 0.55, 0);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.16, 17, 31), mats.pants);
  const legR = legL.clone();
  legL.position.set(-0.1, 0.3, 0);
  legR.position.set(0.1, 0.3, 0);

  const sockL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.12, 28, 5), mats.sock);
  const sockR = sockL.clone();
  sockL.position.set(-0.1, 0.08, 0.02);
  sockR.position.set(0.1, 0.08, 0.02);
  const shoeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.08, 14, 24), mats.sock);
  const shoeR = shoeL.clone();
  shoeL.rotation.x = Math.PI / 2;
  shoeR.rotation.x = Math.PI / 2;
  shoeL.position.set(-0.1, 0.03, 0.04);
  shoeR.position.set(0.1, 0.03, 0.04);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 17, 28), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.3, 1.0, 0);
  armR.position.set(0.3, 1.0, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 28, 21), mats.skin);
  const handR = handL.clone();
  handL.position.set(-0.3, 0.84, 0.02);
  handR.position.set(0.3, 0.84, 0.02);

  const tool = new THREE.Group();
  tool.position.set(0.32, 0.88, 0.12);

  hips.add(
    torso,
    chest,
    shoulderL,
    shoulderR,
    neck,
    head,
    earL,
    earR,
    hair,
    tuft,
    fringe,
    hairSide,
    pelvis,
    thighL,
    thighR,
    legL,
    legR,
    sockL,
    sockR,
    shoeL,
    shoeR,
    armL,
    armR,
    handL,
    handR,
    tool,
  );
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
      while (tool.children.length) tool.remove(tool.children[0]);
      if (!kind) return;
      tool.add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), M(0x6a4a2a)));
    },
    setVisibleBody(v) {
      hips.visible = v;
      if (faceBillboard) faceBillboard.visible = v;
    },
    update(dt, camera) {
      phase += dt * (anim === 'sprint' || anim === 'run' ? 10 : anim === 'walk' ? 6 : 2);
      if (faceBillboard && camera && faceBillboard.visible) {
        faceBillboard.position.set(0, 1.55, 0);
        const camLocal = camera.position.clone();
        root.worldToLocal(camLocal);
        const toward = camLocal.clone().sub(new THREE.Vector3(0, 1.55, 0));
        if (toward.lengthSq() > 1e-6) toward.normalize();
        else toward.set(0, 0, 1);
        faceBillboard.position.set(toward.x * 0.26, 1.55 + toward.y * 0.04, toward.z * 0.26);
        faceBillboard.lookAt(camLocal);
      }
      const s = Math.sin(phase);
      handL.position.set(-0.3, 0.84, 0.02);
      handR.position.set(0.3, 0.84, 0.02);
      if (carried) {
        hips.position.y = 0;
        thighL.rotation.x = 0.85;
        thighR.rotation.x = 0.85;
        legL.rotation.x = 0.2;
        legR.rotation.x = 0.2;
        armL.rotation.x = -0.35;
        armR.rotation.x = -0.35;
        return;
      }
      if (anim === 'idle') {
        thighL.rotation.x = s * 0.04;
        thighR.rotation.x = -s * 0.04;
        armL.rotation.z = 0.15;
        armR.rotation.z = -0.15;
      } else if (anim.startsWith('swing') || anim === 'use_tool' || anim === 'help') {
        armR.rotation.x = -1.0 + s * 0.9;
        armL.rotation.x = 0.3;
      } else {
        thighL.rotation.x = s * 0.55;
        thighR.rotation.x = -s * 0.55;
        legL.rotation.x = s * 0.2;
        legR.rotation.x = -s * 0.2;
        armL.rotation.x = -s * 0.5;
        armR.rotation.x = s * 0.5;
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
