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
      const key = name.includes('walk') || name.includes('run') || name.includes('sprint') ? 'walk' : 'idle';
      for (const [k, a] of clips) {
        if (k.includes(key)) a.reset().fadeIn(0.15).play();
        else a.fadeOut(0.15);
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
