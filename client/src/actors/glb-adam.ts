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

/** Quaternius Casual — toddler Adam; same T-pose fix + walk cycle. */
export async function createAdamFromGlb(
  url = './assets/characters/glb/Casual.glb',
): Promise<CharacterRig> {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.name = 'char-adam-glb';
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const h = Math.max(0.01, box.max.y - box.min.y);
  const baseScale = 0.95 / h;
  let scaleMul = 1;
  root.scale.setScalar(baseScale);
  root.position.y = -box.min.y * baseScale;
  root.updateMatrixWorld(true);

  let anim = 'idle';
  let t = 0;
  const ARM_DOWN = 1.3;

  const hips = findBone(root, ['Hips', 'hips']);
  const bones = {
    thighL: findBone(root, ['UpperLeg.L', 'Thigh.L']),
    thighR: findBone(root, ['UpperLeg.R', 'Thigh.R']),
    calfL: findBone(root, ['LowerLeg.L']),
    calfR: findBone(root, ['LowerLeg.R']),
    armL: findBone(root, ['UpperArm.L']),
    armR: findBone(root, ['UpperArm.R']),
    foreL: findBone(root, ['LowerArm.L']),
    foreR: findBone(root, ['LowerArm.R']),
  };

  return {
    root,
    id: 'adam',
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
    setCarried(on) {
      scaleMul = on ? 0.78 : 1;
      root.scale.setScalar(baseScale * scaleMul);
    },
    update(dt) {
      t += dt;
      const walk = anim.includes('walk') || anim.includes('run') || anim.includes('sprint') || anim === 'help';
      const breath = Math.sin(t * 2.4) * 0.02;
      if (walk) {
        const s = Math.sin(t * 10);
        if (bones.thighL) bones.thighL.rotation.set(s * 0.55, 0, 0.02);
        if (bones.thighR) bones.thighR.rotation.set(-s * 0.55, 0, -0.02);
        if (bones.calfL) bones.calfL.rotation.set(Math.max(0, -s) * 0.8 + 0.08, 0, 0);
        if (bones.calfR) bones.calfR.rotation.set(Math.max(0, s) * 0.8 + 0.08, 0, 0);
        if (bones.armL) bones.armL.rotation.set(-s * 0.4, 0.05, ARM_DOWN);
        if (bones.armR) bones.armR.rotation.set(s * 0.4, -0.05, -ARM_DOWN);
        if (bones.foreL) bones.foreL.rotation.set(0.3, 0, 0);
        if (bones.foreR) bones.foreR.rotation.set(0.3, 0, 0);
        if (hips) hips.position.y = Math.abs(s) * 0.02;
      } else {
        if (bones.thighL) bones.thighL.rotation.set(0.05, 0, 0.03);
        if (bones.thighR) bones.thighR.rotation.set(0.05, 0, -0.03);
        if (bones.calfL) bones.calfL.rotation.set(0.08, 0, 0);
        if (bones.calfR) bones.calfR.rotation.set(0.08, 0, 0);
        if (bones.armL) bones.armL.rotation.set(0.05 + breath, 0.05, ARM_DOWN);
        if (bones.armR) bones.armR.rotation.set(0.05 + breath, -0.05, -ARM_DOWN);
        if (bones.foreL) bones.foreL.rotation.set(0.12, 0, 0);
        if (bones.foreR) bones.foreR.rotation.set(0.12, 0, 0);
        if (hips) hips.position.y = breath;
      }
    },
  };
}
