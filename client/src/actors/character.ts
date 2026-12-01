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
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.04, ...opts });
}

/**
 * Modular procedural stand-in for Quaternius Universal Base Characters.
 * Same slot API so a GLB drop-in can replace meshes later (see CREDITS.md).
 */
export function createCharacter(id: CharId): CharacterRig {
  const root = new THREE.Group();
  root.name = `char-${id}`;
  root.scale.setScalar(id === 'adam' ? 0.7 : 1);

  const hips = new THREE.Group();
  const mats = {
    skin: M(id === 'jacqueline' ? '#e8c4a8' : '#d4a888'),
    shirt: M('#3a3f45'),
    pants: M('#2c3340'),
    hair: M('#d8c48a'),
    accent: M('#d98aa8'),
    cast: M('#dfe6ee'),
    wrap: M('#3a6fc0'),
  };

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.42, 5, 10), mats.shirt);
  torso.position.y = 1.15;
  torso.castShadow = true;
  const accent = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.34), mats.accent);
  accent.position.set(0, 1.22, 0.03);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), mats.skin);
  head.position.y = 1.58;
  head.castShadow = true;
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.195, 14, 12), mats.hair);
  hair.position.y = 1.63;
  hair.scale.set(1.06, id === 'jacqueline' ? 0.82 : 1, 1.12);

  const eyeMat = M(id === 'jacqueline' ? '#8aa0b0' : '#4a3a2a');
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.06, 1.6, 0.155);
  eyeR.position.set(0.06, 1.6, 0.155);

  const freckles: THREE.Mesh[] = [];
  if (id === 'jacqueline') {
    for (const [x, y] of [
      [-0.05, 1.52],
      [0.04, 1.51],
      [-0.02, 1.49],
      [0.06, 1.53],
      [0.01, 1.505],
    ] as const) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.007, 6, 6), M('#c48a6a'));
      f.position.set(x, y, 0.168);
      freckles.push(f);
    }
  }

  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 4, 8), mats.pants);
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.45, 4, 8), mats.pants);
  legL.position.set(-0.1, 0.45, 0);
  legR.position.set(0.1, 0.45, 0);
  legL.castShadow = true;
  legR.castShadow = true;

  let cast: THREE.Mesh | null = null;
  const wraps: THREE.Object3D[] = [];
  if (id === 'jacqueline') {
    cast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.55, 12), mats.cast);
    cast.position.set(-0.1, 0.38, 0.02);
    for (const y of [0.55, 0.28]) {
      const w = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 14), mats.wrap);
      w.rotation.x = Math.PI / 2;
      w.position.set(-0.1, y, 0.02);
      wraps.push(w);
    }
    for (let i = 0; i < 6; i++) {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.01, 0.018), M('#1a1a1a'));
      mark.position.set(-0.1 + (i % 2) * 0.03, 0.22 + i * 0.05, 0.12);
      mark.rotation.z = (i - 3) * 0.15;
      wraps.push(mark);
    }
  }

  const armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.35, 4, 8), mats.skin);
  const armR = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.35, 4, 8), mats.skin);
  armL.position.set(-0.32, 1.15, 0);
  armR.position.set(0.32, 1.15, 0);

  const tool = new THREE.Group();
  tool.position.set(0.34, 1.0, 0.15);

  hips.add(torso, accent, head, hair, eyeL, eyeR, legL, legR, armL, armR, tool, ...freckles);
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
    const mesh = new THREE.Mesh(
      kind.includes('rifle') || kind.includes('gun')
        ? new THREE.BoxGeometry(0.08, 0.08, 0.7)
        : new THREE.BoxGeometry(0.1, 0.45, 0.1),
      M(colors[kind] ?? 0x888888),
    );
    if (kind.includes('rifle') || kind.includes('gun')) mesh.position.set(0, 0.05, 0.2);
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
        animTimer = 0.45;
      }
    },
    holdTool: makeToolMesh,
    setVisibleBody(v) {
      hips.visible = v;
    },
    update(dt) {
      animTimer = Math.max(0, animTimer - dt);
      const limp = id === 'jacqueline';
      const rate =
        anim === 'sprint' || anim === 'ride_horse'
          ? 11
          : anim === 'run'
            ? 8.5
            : anim === 'walk' || anim === 'swim'
              ? 5.5
              : anim.startsWith('swing') || anim.startsWith('throw') || anim === 'use_tool'
                ? 7
                : 2;
      phase += dt * rate;
      const s = Math.sin(phase);
      hips.position.y = 0;
      torso.rotation.set(0, 0, 0);
      armL.rotation.set(0, 0, 0);
      armR.rotation.set(0, 0, 0);
      legL.rotation.set(0, 0, 0);
      legR.rotation.set(0, 0, 0);

      if (anim === 'idle') {
        legL.rotation.x = s * 0.03;
        legR.rotation.x = -s * 0.03;
        armL.rotation.x = 0.05;
        armR.rotation.x = -0.05;
        torso.position.y = 1.15 + Math.sin(phase) * 0.01;
      } else if (anim === 'crouch') {
        hips.position.y = -0.28;
        legL.rotation.x = 0.7;
        legR.rotation.x = 0.7;
      } else if (anim === 'jump' || anim === 'fall') {
        legL.rotation.x = anim === 'jump' ? -0.45 : 0.55;
        legR.rotation.x = anim === 'jump' ? -0.4 : 0.5;
        armL.rotation.x = -0.7;
        armR.rotation.x = -0.55;
      } else if (anim === 'aim_dart') {
        armR.rotation.x = -1.2;
        armR.rotation.y = -0.3;
        armL.rotation.x = -0.9;
        tool.rotation.x = -0.4;
      } else if (anim === 'swing_axe' || anim === 'swing_pick' || anim === 'use_tool') {
        armR.rotation.x = -1.1 + s * 0.8;
        armL.rotation.x = 0.2;
        torso.rotation.y = s * 0.15;
      } else if (anim === 'throw_net' || anim === 'throw_lasso') {
        armR.rotation.x = -1.4 + Math.abs(s) * 0.6;
        armR.rotation.z = 0.4;
      } else if (anim === 'ride_horse') {
        hips.position.y = 0.55;
        legL.rotation.x = 0.9;
        legR.rotation.x = 0.9;
        armL.rotation.x = -0.3;
        armR.rotation.x = -0.3;
      } else if (anim === 'swim') {
        legL.rotation.x = s * 0.5;
        legR.rotation.x = -s * 0.5;
        armL.rotation.x = -s * 0.8;
        armR.rotation.x = s * 0.8;
      } else if (anim === 'interact') {
        armR.rotation.x = -0.8;
      } else {
        const leftAmp = limp ? 0.22 : 0.48;
        legL.rotation.x = s * leftAmp;
        legR.rotation.x = -s * 0.48;
        armL.rotation.x = -s * 0.55;
        armR.rotation.x = s * 0.55;
        if (limp) {
          hips.position.y = Math.min(0, s) * 0.045;
          torso.rotation.z = s * 0.045;
        }
      }
      if (cast) cast.rotation.x = legL.rotation.x * 0.9;
      if (animTimer <= 0 && (anim.startsWith('swing') || anim === 'use_tool' || anim.startsWith('throw') || anim === 'interact')) {
        anim = 'idle';
      }
    },
  };
}
