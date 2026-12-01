import * as THREE from 'three';
import type { CharId } from '../mock-game';

export interface CharacterRig {
  root: THREE.Group;
  id: CharId;
  setSlots(slots: { shirt: string; pants: string; hair: string; accent: string }): void;
  setAnim(name: string): void;
  update(dt: number): void;
  setVisibleBody(visible: boolean): void;
  holdTool(kind: string | null): void;
}

function M(color: string | number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.08, ...opts });
}

/** Higher-detail modular stand-in (Quaternius-ready slots). */
export function createCharacter(id: CharId): CharacterRig {
  const root = new THREE.Group();
  root.name = `char-${id}`;
  const isKid = id === 'adam';
  root.scale.setScalar(isKid ? 0.68 : 1);

  const mats = {
    skin: M(isKid ? '#d4a888' : '#e8c4a8'),
    shirt: M('#3a3f45'),
    pants: M('#2c3340'),
    hair: M(isKid ? '#3b2a1c' : '#d8c48a'),
    accent: M(isKid ? '#6a90b8' : '#d98aa8'),
    cast: M('#e8eef5'),
    wrap: M('#3a6fc0'),
    boot: M('#2a221c'),
  };

  const hips = new THREE.Group();

  // torso layered
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.48, 6, 12), mats.shirt);
  torso.position.y = 1.18;
  torso.castShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mats.shirt);
  chest.position.set(0, 1.32, 0.02);
  chest.scale.set(1.15, 0.7, 0.85);
  const accent = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 18), mats.accent);
  accent.rotation.x = Math.PI / 2;
  accent.position.set(0, 1.05, 0.02);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 10), mats.skin);
  neck.position.y = 1.48;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 14), mats.skin);
  head.position.y = 1.62;
  head.castShadow = true;
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mats.skin);
  jaw.position.set(0, 1.52, 0.04);
  jaw.scale.set(1.1, 0.7, 1.0);

  // hair: parted back for Jacqueline
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), mats.hair);
  hairCap.position.y = 1.68;
  hairCap.scale.set(1.08, isKid ? 1.0 : 0.72, 1.12);
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mats.hair);
  hairBack.position.set(0, 1.58, -0.12);
  hairBack.scale.set(1.1, 0.9, 1.2);
  hairBack.visible = !isKid;

  const eyeWhite = M('#f5f5f5');
  const iris = M(isKid ? '#4a3a2a' : '#8aa0b0');
  const mkEye = (x: number) => {
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eyeWhite);
    w.position.set(x, 1.64, 0.155);
    const i = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), iris);
    i.position.set(x, 1.64, 0.18);
    return [w, i];
  };
  const [e1, e2] = mkEye(-0.06);
  const [e3, e4] = mkEye(0.06);

  const freckles: THREE.Mesh[] = [];
  if (!isKid) {
    for (const [x, y] of [
      [-0.05, 1.54],
      [0.04, 1.53],
      [-0.02, 1.51],
      [0.06, 1.55],
      [0.01, 1.525],
      [-0.07, 1.56],
    ] as const) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), M('#c48a6a'));
      f.position.set(x, y, 0.175);
      freckles.push(f);
    }
  }

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), mats.pants);
  pelvis.position.y = 0.88;
  pelvis.scale.set(1.15, 0.55, 0.9);

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.48, 5, 10), mats.pants);
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.48, 5, 10), mats.pants);
  legL.position.set(-0.11, 0.48, 0);
  legR.position.set(0.11, 0.48, 0);
  legL.castShadow = true;
  legR.castShadow = true;
  const bootL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mats.boot);
  const bootR = bootL.clone();
  bootL.position.set(-0.11, 0.1, 0.04);
  bootR.position.set(0.11, 0.1, 0.04);
  bootL.scale.set(1, 0.7, 1.3);
  bootR.scale.set(1, 0.7, 1.3);

  let cast: THREE.Mesh | null = null;
  const wraps: THREE.Object3D[] = [];
  if (!isKid) {
    cast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.58, 14), mats.cast);
    cast.position.set(-0.11, 0.4, 0.02);
    for (const y of [0.58, 0.42, 0.26]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.022, 6, 16), mats.wrap);
      w.rotation.x = Math.PI / 2;
      w.position.set(-0.11, y, 0.02);
      wraps.push(w);
    }
    for (let i = 0; i < 7; i++) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.02), M('#1a1a1a'));
      mark.position.set(-0.11 + (i % 2) * 0.03, 0.22 + i * 0.05, 0.13);
      mark.rotation.z = (i - 3) * 0.12;
      wraps.push(mark);
    }
  }

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 5, 10), mats.skin);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 5, 10), mats.skin);
  armL.position.set(-0.34, 1.18, 0);
  armR.position.set(0.34, 1.18, 0);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mats.skin);
  const handR = handL.clone();
  handL.position.set(-0.34, 0.92, 0.02);
  handR.position.set(0.34, 0.92, 0.02);

  const tool = new THREE.Group();
  tool.position.set(0.36, 0.95, 0.16);

  hips.add(
    torso,
    chest,
    accent,
    neck,
    head,
    jaw,
    hairCap,
    hairBack,
    e1,
    e2,
    e3,
    e4,
    pelvis,
    legL,
    legR,
    bootL,
    bootR,
    armL,
    armR,
    handL,
    handR,
    tool,
    ...freckles,
  );
  if (cast) hips.add(cast, ...wraps);
  root.add(hips);

  let anim = 'idle';
  let phase = 0;
  let animTimer = 0;

  function makeToolMesh(kind: string | null) {
    while (tool.children.length) tool.remove(tool.children[0]);
    if (!kind) return;
    const colors: Record<string, number> = {
      axe: 0x8b5a2b,
      pick: 0x777777,
      sickle: 0xc0c0c0,
      dart_rifle: 0x4a3a2a,
      net_gun: 0x3a5a6a,
      lasso: 0xc4a15a,
      sling: 0x6a5a4a,
      hammer: 0x7a5a3a,
    };
    const long = kind.includes('rifle') || kind.includes('gun');
    const mesh = new THREE.Mesh(
      long ? new THREE.BoxGeometry(0.07, 0.07, 0.75) : new THREE.BoxGeometry(0.09, 0.5, 0.09),
      M(colors[kind] ?? 0x888888),
    );
    if (long) mesh.position.set(0, 0.05, 0.22);
    tool.add(mesh);
  }

  return {
    root,
    id,
    setSlots(slots) {
      mats.shirt.color.set(slots.shirt);
      mats.pants.color.set(slots.pants);
      mats.hair.color.set(slots.hair);
      mats.accent.color.set(slots.accent);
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
      const limp = !isKid;
      const rate =
        anim === 'sprint' || anim === 'ride_horse'
          ? 11
          : anim === 'run'
            ? 8.5
            : anim === 'walk' || anim === 'swim'
              ? 5.5
              : anim.startsWith('swing') || anim.startsWith('throw') || anim === 'use_tool'
                ? 7
                : 2.2;
      phase += dt * rate;
      const s = Math.sin(phase);
      hips.position.y = 0;
      torso.rotation.set(0, 0, 0);
      armL.rotation.set(0, 0, 0);
      armR.rotation.set(0, 0, 0);
      legL.rotation.set(0, 0, 0);
      legR.rotation.set(0, 0, 0);
      handL.position.y = 0.92 + armL.rotation.x * -0.25;
      handR.position.y = 0.92 + armR.rotation.x * -0.25;

      if (anim === 'idle') {
        legL.rotation.x = s * 0.03;
        legR.rotation.x = -s * 0.03;
        armL.rotation.x = 0.08;
        armR.rotation.x = -0.06;
        torso.position.y = 1.18 + Math.sin(phase) * 0.012;
      } else if (anim === 'crouch') {
        hips.position.y = -0.3;
        legL.rotation.x = 0.75;
        legR.rotation.x = 0.75;
      } else if (anim === 'jump' || anim === 'fall') {
        legL.rotation.x = anim === 'jump' ? -0.5 : 0.55;
        legR.rotation.x = anim === 'jump' ? -0.45 : 0.5;
        armL.rotation.x = -0.75;
        armR.rotation.x = -0.6;
      } else if (anim === 'aim_dart') {
        armR.rotation.x = -1.25;
        armR.rotation.y = -0.35;
        armL.rotation.x = -0.95;
        tool.rotation.x = -0.45;
      } else if (anim === 'swing_axe' || anim === 'swing_pick' || anim === 'use_tool') {
        armR.rotation.x = -1.15 + s * 0.85;
        armL.rotation.x = 0.25;
        torso.rotation.y = s * 0.18;
      } else if (anim === 'throw_net' || anim === 'throw_lasso') {
        armR.rotation.x = -1.45 + Math.abs(s) * 0.65;
        armR.rotation.z = 0.45;
      } else if (anim === 'ride_horse') {
        hips.position.y = 0.58;
        legL.rotation.x = 0.95;
        legR.rotation.x = 0.95;
        armL.rotation.x = -0.35;
        armR.rotation.x = -0.35;
      } else if (anim === 'swim') {
        legL.rotation.x = s * 0.55;
        legR.rotation.x = -s * 0.55;
        armL.rotation.x = -s * 0.85;
        armR.rotation.x = s * 0.85;
      } else {
        const leftAmp = limp ? 0.24 : 0.5;
        legL.rotation.x = s * leftAmp;
        legR.rotation.x = -s * 0.5;
        armL.rotation.x = -s * 0.55;
        armR.rotation.x = s * 0.55;
        if (limp) {
          hips.position.y = Math.min(0, s) * 0.05;
          torso.rotation.z = s * 0.05;
        }
      }
      if (cast) cast.rotation.x = legL.rotation.x * 0.9;
      if (
        animTimer <= 0 &&
        (anim.startsWith('swing') || anim === 'use_tool' || anim.startsWith('throw') || anim === 'interact')
      ) {
        anim = 'idle';
      }
    },
  };
}
