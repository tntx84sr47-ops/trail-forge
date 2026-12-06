import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** Original repository CC0 Quaternius models. Do not assume clip names: inspect the loaded file.
 * Only one nearby model may be enabled by FaunaView, and only if it fits the mesh budget. */
const MODELS:Record<string,{file:string;height:number}>={
  deer:{file:'Deer',height:1.20},elk:{file:'Stag',height:1.50},stag:{file:'Stag',height:1.50},
  fox:{file:'Fox',height:.76},
  // Horse.glb (Quaternius, untextured) still reads as a brown barrel at camp cam —
  // trail horse uses the procedural createHorseMesh (bay+blaze+saddle) until a painted GLB lands.
};
const loader=new GLTFLoader();
const sources=new Map<string,Promise<GLTF|null>>();
interface Source {file:string;height:number}
function source(meta:Source):Promise<GLTF|null>{
  let p=sources.get(meta.file);if(!p){p=loader.loadAsync(`./assets/fauna/${meta.file}.glb`).catch(()=>null);sources.set(meta.file,p);}return p;
}
export function hasFaunaModel(kind:string):boolean{return Object.prototype.hasOwnProperty.call(MODELS,kind);}
import {selectClipNames,type ClipGait} from './fauna-clips';
interface Loaded {
  group:THREE.Object3D; mixer:THREE.AnimationMixer;
  actions:Partial<Record<ClipGait,THREE.AnimationAction>>;active:THREE.AnimationAction|null;
  originals:THREE.Object3D[]; visible:boolean;
}
interface Slot {loading:boolean;failed:boolean;rig?:Loaded}
const slots=new WeakMap<THREE.Group,Slot>();
function show(r:Loaded,on:boolean):void{
  if(r.visible===on)return;r.visible=on;r.group.visible=on;
  for(const o of r.originals)o.visible=!on;
  if(!on){r.mixer.stopAllAction();r.active=null;}
}
function load(root:THREE.Group,kind:string,slot:Slot):void{
  const meta=MODELS[kind];if(!meta)return;slot.loading=true;
  void source(meta).then(gltf=>{
    slot.loading=false;
    if(!gltf){slot.failed=true;return;}
    let meshCalls=0;gltf.scene.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh)meshCalls+=Array.isArray(m.material)?Math.max(1,m.geometry.groups.length):1;});
    const selected=selectClipNames(gltf.animations.map(a=>a.name));
    // Quaternius Horse is 8 submeshes (body+tack); deer/fox stay ≤3. Missing locomotion → procedural.
    const maxMeshes=kind==='horse'?10:3;
    if(meshCalls===0||meshCalls>maxMeshes||!selected.idle||!selected.walk){slot.failed=true;return;}
    if(!root.parent)return;
    const g=clone(gltf.scene);g.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(g);
    const size=bounds.getSize(new THREE.Vector3());if(!Number.isFinite(size.y)||size.y<.01){slot.failed=true;return;}
    const holder=new THREE.Group();const scale=meta.height/size.y;g.scale.multiplyScalar(scale);
    // Align the longest horizontal axis to the procedural +X direction. Forward sign
    // is an asset-dependent visual check; never infer it from clip names.
    if(size.z>size.x)g.rotation.y+=Math.PI/2;
    g.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g);const c=b.getCenter(new THREE.Vector3());g.position.x-=c.x;g.position.z-=c.z;g.position.y-=b.min.y;
    g.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){m.castShadow=false;m.receiveShadow=false;}});
    holder.add(g);holder.visible=false;const originals=root.children.slice();root.add(holder);
    const mixer=new THREE.AnimationMixer(g);const actions:Loaded['actions']={};
    for(const key of ['idle','walk','trot','gallop'] as const){const clip=gltf.animations.find(a=>a.name===selected[key]);if(clip)actions[key]=mixer.clipAction(clip);}
    slot.rig={group:holder,mixer,actions,active:null,originals,visible:false};
  }).catch(()=>{slot.loading=false;slot.failed=true;});
}
export function updateFaunaClip(root:THREE.Group,kind:string,speed:number,dt:number,enabled:boolean):void{
  if(!hasFaunaModel(kind))return;
  let s=slots.get(root);if(!s){if(!enabled)return;s={loading:false,failed:false};slots.set(root,s);}
  if(!enabled){if(s.rig)show(s.rig,false);return;}
  if(!s.rig){if(!s.failed&&!s.loading)load(root,kind,s);return;}
  const r=s.rig;show(r,true);
  const gait:ClipGait=speed<.18?'idle':speed<2?'walk':speed<4.8?'trot':'gallop';
  const next=r.actions[gait]??r.actions.walk??r.actions.idle;if(!next)return;
  if(next!==r.active){
    // G187: longer fade into/out of gallop so Dash does not pop the clip
    const fade=gait==='gallop'||r.active===r.actions.gallop?.45:.28;
    next.reset().setEffectiveWeight(1).play();
    if(r.active)r.active.crossFadeTo(next,fade,false);
    r.active=next;
  }
  next.setEffectiveTimeScale(gait==='idle'?1:Math.max(.65,Math.min(1.65,speed/(gait==='walk'?1.2:gait==='trot'?3:5.5))));
  r.mixer.update(Math.min(.15,Math.max(0,dt)));
}
