/**
 * The same surface treatment as the hero in the people-surface work:
 * Toigo CC0 skin on the MakeHuman UV, Poly Haven linen and leather, hair cards.
 * Applied to a cloned villager so each person can have their own tone.
 * No hero files are imported.
 */
import * as THREE from 'three';
import { CLOTH_TONE, HAIR_TONE, SKIN_TONE, toneIndex, type NpcProfile } from './npc-human-plan';

export interface ScanMaps {
  skin: THREE.Texture;
  skinN: THREE.Texture;
  linen: THREE.Texture;
  linenN: THREE.Texture;
  leather: THREE.Texture;
  leatherN: THREE.Texture;
}

export function loadScans(base: string): Promise<ScanMaps> {
  const tl = new THREE.TextureLoader();
  const load = (file: string, color: boolean) => new Promise<THREE.Texture>((res, rej) => {
    tl.load(base + file, (t) => {
      t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
      res(t);
    }, undefined, rej);
  });
  return Promise.all([
    load('scans/skin_1024.png', true),
    load('scans/skin_nor.png', false),
    load('scans/linen_diff.png', true),
    load('scans/linen_nor.png', false),
    load('scans/leather_diff.png', true),
    load('scans/leather_nor.png', false),
  ]).then(([skin, skinN, linen, linenN, leather, leatherN]) => {
    linen.repeat.set(3, 3);
    linenN.repeat.set(3, 3);
    leather.repeat.set(2, 2);
    leatherN.repeat.set(2, 2);
    return { skin, skinN, linen, linenN, leather, leatherN };
  });
}

let white: THREE.DataTexture | null = null;
function whiteMap(): THREE.DataTexture {
  if (!white) {
    white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    white.colorSpace = THREE.SRGBColorSpace;
    white.needsUpdate = true;
  }
  return white;
}

function blinkEyes(mat: THREE.MeshStandardMaterial, lid: { value: number }): THREE.Material {
  const eye = new THREE.MeshPhysicalMaterial({
    map: mat.map ?? whiteMap(),
    color: mat.color,
    roughness: 0.06,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    name: mat.name,
  });
  eye.onBeforeCompile = (shader) => {
    shader.uniforms.uLid = lid;
    shader.fragmentShader = 'uniform float uLid;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       float lidBand = smoothstep(0.42, 0.62, vMapUv.y);
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.07, 0.05), lidBand * uLid);`,
    );
  };
  eye.customProgramCacheKey = () => 'npc-lid';
  return eye;
}

function hairCards(mat: THREE.MeshStandardMaterial, color: string): THREE.Material {
  return new THREE.MeshPhysicalMaterial({
    map: mat.map,
    color,
    roughness: 0.42,
    metalness: 0,
    anisotropy: 0.45,
    anisotropyRotation: 1.2,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    name: mat.name,
  });
}

function wrapSkin(mat: THREE.MeshStandardMaterial, maps: ScanMaps, color: string) {
  mat.map = maps.skin;
  mat.normalMap = maps.skinN;
  mat.normalScale = new THREE.Vector2(1.3, 1.3);
  mat.color.set(color);
  mat.roughness = 0.55;
  mat.metalness = 0;
  // Roughness stays a factor. Sampling the normal's alpha with texture2D
  // fails to compile on the WebGL2 path and the skin mesh then disappears.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',
      'float dotNL = saturate( ( dot( geometryNormal, directLight.direction ) + 0.42 ) / 1.42 );',
    );
  };
  mat.customProgramCacheKey = () => 'npc-skin-wrap';
  mat.needsUpdate = true;
}

function cloth(mat: THREE.MeshStandardMaterial, diff: THREE.Texture, nor: THREE.Texture, color: string, leather: boolean) {
  const tint = new THREE.Color(color);
  mat.map = diff;
  mat.normalMap = nor;
  mat.normalScale = new THREE.Vector2(leather ? 0.8 : 1.1, leather ? 0.8 : 1.1);
  mat.color.copy(tint);
  mat.roughness = leather ? 0.62 : 0.84;
  mat.metalness = 0;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uCloth = { value: tint };
    shader.fragmentShader = 'uniform vec3 uCloth;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
       float fade = smoothstep(0.012, 0.07, fwidth(vMapUv.x));
       float edge = min(fract(vMapUv.x), 1.0 - fract(vMapUv.x));
       float seam = (1.0 - smoothstep(0.0, 0.02, edge)) * (1.0 - fade);
       diffuseColor.rgb = mix(diffuseColor.rgb, uCloth, fade);
       diffuseColor.rgb *= 1.0 - 0.38 * seam;`,
    );
  };
  mat.customProgramCacheKey = () => leather ? 'npc-leather' : 'npc-linen';
  mat.needsUpdate = true;
}

/** Dress one cloned villager. `lid` is written every frame (0 open, 1 shut). */
export function dressVillager(root: THREE.Object3D, profile: NpcProfile, id: string, maps: ScanMaps, lid: { value: number }) {
  const skin = SKIN_TONE[profile][toneIndex(id, SKIN_TONE[profile].length)];
  const hair = HAIR_TONE[profile][toneIndex(id + ':h', HAIR_TONE[profile].length)];
  const shirt = CLOTH_TONE[toneIndex(id + ':c', CLOTH_TONE.length)];
  const trousers = CLOTH_TONE[toneIndex(id + ':t', CLOTH_TONE.length)];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = list.map((mat) => {
      if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
      const n = mat.name;
      const own = mat.clone();
      if (/eye|iris/i.test(n)) return blinkEyes(own, lid);
      if (/hair/i.test(n)) return hairCards(own, hair);
      if (/skin/i.test(n)) { wrapSkin(own, maps, skin); return own; }
      if (/cloth|tee|trunk|shirt|trouser/i.test(n)) {
        const second = /\.001$/.test(n);
        cloth(own, second ? maps.leather : maps.linen, second ? maps.leatherN : maps.linenN, second ? trousers : shirt, second);
        return own;
      }
      return own;
    });
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });
}
