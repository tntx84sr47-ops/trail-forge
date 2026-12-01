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

function pickDefaultMeshes(root: THREE.Object3D) {
  const groups = new Map<string, THREE.Object3D[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    const m = /^(?:Casual|Adventurer)_([A-Za-z]+)_(\d+)$/.exec(mesh.name);
    if (!m) return;
    const key = m[1];
    const list = groups.get(key) || [];
    list.push(mesh);
    groups.set(key, list);
  });
  for (const [, list] of groups) {
    list.sort((a, b) => a.name.localeCompare(b.name));
    list.forEach((mesh, i) => {
      mesh.visible = i === 0;
    });
  }
}

function plantAndScale(root: THREE.Object3D, fallbackScale: number) {
  root.scale.set(1, 1, 1);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  try {
    const box = new THREE.Box3().setFromObject(root);
    const h = box.max.y - box.min.y;
    if (Number.isFinite(h) && h > 0.2 && Number.isFinite(box.min.y)) {
      const s = 0.95 / h;
      if (Number.isFinite(s) && s > 0.05 && s < 20) {
        root.scale.setScalar(s);
        root.position.y = -box.min.y * s;
        root.updateMatrixWorld(true);
        return s;
      }
    }
  } catch {
    /* fall through */
  }
  root.scale.setScalar(fallbackScale);
  root.position.y = 0;
  return fallbackScale;
}

type BoneBind = { bone: THREE.Object3D; rx: number; ry: number; rz: number; py: number };

function capture(bone: THREE.Object3D | null): BoneBind | null {
  if (!bone) return null;
  return {
    bone,
    rx: bone.rotation.x,
    ry: bone.rotation.y,
    rz: bone.rotation.z,
    py: bone.position.y,
  };
}

function apply(b: BoneBind | null, dx = 0, dy = 0, dz = 0, dpy = 0) {
  if (!b) return;
  b.bone.rotation.set(b.rx + dx, b.ry + dy, b.rz + dz);
  b.bone.position.y = b.py + dpy;
}

/** Quaternius Casual — toddler Adam; bind-relative walk/idle. */
export async function createAdamFromGlb(
  url = './assets/characters/glb/Casual.glb',
): Promise<CharacterRig> {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.name = 'char-adam-glb';
  pickDefaultMeshes(root);
  let baseScale = plantAndScale(root, 0.72);
  if (!Number.isFinite(baseScale) || baseScale <= 0) baseScale = 1;
  let scaleMul = 1;

  const skinned: THREE.SkinnedMesh[] = [];
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh) {
      sm.frustumCulled = false;
      skinned.push(sm);
    }
  });

  let anim = 'idle';
  let t = 0;
  const ARM_DOWN = 1.1;

  const hips = capture(findBone(root, ['Hips', 'hips']));
  const bones = {
    thighL: capture(findBone(root, ['UpperLegL', 'UpperLeg.L', 'Thigh.L'])),
    thighR: capture(findBone(root, ['UpperLegR', 'UpperLeg.R', 'Thigh.R'])),
    calfL: capture(findBone(root, ['LowerLegL', 'LowerLeg.L'])),
    calfR: capture(findBone(root, ['LowerLegR', 'LowerLeg.R'])),
    armL: capture(findBone(root, ['UpperArmL', 'UpperArm.L'])),
    armR: capture(findBone(root, ['UpperArmR', 'UpperArm.R'])),
    foreL: capture(findBone(root, ['LowerArmL', 'LowerArm.L'])),
    foreR: capture(findBone(root, ['LowerArmR', 'LowerArm.R'])),
  };

  function flush() {
    for (const sm of skinned) sm.skeleton?.update();
  }

  const rig: CharacterRig = {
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
      const s = baseScale * scaleMul;
      root.scale.setScalar(Number.isFinite(s) && s > 0 ? s : 1);
    },
    update(dt) {
      t += dt;
      const walk = anim.includes('walk') || anim.includes('run') || anim.includes('sprint') || anim === 'help';
      const breath = Math.sin(t * 2.4) * 0.02;
      if (walk) {
        const s = Math.sin(t * 10);
        apply(bones.thighL, s * 0.5, 0, 0.02);
        apply(bones.thighR, -s * 0.5, 0, -0.02);
        apply(bones.calfL, Math.max(0, -s) * 0.7 + 0.06, 0, 0);
        apply(bones.calfR, Math.max(0, s) * 0.7 + 0.06, 0, 0);
        apply(bones.armL, -s * 0.35, 0, ARM_DOWN);
        apply(bones.armR, s * 0.35, 0, -ARM_DOWN);
        apply(bones.foreL, 0.25, 0, 0);
        apply(bones.foreR, 0.25, 0, 0);
        apply(hips, 0, 0, 0, Math.abs(s) * 0.015);
      } else {
        apply(bones.thighL, 0.04, 0, 0.02);
        apply(bones.thighR, 0.04, 0, -0.02);
        apply(bones.calfL, 0.06, 0, 0);
        apply(bones.calfR, 0.06, 0, 0);
        apply(bones.armL, breath, 0, ARM_DOWN);
        apply(bones.armR, breath, 0, -ARM_DOWN);
        apply(bones.foreL, 0.1, 0, 0);
        apply(bones.foreR, 0.1, 0, 0);
        apply(hips, 0, 0, 0, breath);
      }
      flush();
    },
  };
  rig.update(0);
  return rig;
}
