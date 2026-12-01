import * as THREE from 'three';

export type HeroId = 'hero' | 'jacqueline';
export type CompanionId = 'adam';

export interface CharacterRig {
  root: THREE.Group;
  id: string;
  setAnim(name: string): void;
  update(dt: number): void;
  setVisibleBody(visible: boolean): void;
  holdTool(kind: string | null): void;
  setCarried?(on: boolean): void;
  setSlots?(slots: { shirt: string; pants: string; hair: string; accent: string }): void;
}

function M(color: string | number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.06, ...opts });
}

/** Player likeness from user photo: dark styled hair, gingham shirt, light jeans, sneakers. */
export function createHeroFromPhoto(): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-hero';
  const mats = {
    skin: M('#e8c4a8'),
    hair: M('#1c1410'),
    shirtA: M('#9eb6d4'),
    shirtB: M('#e8b8c8'),
    jeans: M('#7aa0c8'),
    belt: M('#1a1a1a'),
    buckle: M('#c0c4c8', { metalness: 0.7, roughness: 0.35 }),
    shoe: M('#1e3a6e'),
    sole: M('#e8e8e0'),
    eye: M('#2a2218'),
  };

  const hips = new THREE.Group();

  // Checkered shirt via alternating boxes on torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.23, 0.5, 6, 12), mats.shirtA);
  torso.position.y = 1.2;
  torso.castShadow = true;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      if ((row + col) % 2) continue;
      const tile = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), mats.shirtB);
      tile.position.set(-0.15 + col * 0.1, 1.0 + row * 0.1, 0.22);
      hips.add(tile);
    }
  }
  // rolled sleeves look
  const sleeveL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.2, 10), mats.shirtA);
  const sleeveR = sleeveL.clone();
  sleeveL.position.set(-0.32, 1.15, 0);
  sleeveR.position.set(0.32, 1.15, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), mats.skin);
  neck.position.y = 1.5;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), mats.skin);
  head.position.y = 1.64;
  head.castShadow = true;
  // short sides + volume on top, swept aside
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 12), mats.hair);
  hairCap.position.set(0.02, 1.72, -0.01);
  hairCap.scale.set(1.05, 0.78, 1.08);
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mats.hair);
  hairTop.position.set(0.04, 1.8, 0.02);
  hairTop.scale.set(1.1, 0.7, 0.9);
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), mats.eye);
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.055, 1.66, 0.16);
  eyeR.position.set(0.055, 1.66, 0.16);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.03, 8, 18), mats.belt);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.95;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), mats.buckle);
  buckle.position.set(0, 0.95, 0.23);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mats.jeans);
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.1, 0.5, 0.85);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.55, 5, 10), mats.jeans);
  const legR = legL.clone();
  legL.position.set(-0.11, 0.45, 0);
  legR.position.set(0.11, 0.45, 0);
  legL.castShadow = true;
  legR.castShadow = true;

  const shoe = (x: number) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.28), mats.shoe);
    body.position.set(0, 0.06, 0.04);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.3), mats.sole);
    sole.position.set(0, 0.02, 0.04);
    g.position.set(x, 0, 0);
    g.add(body, sole);
    return g;
  };

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.28, 5, 10), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.34, 1.05, 0);
  armR.position.set(0.34, 1.05, 0);
  // crossed-arms idle bias handled in anim

  const tool = new THREE.Group();
  tool.position.set(0.36, 0.95, 0.18);

  hips.add(
    torso,
    sleeveL,
    sleeveR,
    neck,
    head,
    hairCap,
    hairTop,
    eyeL,
    eyeR,
    belt,
    buckle,
    pelvis,
    legL,
    legR,
    shoe(-0.11),
    shoe(0.11),
    armL,
    armR,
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
    setSlots() {
      /* photo outfit is fixed */
    },
    setAnim(name) {
      if (name !== anim) {
        anim = name;
        animTimer = 0.4;
      }
    },
    holdTool: makeToolMesh,
    setVisibleBody(v) {
      hips.visible = v;
    },
    update(dt) {
      animTimer = Math.max(0, animTimer - dt);
      const rate = anim === 'sprint' ? 11 : anim === 'run' ? 8.5 : anim === 'walk' ? 5.5 : anim.startsWith('swing') || anim === 'use_tool' ? 7 : 2;
      phase += dt * rate;
      const s = Math.sin(phase);
      hips.position.y = 0;
      torso.rotation.set(0, 0, 0);
      armL.rotation.set(0, 0, 0);
      armR.rotation.set(0, 0, 0);
      legL.rotation.set(0, 0, 0);
      legR.rotation.set(0, 0, 0);

      if (anim === 'idle') {
        // subtle crossed-arms vibe from photo
        armL.rotation.x = -0.85;
        armL.rotation.z = 0.35;
        armR.rotation.x = -0.95;
        armR.rotation.z = -0.45;
        armR.rotation.y = -0.35;
        torso.position.y = 1.2 + Math.sin(phase) * 0.01;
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

/** Small companion Adam — follows or rides on shoulders, mirrors work. */
export function createAdamCompanion(): CharacterRig {
  const root = new THREE.Group();
  root.name = 'char-adam';
  root.scale.setScalar(0.62);
  const mats = {
    skin: M('#d4a888'),
    hair: M('#3b2a1c'),
    shirt: M('#4a6a8a'),
    pants: M('#3d4a3a'),
    shoe: M('#2a2218'),
  };
  const hips = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.38, 5, 10), mats.shirt);
  torso.position.y = 1.1;
  torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), mats.skin);
  head.position.y = 1.5;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 10), mats.hair);
  hair.position.y = 1.54;
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.35, 4, 8), mats.pants);
  const legR = legL.clone();
  legL.position.set(-0.09, 0.4, 0);
  legR.position.set(0.09, 0.4, 0);
  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.28, 4, 8), mats.skin);
  const armR = armL.clone();
  armL.position.set(-0.28, 1.1, 0);
  armR.position.set(0.28, 1.1, 0);
  const tool = new THREE.Group();
  tool.position.set(0.3, 0.9, 0.12);
  hips.add(torso, head, hair, legL, legR, armL, armR, tool);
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
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), M(0x6a4a2a));
      tool.add(mesh);
    },
    setVisibleBody(v) {
      hips.visible = v;
    },
    update(dt) {
      phase += dt * (anim === 'sprint' || anim === 'run' ? 10 : anim === 'walk' ? 6 : 2);
      const s = Math.sin(phase);
      if (carried) {
        hips.position.y = 0;
        legL.rotation.x = 0.8;
        legR.rotation.x = 0.8;
        armL.rotation.x = -0.4;
        armR.rotation.x = -0.4;
        return;
      }
      if (anim === 'idle') {
        legL.rotation.x = s * 0.04;
        legR.rotation.x = -s * 0.04;
      } else if (anim.startsWith('swing') || anim === 'use_tool' || anim === 'help') {
        armR.rotation.x = -1.0 + s * 0.9;
        armL.rotation.x = 0.3;
        legL.rotation.x = s * 0.2;
        legR.rotation.x = -s * 0.2;
      } else {
        legL.rotation.x = s * 0.55;
        legR.rotation.x = -s * 0.55;
        armL.rotation.x = -s * 0.5;
        armR.rotation.x = s * 0.5;
      }
    },
  };
}

/** @deprecated kept for menu legacy option */
export function createCharacter(id: HeroId | CompanionId): CharacterRig {
  if (id === 'adam') return createAdamCompanion();
  return createHeroFromPhoto();
}
