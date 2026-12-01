import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CharacterRig } from './character';

const loader = new GLTFLoader();

/** Quaternius Modular Women Adventurer — CC0 GLB with color slots. */
export async function createHeroFromGlb(
  url = './assets/characters/glb/Adventurer.glb',
): Promise<CharacterRig> {
  const gltf = await loader.loadAsync(url);
  const root = gltf.scene;
  root.name = 'char-hero-glb';
  root.scale.setScalar(1.15);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  let anim = 'idle';
  let t = 0;
  const mixer = gltf.animations?.length ? new THREE.AnimationMixer(root) : null;
  const clips = new Map<string, THREE.AnimationAction>();
  if (mixer) {
    for (const clip of gltf.animations) {
      clips.set(clip.name.toLowerCase(), mixer.clipAction(clip));
    }
    const idle = [...clips.values()][0];
    idle?.play();
  }
  // This Adventurer pack ships skeleton without clips — procedural bone posing
  const bone = (names: string[]) => {
    for (const n of names) {
      const o = root.getObjectByName(n);
      if (o) return o;
    }
    return null;
  };
  const thighs = {
    L: bone(['UpperLeg.L', 'Thigh.L', 'LeftUpLeg']),
    R: bone(['UpperLeg.R', 'Thigh.R', 'RightUpLeg']),
  };
  const arms = {
    L: bone(['UpperArm.L', 'LeftArm']),
    R: bone(['UpperArm.R', 'RightArm']),
  };
  const spine = bone(['Torso', 'Spine', 'Chest']);

  return {
    root,
    id: 'hero',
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
      if (!mixer) return;
      const n = name.toLowerCase();
      let key = 'idle';
      if (n.includes('swim')) key = 'swim';
      else if (n.includes('jump')) key = 'jump';
      else if (n.includes('run') || n.includes('sprint')) key = 'run';
      else if (n.includes('walk')) key = 'walk';
      else if (n.includes('axe') || n.includes('pick') || n.includes('swing') || n.includes('interact') || n.includes('use_tool'))
        key = 'interact';
      else if (n.includes('aim') || n.includes('throw')) key = 'aim';
      else if (n.includes('ride')) key = 'ride';
      const aliases = [key, key === 'run' ? 'walk' : '', 'idle'].filter(Boolean);
      let played = false;
      for (const want of aliases) {
        for (const [k, a] of clips) {
          if (k.includes(want)) {
            a.reset().fadeIn(0.12).play();
            played = true;
          } else if (played) a.fadeOut(0.12);
        }
        if (played) break;
      }
    },
    holdTool() {},
    setVisibleBody(v) {
      root.visible = v;
    },
    update(dt) {
      t += dt;
      mixer?.update(dt);
      if (mixer && clips.size) return;
      // Procedural: idle/walk/run/jump/swim/interact/axe/pick/aim/throw/ride
      const n = anim.toLowerCase();
      const walk = n.includes('walk') || n.includes('run') || n.includes('sprint');
      const swim = n.includes('swim');
      const jump = n.includes('jump');
      const swing = n.includes('axe') || n.includes('pick') || n.includes('swing') || n.includes('use_tool') || n.includes('interact');
      const aim = n.includes('aim') || n.includes('throw');
      const ride = n.includes('ride');
      const rate = swim ? 6 : walk ? (n.includes('run') || n.includes('sprint') ? 12 : 9) : swing ? 8 : 2;
      const s = Math.sin(t * rate);
      if (thighs.L) thighs.L.rotation.x = walk || swim ? s * (swim ? 0.7 : 0.6) : jump ? -0.4 : ride ? 0.5 : s * 0.05;
      if (thighs.R) thighs.R.rotation.x = walk || swim ? -s * (swim ? 0.7 : 0.6) : jump ? -0.35 : ride ? 0.5 : -s * 0.05;
      if (arms.L) arms.L.rotation.x = aim ? -0.9 : swing ? -0.4 : walk ? -s * 0.5 : swim ? s * 0.8 : 0.08;
      if (arms.R) arms.R.rotation.x = aim ? -1.2 : swing ? -1.1 + s * 0.8 : walk ? s * 0.5 : swim ? -s * 0.8 : -0.08;
      if (spine) spine.rotation.x = aim ? -0.15 : jump ? 0.1 : swim ? 0.35 : 0;
    },
  };
}
