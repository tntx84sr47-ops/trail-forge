/**
 * GX-FLOW3 — load CC0 procedural water textures (baked by scripts/gen-flow-tex.mjs).
 * No third-party artwork; algorithm + PNGs are project CC0.
 */
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

function load(path: string, wrap: THREE.Wrapping, colorSpace: THREE.ColorSpace): THREE.Texture {
  const t = loader.load(path);
  t.wrapS = t.wrapT = wrap;
  t.colorSpace = colorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

let caustic: THREE.Texture | null = null;
let foam: THREE.Texture | null = null;

export function flowCausticTex(): THREE.Texture {
  if (!caustic) caustic = load('/assets/fx/tf_caustic_256.png', THREE.RepeatWrapping, THREE.NoColorSpace);
  return caustic;
}

export function flowFoamAtlas(): THREE.Texture {
  if (!foam) foam = load('/assets/fx/tf_foam_4x4.png', THREE.ClampToEdgeWrapping, THREE.SRGBColorSpace);
  return foam;
}
