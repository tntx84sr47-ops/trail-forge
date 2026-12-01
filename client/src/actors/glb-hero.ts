import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterRig } from './character';

const loader = new GLTFLoader();

function findBone(root: THREE.Object3D, names: string[]) {
  for (const n of names) {
    const o = root.getObjectByName(n);
    if (o) return o;
  }
  return null;
}

/**
 * Quaternius Adventurer — bind pose is T-pose (arms out).
 * Procedural walk/idle brings arms down and drives a real gait.
 * Model faces −Z in this pack → +π yaw offset so stick forward matches facing.
 */
export async function createHeroFromGlb(
  url = './assets/characters/glb/Adventurer.glb',
): Promise<CharacterRig> {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.name = 'char-hero-glb';
  // Fit feet to world origin; Quaternius humanoids are ~1.7–1.9 units tall
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const h = Math.max(0.01, box.max.y - box.min.y);
  const scale = 1.7 / h;
  root.scale.setScalar(scale);
  root.position.y = -box.min.y * scale; // plant feet on y=0
  root.updateMatrixWorld(true);

  let anim = 'idle';
  let t = 0;

  const hips = findBone(root, ['Hips', 'hips']);
  const thighs = {
    L: findBone(root, ['UpperLeg.L', 'Thigh.L', 'LeftUpLeg']),
    R: findBone(root, ['UpperLeg.R', 'Thigh.R', 'RightUpLeg']),
  };
  const calves = {
    L: findBone(root, ['LowerLeg.L', 'LeftLeg', 'Calf.L']),
    R: findBone(root, ['LowerLeg.R', 'RightLeg', 'Calf.R']),
  };
  const feet = {
    L: findBone(root, ['Foot.L', 'LeftFoot']),
    R: findBone(root, ['Foot.R', 'RightFoot']),
  };
  const shoulders = {
    L: findBone(root, ['Shoulder.L', 'LeftShoulder']),
    R: findBone(root, ['Shoulder.R', 'RightShoulder']),
  };
  const arms = {
    L: findBone(root, ['UpperArm.L', 'LeftArm']),
    R: findBone(root, ['UpperArm.R', 'RightArm']),
  };
  const fore = {
    L: findBone(root, ['LowerArm.L', 'LeftForeArm']),
    R: findBone(root, ['LowerArm.R', 'RightForeArm']),
  };
  const spine = findBone(root, ['Torso', 'Spine', 'Chest', 'Abdomen']);

  // Quaternius: hang arms from T-pose via Z (L +, R −)
  const ARM_DOWN = 1.35;

  function poseIdle(breath: number) {
    if (shoulders.L) shoulders.L.rotation.set(0, 0, 0.08);
    if (shoulders.R) shoulders.R.rotation.set(0, 0, -0.08);
    if (arms.L) arms.L.rotation.set(0.05 + breath * 0.02, 0.05, ARM_DOWN);
    if (arms.R) arms.R.rotation.set(0.05 + breath * 0.02, -0.05, -ARM_DOWN);
    if (fore.L) fore.L.rotation.set(0.15, 0, 0);
    if (fore.R) fore.R.rotation.set(0.15, 0, 0);
    if (thighs.L) thighs.L.rotation.set(0.04, 0, 0.03);
    if (thighs.R) thighs.R.rotation.set(0.04, 0, -0.03);
    if (calves.L) calves.L.rotation.set(0.06, 0, 0);
    if (calves.R) calves.R.rotation.set(0.06, 0, 0);
    if (feet.L) feet.L.rotation.set(-0.08, 0, 0);
    if (feet.R) feet.R.rotation.set(-0.08, 0, 0);
    if (spine) spine.rotation.set(breath * 0.03, 0, 0);
    if (hips) hips.position.y = breath * 0.012;
  }

  function poseWalk(s: number, run: boolean) {
    const amp = run ? 0.72 : 0.55;
    const armAmp = run ? 0.55 : 0.4;
    if (thighs.L) thighs.L.rotation.set(s * amp, 0, 0.02);
    if (thighs.R) thighs.R.rotation.set(-s * amp, 0, -0.02);
    // Knee bends on the trailing / lifted leg
    if (calves.L) calves.L.rotation.set(Math.max(0, -s) * (run ? 1.1 : 0.85) + 0.1, 0, 0);
    if (calves.R) calves.R.rotation.set(Math.max(0, s) * (run ? 1.1 : 0.85) + 0.1, 0, 0);
    if (feet.L) feet.L.rotation.set(-0.12 + s * 0.15, 0, 0);
    if (feet.R) feet.R.rotation.set(-0.12 - s * 0.15, 0, 0);
    if (arms.L) arms.L.rotation.set(-s * armAmp, 0.05, ARM_DOWN - 0.08);
    if (arms.R) arms.R.rotation.set(s * armAmp, -0.05, -(ARM_DOWN - 0.08));
    if (fore.L) fore.L.rotation.set(0.35 + Math.max(0, s) * 0.25, 0, 0);
    if (fore.R) fore.R.rotation.set(0.35 + Math.max(0, -s) * 0.25, 0, 0);
    if (spine) spine.rotation.set(run ? 0.12 : 0.04, s * 0.06, 0);
    if (hips) hips.position.y = Math.abs(s) * (run ? 0.035 : 0.022);
  }

  const rig: CharacterRig = {
    root,
    id: 'hero',
    /** Visual yaw offset: Quaternius faces −Z. */
    facingOffset: Math.PI,
    setSlots(slots) {
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (!mat?.color || !slots) return;
        const n = (mesh.name || '').toLowerCase();
        if (n.includes('hair')) mat.color.set(slots.hair);
        else if (n.includes('shirt') || n.includes('torso') || n.includes('body')) mat.color.set(slots.shirt);
        else if (n.includes('pant') || n.includes('leg')) mat.color.set(slots.pants);
      });
    },
    setAnim(name) {
      anim = name;
    },
    holdTool() {},
    setVisibleBody(v) {
      root.visible = v;
    },
    update(dt) {
      t += dt;
      const n = anim.toLowerCase();
      const walk = n.includes('walk') || n.includes('run') || n.includes('sprint');
      const run = n.includes('run') || n.includes('sprint');
      const swim = n.includes('swim');
      const jump = n.includes('jump') || n.includes('fall');
      const swing =
        n.includes('axe') || n.includes('pick') || n.includes('swing') || n.includes('use_tool') || n.includes('interact');
      const aim = n.includes('aim') || n.includes('throw');
      const ride = n.includes('ride');
      const breath = Math.sin(t * 2.2);

      if (walk) {
        const rate = run ? 11 : 8;
        poseWalk(Math.sin(t * rate), run);
        return;
      }

      poseIdle(breath);

      if (swim) {
        const s = Math.sin(t * 7);
        if (thighs.L) thighs.L.rotation.x = s * 0.55;
        if (thighs.R) thighs.R.rotation.x = -s * 0.55;
        if (arms.L) arms.L.rotation.set(s * 0.7, 0, ARM_DOWN * 0.7);
        if (arms.R) arms.R.rotation.set(-s * 0.7, 0, -ARM_DOWN * 0.7);
        if (spine) spine.rotation.x = 0.4;
      } else if (jump) {
        if (thighs.L) thighs.L.rotation.x = n.includes('fall') ? 0.45 : -0.35;
        if (thighs.R) thighs.R.rotation.x = n.includes('fall') ? 0.4 : -0.3;
        if (calves.L) calves.L.rotation.x = 0.5;
        if (calves.R) calves.R.rotation.x = 0.5;
        if (arms.L) arms.L.rotation.set(-0.6, 0, ARM_DOWN * 0.85);
        if (arms.R) arms.R.rotation.set(-0.5, 0, -ARM_DOWN * 0.85);
      } else if (swing) {
        const s = Math.sin(t * 9);
        if (arms.R) arms.R.rotation.set(-1.0 + s * 0.9, -0.2, -0.5);
        if (fore.R) fore.R.rotation.set(0.4, 0, 0);
        if (arms.L) arms.L.rotation.set(0.2, 0.1, ARM_DOWN);
        if (spine) spine.rotation.y = s * 0.2;
      } else if (aim) {
        if (arms.R) arms.R.rotation.set(-1.15, -0.15, -0.35);
        if (arms.L) arms.L.rotation.set(-0.85, 0.2, 0.45);
        if (fore.L) fore.L.rotation.set(0.5, 0, 0);
        if (spine) spine.rotation.x = -0.08;
      } else if (ride) {
        if (thighs.L) thighs.L.rotation.set(0.85, 0.15, 0.2);
        if (thighs.R) thighs.R.rotation.set(0.85, -0.15, -0.2);
        if (arms.L) arms.L.rotation.set(-0.4, 0, ARM_DOWN * 0.6);
        if (arms.R) arms.R.rotation.set(-0.4, 0, -ARM_DOWN * 0.6);
      }
    },
  };
  // Break T-pose immediately so first frame isn't "flying"
  rig.update(0);
  return rig;
}
