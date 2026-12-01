import * as THREE from 'three';

export type CharacterId = 'jacqueline' | 'adam';

export interface CharacterRig {
  root: THREE.Group;
  id: CharacterId;
  setAnim(name: string, limp: boolean): void;
  update(dt: number, grounded: boolean): void;
  setVisibleBody(visible: boolean): void;
}

function mat(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...opts });
}

/** Procedural CC0-style stand-ins matching G1 brief (swap for Quaternius GLB later). */
export function createCharacter(id: CharacterId): CharacterRig {
  const root = new THREE.Group();
  root.name = `char-${id}`;

  const scale = id === 'adam' ? 0.72 : 1;
  root.scale.setScalar(scale);

  const skin = id === 'jacqueline' ? 0xe8c4a8 : 0xd4a888;
  const hair = id === 'jacqueline' ? 0xd8c48a : 0x3b2a1c;
  const shirt = id === 'jacqueline' ? 0x3a3f45 : 0x4a6a8a;
  const pants = id === 'jacqueline' ? 0x2c3340 : 0x3d4a3a;

  const hips = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 4, 8), mat(shirt));
  torso.castShadow = true;
  torso.position.y = 1.15;
  if (id === 'jacqueline') {
    // pink pattern accents
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.08, 0.36),
      mat(0xd98aa8),
    );
    stripe.position.set(0, 1.22, 0.02);
    hips.add(stripe);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), mat(skin));
  head.castShadow = true;
  head.position.y = 1.58;
  const hairMesh = new THREE.Mesh(
    new THREE.SphereGeometry(id === 'jacqueline' ? 0.195 : 0.17, 12, 10),
    mat(hair),
  );
  hairMesh.position.y = 1.62;
  hairMesh.scale.set(1.05, id === 'jacqueline' ? 0.85 : 1.0, 1.1);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.03, 8, 8);
  const eyeMat = mat(id === 'jacqueline' ? 0x8aa0b0 : 0x4a3a2a);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.06, 1.6, 0.15);
  eyeR.position.set(0.06, 1.6, 0.15);

  if (id === 'jacqueline') {
    const freckleMat = mat(0xc48a6a);
    for (const [x, y] of [
      [-0.05, 1.52],
      [0.04, 1.51],
      [-0.02, 1.49],
      [0.06, 1.53],
    ] as const) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), freckleMat);
      f.position.set(x, y, 0.165);
      hips.add(f);
    }
  }

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 3, 6), mat(pants));
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 3, 6), mat(pants));
  legL.position.set(-0.1, 0.45, 0);
  legR.position.set(0.1, 0.45, 0);
  legL.castShadow = true;
  legR.castShadow = true;

  let cast: THREE.Mesh | null = null;
  if (id === 'jacqueline') {
    cast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.55, 10),
      mat(0xdfe6ee),
    );
    cast.position.set(-0.1, 0.38, 0.02);
    cast.name = 'cast';
    const wrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.025, 6, 12),
      mat(0x3a6fc0),
    );
    wrap.rotation.x = Math.PI / 2;
    wrap.position.set(-0.1, 0.55, 0.02);
    const wrap2 = wrap.clone();
    wrap2.position.y = 0.28;
    hips.add(cast, wrap, wrap2);
    // scribble marks on cast
    for (let i = 0; i < 5; i++) {
      const mark = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.01, 0.02),
        mat(0x1a1a1a),
      );
      mark.position.set(-0.1 + (i % 2) * 0.03, 0.25 + i * 0.06, 0.12);
      mark.rotation.z = (i - 2) * 0.2;
      hips.add(mark);
    }
  }

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.35, 3, 6), mat(skin));
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.35, 3, 6), mat(skin));
  armL.position.set(-0.32, 1.15, 0);
  armR.position.set(0.32, 1.15, 0);

  hips.add(torso, head, hairMesh, eyeL, eyeR, legL, legR, armL, armR);
  root.add(hips);

  let anim = 'idle';
  let phase = 0;
  let limp = id === 'jacqueline';

  return {
    root,
    id,
    setAnim(name, limpOn) {
      anim = name;
      limp = limpOn && id === 'jacqueline';
    },
    setVisibleBody(visible) {
      hips.visible = visible;
    },
    update(dt) {
      const speed =
        anim === 'sprint' ? 10 : anim === 'run' ? 8 : anim === 'walk' ? 5.5 : anim === 'swim' ? 4 : 2;
      if (anim !== 'idle' && anim !== 'crouch') phase += dt * speed;
      else phase += dt * 1.2;

      const swing = Math.sin(phase);
      const limpMul = limp ? 0.65 : 1;
      const leftAmp = limp ? 0.22 : 0.45;
      const rightAmp = 0.45;

      if (anim === 'idle') {
        legL.rotation.x = Math.sin(phase * 0.5) * 0.03;
        legR.rotation.x = -Math.sin(phase * 0.5) * 0.03;
        armL.rotation.x = 0.05;
        armR.rotation.x = -0.05;
        torso.position.y = 1.15 + Math.sin(phase) * 0.01;
      } else if (anim === 'crouch') {
        hips.position.y = -0.25;
        legL.rotation.x = 0.6;
        legR.rotation.x = 0.6;
      } else if (anim === 'jump' || anim === 'fall') {
        hips.position.y = 0;
        legL.rotation.x = anim === 'jump' ? -0.4 : 0.5;
        legR.rotation.x = anim === 'jump' ? -0.35 : 0.45;
        armL.rotation.x = -0.6;
        armR.rotation.x = -0.5;
      } else {
        hips.position.y = 0;
        legL.rotation.x = swing * leftAmp * limpMul;
        legR.rotation.x = -swing * rightAmp;
        armL.rotation.x = -swing * 0.5;
        armR.rotation.x = swing * 0.5;
        // limp: slight hip dip on left stance
        if (limp) hips.position.y = Math.min(0, swing) * 0.04;
        torso.rotation.z = limp ? swing * 0.04 : 0;
      }

      if (cast) {
        cast.rotation.x = legL.rotation.x * 0.9;
      }
    },
  };
}
