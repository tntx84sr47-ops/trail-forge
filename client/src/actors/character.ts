import * as THREE from 'three';

export type HeroId = 'hero' | 'jacqueline';
export type CompanionId = 'adam';

export interface HeroTextures {
  face: THREE.Texture;
  shirt: THREE.Texture;
  jeans: THREE.Texture;
}

export interface AdamTextures {
  face: THREE.Texture;
  shirt: THREE.Texture;
  pants: THREE.Texture;
}

export interface CharacterRig {
  root: THREE.Group;
  id: string;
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

/** Player likeness: photo face card + shirt/jeans textures from user reference. */
export function createHeroFromPhoto(textures?: HeroTextures): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-hero';

  if (textures) {
    prep(textures.face);
    prep(textures.shirt);
    prep(textures.jeans);
    textures.shirt.wrapS = textures.shirt.wrapT = THREE.RepeatWrapping;
    textures.shirt.repeat.set(2.2, 2.8);
    textures.jeans.wrapS = textures.jeans.wrapT = THREE.RepeatWrapping;
    textures.jeans.repeat.set(1.6, 2.2);
  }

  const mats = {
    skin: M('#e8c4a8'),
    hair: M('#1a120e'),
    shirt: textures
      ? new THREE.MeshStandardMaterial({ map: textures.shirt, roughness: 0.75, metalness: 0.02 })
      : M('#9eb6d4'),
    jeans: textures
      ? new THREE.MeshStandardMaterial({ map: textures.jeans, roughness: 0.85, metalness: 0.02 })
      : M('#7aa0c8'),
    belt: M('#141414'),
    buckle: M('#c8ccd0', { metalness: 0.75, roughness: 0.32 }),
    shoe: M('#111111'),
    sole: M('#f5f5f2'),
    lace: M('#ffffff'),
  };

  const hips = new THREE.Group();

  // Lean athletic torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.52, 8, 14), mats.shirt);
  torso.position.y = 1.22;
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), mats.shirt);
  chest.position.set(0, 1.36, 0.02);
  chest.scale.set(1.12, 0.65, 0.82);

  // rolled sleeves
  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, 0.22, 12), mats.shirt);
  const sleeveR = sleeveL.clone();
  sleeveL.position.set(-0.33, 1.18, 0);
  sleeveR.position.set(0.33, 1.18, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.12, 12), mats.skin);
  neck.position.y = 1.52;

  // Head base + photo face card for likeness
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 14), mats.skin);
  head.position.y = 1.66;
  head.castShadow = true;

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
    // Front face card (correct anatomy)
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), faceMat);
    faceFront.position.set(0, 1.66, 0.17);
    hips.add(faceFront);
    // Billboard copy so third-person camera always reads likeness
    const billMat = faceMat.clone();
    billMat.side = THREE.DoubleSide;
    faceBillboard = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4), billMat);
    faceBillboard.position.set(0, 1.74, 0);
    faceBillboard.renderOrder = 2;
    root.add(faceBillboard);
  } else {
    const eye = M('#2a2218');
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), eye);
    const eyeR = eyeL.clone();
    eyeL.position.set(-0.05, 1.68, 0.155);
    eyeR.position.set(0.05, 1.68, 0.155);
    hips.add(eyeL, eyeR);
  }

  // Hair: short sides + volume swept up/aside (photo)
  const hairSide = new THREE.Mesh(new THREE.SphereGeometry(0.178, 14, 12), mats.hair);
  hairSide.position.set(0, 1.68, -0.01);
  hairSide.scale.set(1.06, 0.72, 1.05);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mats.hair);
  hairTop.position.set(0.05, 1.82, 0.02);
  hairTop.scale.set(1.15, 0.85, 0.95);
  const hairFringe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mats.hair);
  hairFringe.position.set(0.02, 1.78, 0.1);
  hairFringe.scale.set(1.3, 0.55, 0.7);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.028, 8, 20), mats.belt);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.96;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.04), mats.buckle);
  buckle.position.set(0, 0.96, 0.225);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.195, 12, 10), mats.jeans);
  pelvis.position.y = 0.9;
  pelvis.scale.set(1.12, 0.48, 0.85);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.58, 6, 12), mats.jeans);
  const legR = legL.clone();
  legL.position.set(-0.105, 0.46, 0);
  legR.position.set(0.105, 0.46, 0);
  legL.castShadow = true;
  legR.castShadow = true;

  const makeShoe = (x: number) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.3), mats.shoe);
    body.position.set(0, 0.07, 0.05);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.32), mats.sole);
    sole.position.set(0, 0.02, 0.05);
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.12), mats.lace);
    lace.position.set(0, 0.12, 0.08);
    g.position.set(x, 0, 0);
    g.add(body, sole, lace);
    return g;
  };

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.3, 6, 10), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.34, 1.05, 0);
  armR.position.set(0.34, 1.05, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mats.skin);
  const handR = handL.clone();
  handL.position.set(-0.34, 0.86, 0.02);
  handR.position.set(0.34, 0.86, 0.02);

  const tool = new THREE.Group();
  tool.position.set(0.36, 0.92, 0.18);

  hips.add(
    torso,
    chest,
    sleeveL,
    sleeveR,
    neck,
    head,
    hairSide,
    hairTop,
    hairFringe,
    belt,
    buckle,
    pelvis,
    legL,
    legR,
    makeShoe(-0.105),
    makeShoe(0.105),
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
      legL.rotation.set(0, 0, 0);
      legR.rotation.set(0, 0, 0);
      handL.position.set(-0.34, 0.86 + armL.rotation.x * -0.2, 0.02);
      handR.position.set(0.34, 0.86 + armR.rotation.x * -0.2, 0.02);

      if (anim === 'idle') {
        // photo pose: arms crossed, hand near chin
        armL.rotation.x = -0.95;
        armL.rotation.z = 0.45;
        armR.rotation.x = -1.15;
        armR.rotation.z = -0.55;
        armR.rotation.y = -0.55;
        handR.position.set(0.08, 1.45, 0.18);
        torso.position.y = 1.22 + Math.sin(phase) * 0.01;
      } else if (anim === 'jump' || anim === 'fall') {
        legL.rotation.x = anim === 'jump' ? -0.45 : 0.5;
        legR.rotation.x = anim === 'jump' ? -0.4 : 0.45;
        armL.rotation.x = -0.7;
        armR.rotation.x = -0.55;
      } else if (anim === 'aim_dart') {
        armR.rotation.x = -1.2;
        armL.rotation.x = -0.9;
      } else if (anim === 'swing_axe' || anim === 'swing_pick' || anim === 'use_tool' || anim === 'throw_lasso' || anim === 'throw_net') {
        armR.rotation.x = -1.1 + s * 0.85;
        armL.rotation.x = 0.25;
        torso.rotation.y = s * 0.15;
      } else if (anim === 'crouch') {
        hips.position.y = -0.28;
        legL.rotation.x = 0.7;
        legR.rotation.x = 0.7;
      } else if (anim === 'swim') {
        legL.rotation.x = s * 0.5;
        legR.rotation.x = -s * 0.5;
        armL.rotation.x = -s * 0.8;
        armR.rotation.x = s * 0.8;
      } else if (anim === 'ride_horse') {
        hips.position.y = 0.55;
        legL.rotation.x = 0.9;
        legR.rotation.x = 0.9;
      } else {
        legL.rotation.x = s * 0.48;
        legR.rotation.x = -s * 0.48;
        armL.rotation.x = -s * 0.5;
        armR.rotation.x = s * 0.5;
      }
      if (animTimer <= 0 && (anim.startsWith('swing') || anim === 'use_tool' || anim.startsWith('throw'))) anim = 'idle';
    },
  };
}

/** Toddler companion Adam — photo likeness (ginger hair, flag tee, mint pants). */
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
  // Toddler proportions: bigger head, shorter legs
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.32, 6, 12), mats.shirt);
  torso.position.y = 1.05;
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mats.shirt);
  chest.position.set(0, 1.12, 0.02);
  chest.scale.set(1.15, 0.7, 0.9);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.1, 10), mats.skin);
  neck.position.y = 1.32;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 14), mats.skin);
  head.position.y = 1.5;
  head.castShadow = true;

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
    const faceFront = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.36), faceMat);
    faceFront.position.set(0, 1.5, 0.185);
    hips.add(faceFront);
    const billMat = faceMat.clone();
    billMat.side = THREE.DoubleSide;
    faceBillboard = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.4), billMat);
    faceBillboard.position.set(0, 1.55, 0);
    faceBillboard.renderOrder = 2;
    root.add(faceBillboard);
  }

  // Ginger hair + front tuft/crest from photo
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.205, 14, 12), mats.hair);
  hair.position.set(0, 1.54, -0.01);
  hair.scale.set(1.05, 0.78, 1.05);
  const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mats.hair);
  tuft.position.set(0.02, 1.7, 0.06);
  tuft.scale.set(1.1, 0.85, 0.9);
  const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mats.hair);
  fringe.position.set(0.04, 1.62, 0.12);
  fringe.scale.set(1.2, 0.55, 0.7);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.pants);
  pelvis.position.y = 0.82;
  pelvis.scale.set(1.15, 0.5, 0.9);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 5, 10), mats.pants);
  const legR = legL.clone();
  legL.position.set(-0.1, 0.42, 0);
  legR.position.set(0.1, 0.42, 0);

  const sockL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.12, 8), mats.sock);
  const sockR = sockL.clone();
  sockL.position.set(-0.1, 0.08, 0.02);
  sockR.position.set(0.1, 0.08, 0.02);

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.3, 1.0, 0);
  armR.position.set(0.3, 1.0, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mats.skin);
  const handR = handL.clone();
  handL.position.set(-0.3, 0.84, 0.02);
  handR.position.set(0.3, 0.84, 0.02);

  const tool = new THREE.Group();
  tool.position.set(0.32, 0.88, 0.12);

  hips.add(
    torso,
    chest,
    neck,
    head,
    hair,
    tuft,
    fringe,
    pelvis,
    legL,
    legR,
    sockL,
    sockR,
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
        legL.rotation.x = 0.85;
        legR.rotation.x = 0.85;
        armL.rotation.x = -0.35;
        armR.rotation.x = -0.35;
        return;
      }
      if (anim === 'idle') {
        legL.rotation.x = s * 0.04;
        legR.rotation.x = -s * 0.04;
        armL.rotation.z = 0.15;
        armR.rotation.z = -0.15;
      } else if (anim.startsWith('swing') || anim === 'use_tool' || anim === 'help') {
        armR.rotation.x = -1.0 + s * 0.9;
        armL.rotation.x = 0.3;
      } else {
        legL.rotation.x = s * 0.55;
        legR.rotation.x = -s * 0.55;
        armL.rotation.x = -s * 0.5;
        armR.rotation.x = s * 0.5;
      }
    },
  };
}

export function createCharacter(id: HeroId | CompanionId, textures?: HeroTextures, adamTextures?: AdamTextures): CharacterRig {
  if (id === 'adam') return createAdamCompanion(adamTextures);
  return createHeroFromPhoto(textures);
}
