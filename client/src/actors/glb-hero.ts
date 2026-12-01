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
      // Map gameplay anims onto whatever Quaternius clips exist (idle/walk/run…)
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
      const aliases = [key, key === 'run' ? 'walk' : '', key === 'swim' ? 'walk' : '', key === 'jump' ? 'idle' : '', key === 'interact' ? 'idle' : '', key === 'aim' ? 'idle' : '', key === 'ride' ? 'idle' : '', 'idle'].filter(Boolean);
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
      if (!played) {
        const first = [...clips.values()][0];
        first?.reset().play();
      }
    },
    holdTool() {},
    setVisibleBody(v) {
      root.visible = v;
    },
    update(dt) {
      t += dt;
      mixer?.update(dt);
      if (!mixer && (anim === 'walk' || anim === 'run' || anim === 'sprint')) {
        root.position.y = Math.sin(t * 10) * 0.02;
      }
    },
  };
}
