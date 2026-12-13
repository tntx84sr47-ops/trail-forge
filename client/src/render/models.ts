import * as THREE from 'three';
import { TextureLoaderAdapter } from '../assets/loader';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

/** Generated GLB kit (scripts/gen-models.mjs): village buildings and textured boulders. */
type Parts = { main?: THREE.BufferGeometry; wall?: THREE.BufferGeometry; glass?: THREE.BufferGeometry; rock?: THREE.BufferGeometry };
const loader = new GLTFLoader();
const BUILDINGS = ['house_a', 'house_b', 'house_c', 'hall', 'barn', 'workshop', 'tower'] as const;
const ROCKS = ['rock_a', 'rock_b', 'rock_c'] as const;
export type BuildingModel = (typeof BUILDINGS)[number];
const parts = new Map<string, Parts>();
let ready = false;
let loading: Promise<void> | null = null;
const texLoader = new TextureLoaderAdapter();
function tex(url: string, srgb: boolean): THREE.Texture {
  const t = texLoader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let mainMat: THREE.MeshStandardMaterial | null = null;
const glassMat = new THREE.MeshStandardMaterial({ color: 0x14181c, roughness: 0.25, emissive: new THREE.Color(0xffc060), emissiveIntensity: 0.55 });
const wallMats = new Map<number, THREE.MeshStandardMaterial>();
function wallMat(hex: number): THREE.MeshStandardMaterial {
  let m = wallMats.get(hex);
  if (!m) { m = paintedMaterial('plaster', hex, false); m.side = THREE.DoubleSide; wallMats.set(hex, m); }
  return m;
}
let rockMatCache: THREE.MeshStandardMaterial | null = null;
export function rockMaterial(): THREE.MeshStandardMaterial {
  if (!rockMatCache) rockMatCache = new THREE.MeshStandardMaterial({ map: tex('./assets/ground/rock_diff.jpg', true), normalMap: tex('./assets/ground/rock_nor.jpg', false), color: new THREE.Color(0.78, 0.93, 1.12), roughness: 0.95, metalness: 0.02, vertexColors: true });
  return rockMatCache;
}
async function loadOne(url: string, name: string) {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const p: Parts = {};
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const key = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material).name as keyof Parts;
    p[key] = mesh.geometry;
    if (key === 'main' || key === 'wall') { boxProject(mesh.geometry, 1.7); if (key === 'main') classifyVillageSurfaces(mesh.geometry, name); }
  });
  parts.set(name, p);
}
export function loadModelKit(): Promise<void> {
  if (!loading) loading = Promise.all([...BUILDINGS.map((n) => loadOne(`./assets/village/${n}.glb`, n)), ...ROCKS.map((n) => loadOne(`./assets/rocks/${n}.glb`, n))]).then(() => { ready = true; }).catch((e) => { console.warn('model kit', e); });
  return loading;
}
export function modelKitReady(): boolean { return ready; }
export function buildingModel(name: BuildingModel, wallHex: number): THREE.Group | null {
  const p = parts.get(name); if (!p) return null;
  const g = new THREE.Group(); g.name = 'glb-building'; g.userData.sharedGeometry = true; g.userData.g3Model = name;
  if (p.main) g.add(new THREE.Mesh(p.main, villageMainMaterial()));
  if (p.wall) g.add(new THREE.Mesh(p.wall, wallMat(wallHex)));
  if (p.glass) g.add(new THREE.Mesh(p.glass, glassMat));
  return g;
}
export function rockGeometry(i: number): THREE.BufferGeometry | null { return parts.get(ROCKS[i % ROCKS.length]!)?.rock ?? null; }
export const ROCK_VARIANTS = ROCKS.length;

// G3 shared material cache. Heights can be used directly as bump maps; generated RGB
// normals are optional and deliberately not loaded automatically (texture budget).
export type PaintedId = 'wood_planks'|'log_wall'|'stone_wall'|'cobblestone'|'thatch'|'wood_shingles'|'plaster'|'metal_sheet'|'tilled_soil'|'trim_sheet';
const paintedMaps = new Map<string, THREE.Texture>();
export function paintedTexture(id: string, srgb = true): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const key = `${id}:${srgb}`;
  let t = paintedMaps.get(key);
  if (!t) { t = tex(`./assets/painted/materials/${id}`, srgb); paintedMaps.set(key,t); }
  return t;
}
export function paintedMaterial(id: PaintedId, color = 0xffffff, vertexColors = true): THREE.MeshStandardMaterial {
  const map = paintedTexture(`${id}.jpg`);
  const bumpMap = id === 'trim_sheet' ? null : paintedTexture(`${id}_height.png`, false);
  const mat = new THREE.MeshStandardMaterial({ color, map, bumpMap, bumpScale: id === 'metal_sheet' ? 0.015 : 0.035, vertexColors, roughness: id === 'metal_sheet' ? 0.68 : 0.91, metalness: id === 'metal_sheet' ? 0.33 : 0.015 });
  if (id === 'wood_planks' || id === 'log_wall' || id === 'wood_shingles') mat.userData.tfWetKind = 2;
  if (id === 'thatch') mat.userData.tfWetKind = 1;
  return mat;
}
export function buildHash(id: string): number { let h=2166136261; for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619); return h>>>0; }
/** Dominant-axis box projection with metres per repeat; non-axis triangles are a box approximation.
 * Existing geometry is passed only while building/loading, never while drawing. */
export function boxProject(g: THREE.BufferGeometry, repeatMetres=1.6, trimBand?:number): THREE.BufferGeometry {
  const p=g.getAttribute('position'), n=g.getAttribute('normal');
  const oldUv=g.getAttribute('uv');
  const uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
    const u=nx>ny&&nx>nz?z:x, v=ny>=nx&&ny>=nz?z:y;
    uv[2*i]=u/repeatMetres;
    uv[2*i+1]=trimBand===undefined?v/repeatMetres: (3-trimBand+THREE.MathUtils.clamp(oldUv?oldUv.getY(i):v/repeatMetres+.5,.015,.985))/4;
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;
}
/** Vertex AO/edge tint, deterministic per instance. North is -Z in world coordinates. */
export function bakeBuildColors(g:THREE.BufferGeometry,uid:string,rot=0,stone=false):void{
  const p=g.getAttribute('position'),n=g.getAttribute('normal');g.computeBoundingBox();const bb=g.boundingBox!;
  const out=new Float32Array(p.count*3);const seed=buildHash(uid);const tint=.92+(seed%997)/997*.15;const wear=((seed>>>12)%101)/100;
  const span=Math.max(.01,bb.max.y-bb.min.y),si=Math.sin(rot),co=Math.cos(rot);
  for(let i=0;i<p.count;i++){
    const y=(p.getY(i)-bb.min.y)/span;const north=Math.max(0,-(-si*n.getX(i)+co*n.getZ(i)));
    const ao=(.80+.20*THREE.MathUtils.smoothstep(y,0,.45))*tint;const edge=1+wear*.09*Math.max(0,n.getY(i));
    const moss=stone?north*Math.max(0,1-y)*(.12+.22*wear):0;
    out[i*3]=ao*edge*(1-.28*moss);out[i*3+1]=ao*edge*(1+.13*moss);out[i*3+2]=ao*edge*(1-.43*moss);
  }
  g.setAttribute('color',new THREE.BufferAttribute(out,3));
}


/** GLBs generated by scripts/gen-models.mjs contain three primitives. Preserve that
 * batching. Infer main-primitive material from its baked linear RGB and roof height.
 * This is a heuristic because the original kit does not label individual faces. */
function classifyVillageSurfaces(g:THREE.BufferGeometry,name:string):void {
  const p=g.getAttribute('position'), n=g.getAttribute('normal'), c=g.getAttribute('color');
  const kind=new Float32Array(p.count);
  const roofStart:Record<string,number>={house_a:2.55,house_b:2.65,house_c:2.50,hall:3.32,barn:2.80,workshop:2.50,tower:5.35};
  for(let i=0;i<p.count;i++){
    const r=c?c.getX(i):.3,gr=c?c.getY(i):.2,b=c?c.getZ(i):.1;
    const spread=Math.max(r,gr,b)-Math.min(r,gr,b), neutral=spread<.095;
    const low=p.getY(i)<.48,roof=p.getY(i)>(roofStart[name]??2.7)&&Math.abs(n.getY(i))>.27;
    kind[i]=roof?(name==='house_b'||name==='barn'?3:2):neutral?(Math.max(r,gr,b)<.045&&!low?4:1):0;
  }
  g.setAttribute('g3Surface',new THREE.BufferAttribute(kind,1));
}
function villageMainMaterial():THREE.MeshStandardMaterial {
  if(mainMat)return mainMat;
  const m=mainMat=paintedMaterial('wood_planks');m.side=THREE.DoubleSide;
  // Use original GLB palette / AO as the base and modulate by the painted texture.
  // One selected sample per fragment; no geometry/material splitting.
  m.bumpMap=null;
  const stone=paintedTexture('stone_wall.jpg'),roof=paintedTexture('wood_shingles.jpg'),thatch=paintedTexture('thatch.jpg'),metal=paintedTexture('metal_sheet.jpg');
  if(m.map&&stone&&roof&&thatch&&metal){
    const prev=m.onBeforeCompile;
    m.onBeforeCompile=function(shader,renderer){
      prev.call(this,shader,renderer);
      shader.uniforms.g3Stone={value:stone};shader.uniforms.g3Roof={value:roof};shader.uniforms.g3Thatch={value:thatch};shader.uniforms.g3Metal={value:metal};
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float g3Surface; varying float vG3Surface;').replace('#include <begin_vertex>','#include <begin_vertex>\nvG3Surface=g3Surface;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vG3Surface; uniform sampler2D g3Stone; uniform sampler2D g3Roof; uniform sampler2D g3Thatch; uniform sampler2D g3Metal;').replace('#include <map_fragment>',`#ifdef USE_MAP
      vec3 g3Tex;
      if(vG3Surface<0.5)g3Tex=texture2D(map,vMapUv).rgb;
      else if(vG3Surface<1.5)g3Tex=texture2D(g3Stone,vMapUv).rgb;
      else if(vG3Surface<2.5)g3Tex=texture2D(g3Roof,vMapUv).rgb;
      else if(vG3Surface<3.5)g3Tex=texture2D(g3Thatch,vMapUv).rgb;
      else g3Tex=texture2D(g3Metal,vMapUv).rgb;
      float g3Luma=dot(g3Tex,vec3(.2126,.7152,.0722));
      diffuseColor.rgb*=mix(vec3(.76),vec3(1.45),clamp(g3Luma*2.5,0.,1.));
      #endif`);
    };
    m.customProgramCacheKey=()=> 'tf-g3-village-main-v1';
  }
  return m;
}
export function villageNightFactor(tod:number):number { const t=((tod%1)+1)%1;return 1-THREE.MathUtils.smoothstep(Math.min(t,1-t),.18,.30); }
export function setVillageNight(tod:number):void {const f=villageNightFactor(tod);glassMat.emissiveIntensity=.035+.85*f;glassMat.color.setRGB(.035+.08*f,.055+.045*f,.075+.015*f);}
/** Exact generated chimney parameters, scripts/gen-models.mjs cottage() calls. */
export const VILLAGE_MODEL_META:Record<BuildingModel,{w:number;d:number;chimney?:readonly [number,number,number]}>={
 house_a:{w:3.8,d:3.2,chimney:[1.1,.30+2.35+1.6*1.25+.60,-3.2*.18]},
 house_b:{w:4.4,d:3.5,chimney:[-1.3,.30+2.45+1.75*1.25+.60,-3.5*.18]},
 house_c:{w:3.6,d:3.0,chimney:[.9,.30+2.3+1.45*1.25+.60,-3*.18]},
 hall:{w:6,d:4.8,chimney:[2,.42+3+2.1*1.25+.60,-4.8*.18]},
 barn:{w:5,d:4},workshop:{w:4.2,d:3.4,chimney:[-1.3,.30+2.3+1.2*1.25+.60,-3.4*.18]},tower:{w:3.8,d:3.8}
};
