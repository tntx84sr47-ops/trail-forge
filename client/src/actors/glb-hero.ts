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

/** Quaternius packs ship every outfit/head/leg variant visible — keep one of each slot. */
function pickDefaultMeshes(root: THREE.Object3D) {
  const groups = new Map<string, THREE.Object3D[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh) return;
    const m = /^Adventurer_([A-Za-z]+)_(\d+)$/.exec(mesh.name);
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
      const s = 1.7 / h;
      if (Number.isFinite(s) && s > 0.05 && s < 20) {
        root.scale.setScalar(s);
        root.position.y = -box.min.y * s;
        root.updateMatrixWorld(true);
        return;
      }
    }
  } catch {
    /* fall through */
  }
  root.scale.setScalar(fallbackScale);
  root.position.y = 0;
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
  if (dpy) b.bone.position.y = b.py + dpy;
  else b.bone.position.y = b.py;
}

/**
 * Quaternius Adventurer — bind pose is T-pose with non-zero local eulers.
 * Always animate as deltas on top of captured bind, never absolute zeros.
 */
export async function createHeroFromGlb(
  url = './assets/characters/glb/Adventurer.glb',
): Promise<CharacterRig> {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.name = 'char-hero-glb';
  pickDefaultMeshes(root);
  plantAndScale(root, 1.15);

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

  const hips = capture(findBone(root, ['Hips', 'hips']));
  const thighs = {
    L: capture(findBone(root, ['UpperLegL', 'UpperLeg.L', 'Thigh.L', 'LeftUpLeg'])),
    R: capture(findBone(root, ['UpperLegR', 'UpperLeg.R', 'Thigh.R', 'RightUpLeg'])),
  };
  const calves = {
    L: capture(findBone(root, ['LowerLegL', 'LowerLeg.L', 'LeftLeg', 'Calf.L'])),
    R: capture(findBone(root, ['LowerLegR', 'LowerLeg.R', 'RightLeg', 'Calf.R'])),
  };
  const feet = {
    L: capture(findBone(root, ['FootL', 'Foot.L', 'LeftFoot'])),
    R: capture(findBone(root, ['FootR', 'Foot.R', 'RightFoot'])),
  };
  const shoulders = {
    L: capture(findBone(root, ['ShoulderL', 'Shoulder.L', 'LeftShoulder'])),
    R: capture(findBone(root, ['ShoulderR', 'Shoulder.R', 'RightShoulder'])),
  };
  const arms = {
    L: capture(findBone(root, ['UpperArmL', 'UpperArm.L', 'LeftArm'])),
    R: capture(findBone(root, ['UpperArmR', 'UpperArm.R', 'RightArm'])),
  };
  const fore = {
    L: capture(findBone(root, ['LowerArmL', 'LowerArm.L', 'LeftForeArm'])),
    R: capture(findBone(root, ['LowerArmR', 'LowerArm.R', 'RightForeArm'])),
  };
  const spine = capture(findBone(root, ['Torso', 'Spine', 'Chest', 'Abdomen']));

  // Drop arms from T-pose as bind-relative Z delta (never absolute eulers).
  const ARM_DOWN = 1.15;

  function flushSkeleton() {
    for (const sm of skinned) sm.skeleton?.update();
  }

  function poseIdle(breath: number) {
    apply(shoulders.L, 0, 0, 0.04);
    apply(shoulders.R, 0, 0, -0.04);
    apply(arms.L, breath * 0.02, 0, ARM_DOWN);
    apply(arms.R, breath * 0.02, 0, -ARM_DOWN);
    apply(fore.L, 0.1, 0, 0);
    apply(fore.R, 0.1, 0, 0);
    apply(thighs.L, 0.03, 0, 0.02);
    apply(thighs.R, 0.03, 0, -0.02);
    apply(calves.L, 0.04, 0, 0);
    apply(calves.R, 0.04, 0, 0);
    apply(feet.L, -0.04, 0, 0);
    apply(feet.R, -0.04, 0, 0);
    apply(spine, breath * 0.015, 0, 0);
    apply(hips, 0, 0, 0, breath * 0.008);
    flushSkeleton();
  }

  function poseWalk(s: number, run: boolean) {
    const amp = run ? 0.55 : 0.4;
    const armAmp = run ? 0.35 : 0.25;
    apply(thighs.L, s * amp, 0, 0.02);
    apply(thighs.R, -s * amp, 0, -0.02);
    apply(calves.L, Math.max(0, -s) * (run ? 0.8 : 0.55) + 0.05, 0, 0);
    apply(calves.R, Math.max(0, s) * (run ? 0.8 : 0.55) + 0.05, 0, 0);
    apply(feet.L, -0.06 + s * 0.1, 0, 0);
    apply(feet.R, -0.06 - s * 0.1, 0, 0);
    apply(arms.L, -s * armAmp, 0, ARM_DOWN - 0.05);
    apply(arms.R, s * armAmp, 0, -(ARM_DOWN - 0.05));
    apply(fore.L, 0.2 + Math.max(0, s) * 0.15, 0, 0);
    apply(fore.R, 0.2 + Math.max(0, -s) * 0.15, 0, 0);
    apply(spine, run ? 0.08 : 0.02, s * 0.04, 0);
    apply(hips, 0, 0, 0, Math.abs(s) * (run ? 0.025 : 0.015));
    flushSkeleton();
  }

  const rig: CharacterRig = {
    root,
    id: 'hero',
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
        poseWalk(Math.sin(t * (run ? 11 : 8)), run);
        return;
      }

      poseIdle(breath);

      if (swim) {
        const s = Math.sin(t * 7);
        apply(thighs.L, s * 0.5, 0, 0);
        apply(thighs.R, -s * 0.5, 0, 0);
        apply(arms.L, s * 0.6, 0, ARM_DOWN * 0.7);
        apply(arms.R, -s * 0.6, 0, -ARM_DOWN * 0.7);
        apply(spine, 0.35, 0, 0);
        flushSkeleton();
      } else if (jump) {
        const fall = n.includes('fall');
        apply(thighs.L, fall ? 0.4 : -0.3, 0, 0);
        apply(thighs.R, fall ? 0.35 : -0.25, 0, 0);
        apply(calves.L, 0.45, 0, 0);
        apply(calves.R, 0.45, 0, 0);
        apply(arms.L, -0.5, 0, ARM_DOWN * 0.85);
        apply(arms.R, -0.4, 0, -ARM_DOWN * 0.85);
        flushSkeleton();
      } else if (swing) {
        const s = Math.sin(t * 9);
        apply(arms.R, -0.9 + s * 0.85, -0.15, -0.45);
        apply(fore.R, 0.35, 0, 0);
        apply(arms.L, 0.15, 0.08, ARM_DOWN);
        apply(spine, 0, s * 0.18, 0);
        flushSkeleton();
      } else if (aim) {
        apply(arms.R, -1.05, -0.12, -0.3);
        apply(arms.L, -0.75, 0.15, 0.4);
        apply(fore.L, 0.45, 0, 0);
        apply(spine, -0.06, 0, 0);
        flushSkeleton();
      } else if (ride) {
        apply(thighs.L, 0.75, 0.12, 0.15);
        apply(thighs.R, 0.75, -0.12, -0.15);
        apply(arms.L, -0.35, 0, ARM_DOWN * 0.55);
        apply(arms.R, -0.35, 0, -ARM_DOWN * 0.55);
        flushSkeleton();
      }
    },
  };
  rig.update(0);
  return rig;
}
