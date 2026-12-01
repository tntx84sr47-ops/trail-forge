import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterRig } from './character';

const loader = new GLTFLoader();

/** Quaternius Casual GLB for Adam companion (CC0). Scaled down toddler. */
export async function createAdamFromGlb(
  url = './assets/characters/glb/Casual.glb',
): Promise<CharacterRig> {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.name = 'char-adam-glb';
  root.scale.setScalar(0.72);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  let anim = 'idle';
  let t = 0;
  const hips = root.getObjectByName('Hips') || root.getObjectByName('hips');
  const bones = {
    thighL: root.getObjectByName('UpperLeg.L') || root.getObjectByName('Thigh.L'),
    thighR: root.getObjectByName('UpperLeg.R') || root.getObjectByName('Thigh.R'),
    armL: root.getObjectByName('UpperArm.L'),
    armR: root.getObjectByName('UpperArm.R'),
  };

  return {
    root,
    id: 'adam',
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
      root.scale.setScalar(on ? 0.55 : 0.72);
    },
    update(dt) {
      t += dt;
      const walk = anim.includes('walk') || anim.includes('run') || anim === 'help';
      const s = Math.sin(t * (walk ? 10 : 2));
      if (bones.thighL) bones.thighL.rotation.x = walk ? s * 0.55 : s * 0.04;
      if (bones.thighR) bones.thighR.rotation.x = walk ? -s * 0.55 : -s * 0.04;
      if (bones.armL) bones.armL.rotation.x = walk ? -s * 0.4 : 0.05;
      if (bones.armR) bones.armR.rotation.x = walk ? s * 0.4 : -0.05;
      if (hips && walk) hips.position.y = Math.abs(s) * 0.02;
    },
  };
}
