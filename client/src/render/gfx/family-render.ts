import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { planFamilyPrimitive, type FamilyQuality } from './family-budget.mjs';
import { planIndexedBatch } from './family-batch-budget.mjs';

export interface FamilyGeometryStats {
  meshes: number;
  replaced: number;
  before: number;
  after: number;
}

function triCount(g: THREE.BufferGeometry): number {
  return (g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3;
}

/**
 * Only for the two known procedural factory trees, BEFORE mergeStatic.
 * Geometry must be unmodified Three primitives, owned by this newly created rig.
 * Existing materials, texture UVs, pivot transforms and animation remain intact.
 */
export function retessellateFamilyPrimitives(root: THREE.Object3D, tier: FamilyQuality): FamilyGeometryStats {
  const stats: FamilyGeometryStats = {meshes:0,replaced:0,before:0,after:0};
  const replacements = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  root.traverse(o => {
    const m=o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return;
    const old=m.geometry;
    if(!old?.getAttribute('position')) return;
    stats.meshes++; stats.before+=triCount(old);
    if(Object.keys(old.morphAttributes).length || old.drawRange.start!==0 || old.drawRange.count!==Infinity){
      stats.after+=triCount(old);return;
    }
    const already=replacements.get(old);
    if(already){m.geometry=already;stats.replaced++;stats.after+=triCount(already);return;}
    const p=(old as THREE.BufferGeometry & {parameters?:Record<string,unknown>}).parameters;
    const q=p?planFamilyPrimitive(old.type,p,tier):null;
    if(!q){stats.after+=triCount(old);return;}
    const n=(k:string)=>Number(q[k]);
    let fresh:THREE.BufferGeometry|undefined;
    switch(old.type){
      case 'SphereGeometry':fresh=new THREE.SphereGeometry(n('radius'),n('widthSegments'),n('heightSegments'),n('phiStart'),n('phiLength'),n('thetaStart'),n('thetaLength'));break;
      case 'CapsuleGeometry':fresh=new THREE.CapsuleGeometry(n('radius'),n('length'),n('capSegments'),n('radialSegments'));break;
      case 'CylinderGeometry':fresh=new THREE.CylinderGeometry(n('radiusTop'),n('radiusBottom'),n('height'),n('radialSegments'),n('heightSegments'),Boolean(q.openEnded),n('thetaStart'),n('thetaLength'));break;
      case 'TorusGeometry':fresh=new THREE.TorusGeometry(n('radius'),n('tube'),n('radialSegments'),n('tubularSegments'),n('arc'));break;
      case 'PlaneGeometry':fresh=new THREE.PlaneGeometry(n('width'),n('height'),n('widthSegments'),n('heightSegments'));break;
      case 'BoxGeometry':fresh=new THREE.BoxGeometry(n('width'),n('height'),n('depth'),n('widthSegments'),n('heightSegments'),n('depthSegments'));break;
    }
    if(!fresh){stats.after+=triCount(old);return;}
    // Fail closed for unexpected Three version/parameters instead of inserting NaN geometry.
    const position=fresh.getAttribute('position');
    if(!position || !position.array.every(Number.isFinite) || triCount(fresh)>triCount(old)){
      fresh.dispose();stats.after+=triCount(old);return;
    }
    replacements.set(old,fresh);m.geometry=fresh;stats.replaced++;stats.after+=triCount(fresh);
  });
  // The two factory callers own these original geometries. Clones within the same tree
  // are all handled above; never call this on imported/shared GLB assets.
  const remaining=new Set<THREE.BufferGeometry>();
  root.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh)remaining.add(m.geometry);});
  for(const old of replacements.keys())if(!remaining.has(old))old.dispose();
  return stats;
}

type Source = {mesh:THREE.Mesh; parent:THREE.Object3D; geometry:THREE.BufferGeometry};
export interface FamilyBatchStats {
  sourceMeshes:number; outputMeshes:number; sourceTriangles:number;
  outputTriangles:number; bones:number; skipped:number;
  batchBytes:number; rejectedBudget:number;
}
export interface FamilyBatch {
  stats:FamilyBatchStats;
  /** Detach optimizer-owned meshes/bones; restore original source visibility. */
  dispose():void;
}

const active=new WeakMap<THREE.Object3D,FamilyBatch>();
const allowedAttributes=new Set(['position','normal','uv','color']);

function standardOpaque(m:THREE.Mesh):m is THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>{
  const mat=m.material as THREE.MeshStandardMaterial;
  return !Array.isArray(m.material)&&!!mat?.isMeshStandardMaterial&&!mat.transparent
    &&mat.opacity===1&&!mat.alphaTest&&!mat.alphaMap&&!m.customDepthMaterial&&!m.customDistanceMaterial
    &&!mat.displacementMap&&!mat.normalMap&&!mat.bumpMap&&!mat.lightMap&&!mat.aoMap
    &&!mat.envMap&&!mat.clippingPlanes?.length
    &&m.renderOrder===0&&m.layers.mask===1;
}

function candidate(m:THREE.Mesh,body:THREE.Object3D,skip:Set<THREE.Object3D>):boolean{
  if(!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.visible || m.name || !m.parent || !standardOpaque(m))return false;
  if(m.onBeforeRender!==THREE.Object3D.prototype.onBeforeRender||m.onAfterRender!==THREE.Object3D.prototype.onAfterRender)return false;
  const g=m.geometry;
  if(!g?.getAttribute('position')||!g.getAttribute('normal')||Object.keys(g.morphAttributes).length||g.drawRange.start!==0||g.drawRange.count!==Infinity)return false;
  if(Object.keys(g.attributes).some(k=>!allowedAttributes.has(k)))return false;
  if(Object.values(g.attributes).some(a=>(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute))return false;
  if(!Number.isFinite(m.matrixWorld.determinant())||m.matrixWorld.determinant()<=0)return false;
  if(m.material.vertexColors&&!g.getAttribute('color'))return false;
  if(m.material.map&&!g.getAttribute('uv'))return false;
  // No dynamic named attachments (cast, ponytail, face cards, tool, wardrobe).
  let p:THREE.Object3D|null=m;
  while(p&&p!==body){
    if(skip.has(p)||!p.visible||p.name)return false;
    if(p!==m&&(Math.abs(p.scale.x-1)>1e-6||Math.abs(p.scale.y-1)>1e-6||Math.abs(p.scale.z-1)>1e-6))return false;
    p=p.parent;
  }
  return p===body;
}

function signature(m:THREE.Mesh):string{
  const g=m.geometry;
  return [m.castShadow,m.receiveShadow,Object.keys(g.attributes).sort().map(k=>{
    const a=g.getAttribute(k);return [k,a.itemSize,a.normalized,a.array.constructor.name].join(':');
  }).join(',')].join('|');
}

/**
 * Rigid skin batching for the existing legacy Jacqueline/Adam body tree, AFTER mergeStatic
 * and BEFORE animation starts. Reuses the exact material and original joint Object3Ds;
 * no shader rewrite and no change to Poser, grounding, carry or appearance.
 * Source meshes remain hidden for reversible review; no new GPU upload for them
 * if called before the first render. Do not run on generic live/GLB/morph rigs.
 */
export function batchFamilyBody(body:THREE.Object3D,exclusions:readonly THREE.Object3D[]=[]):FamilyBatch{
  const previous=active.get(body);if(previous)return previous;
  const stats:FamilyBatchStats={sourceMeshes:0,outputMeshes:0,sourceTriangles:0,outputTriangles:0,bones:0,skipped:0,batchBytes:0,rejectedBudget:0};
  const skip=new Set(exclusions),byMaterial=new Map<THREE.Material,Map<string,Source[]>>();
  body.updateWorldMatrix(true,true);
  body.traverse(o=>{
    const m=o as THREE.Mesh;if(!m.isMesh)return;
    if(!candidate(m,body,skip)){stats.skipped++;return;}
    const mat=m.material as THREE.Material,key=signature(m);
    let groups=byMaterial.get(mat);if(!groups){groups=new Map();byMaterial.set(mat,groups);}
    const list=groups.get(key)??[];list.push({mesh:m,parent:m.parent!,geometry:m.geometry});groups.set(key,list);
  });
  const batches:{mesh:THREE.SkinnedMesh;bones:THREE.Bone[];sources:Source[];release:()=>void}[]=[];
  const inv=new THREE.Matrix4().copy(body.matrixWorld).invert();
  for(const [material,groups] of byMaterial)for(const list of groups.values()){
    if(list.length<2){stats.skipped+=list.length;continue;}
    const plan=planIndexedBatch(list.map(({geometry:g})=>({vertices:g.getAttribute('position').count,indices:g.index?.count??0,indexBytes:g.index?.array.BYTES_PER_ELEMENT??0,stride:Object.values(g.attributes).reduce((n,a)=>n+a.itemSize*a.array.BYTES_PER_ELEMENT,0)})));
    if(!plan.ok||stats.batchBytes+plan.mergedBytes>4*1024*1024){stats.skipped+=list.length;stats.rejectedBudget++;continue;}
    const parents=[...new Set(list.map(x=>x.parent))];
    if(parents.length>32){stats.skipped+=list.length;continue;}
    const bones=parents.map((p,i)=>{const b=new THREE.Bone();b.name='family-batch-bone-'+i;return b;});
    const geos:THREE.BufferGeometry[]=[];
    let radius=0,merged:THREE.BufferGeometry|null=null;
    try{
      for(const x of list){
        const flat=plan.mode==='flat'&&x.geometry.index?x.geometry.toNonIndexed():x.geometry.clone();
        geos.push(flat); // owned immediately; released even when a later operation fails
        const count=flat.getAttribute('position').count;
        if(plan.mode==='indexed'&&!flat.index){
          const indices=count>65535?new Uint32Array(count):new Uint16Array(count);
          for(let i=0;i<count;i++)indices[i]=i;
          flat.setIndex(new THREE.BufferAttribute(indices,1));
        }
        flat.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,x.mesh.matrixWorld));
        const indices=new Uint16Array(count*4),weights=new Float32Array(count*4);
        const bi=parents.indexOf(x.parent);
        for(let i=0;i<count;i++){indices[i*4]=bi;weights[i*4]=1;}
        flat.setAttribute('skinIndex',new THREE.BufferAttribute(indices,4));
        flat.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));
        // Radius bound: source mesh sphere in parent coordinates + length of joint chain.
        // Legacy Poser only translates the torso/body slightly; add a conservative .5m margin.
        x.geometry.computeBoundingSphere();
        const local=x.geometry.boundingSphere!.clone().applyMatrix4(x.mesh.matrix);
        let chain=0,p:THREE.Object3D|null=x.parent;
        while(p&&p!==body){chain+=p.position.length();p=p.parent;}
        radius=Math.max(radius,chain+local.center.length()+local.radius);
      }
      merged=mergeGeometries(geos,false);
    }catch{
      // Unsupported geometry or merge failure leaves the original bucket visible.
      stats.skipped+=list.length;continue;
    }finally{for(const g of geos)g.dispose();}
    if(!merged){stats.skipped+=list.length;continue;}
    if(merged.getAttribute('position').count!==plan.vertices||(merged.index?.count??0)!==plan.indices){merged.dispose();stats.skipped+=list.length;continue;}
    const mesh=new THREE.SkinnedMesh(merged,material);
    mesh.name='family-batch';
    mesh.castShadow=list[0]!.mesh.castShadow;
    mesh.receiveShadow=list[0]!.mesh.receiveShadow;
    mesh.boundingSphere=new THREE.Sphere(new THREE.Vector3(),radius+.5);
    mesh.frustumCulled=true;
    let skeleton:THREE.Skeleton|undefined;
    try{
      for(let i=0;i<bones.length;i++)parents[i]!.add(bones[i]!);
      body.add(mesh);
      body.updateWorldMatrix(true,true);
      skeleton=new THREE.Skeleton(bones);
      mesh.bind(skeleton);
    }catch{
      mesh.removeFromParent();for(const b of bones)b.removeFromParent();
      skeleton?.dispose();merged.dispose();stats.skipped+=list.length;continue;
    }
    const ownedSkeleton=skeleton;
    let freed=false;
    // Existing disposeRig disposes geometry; also release the bone texture once.
    const release=()=>{if(freed)return;freed=true;ownedSkeleton.dispose();};
    merged.addEventListener('dispose',release);
    for(const x of list)x.mesh.visible=false;
    batches.push({mesh,bones,sources:list,release});
    stats.sourceMeshes+=list.length;stats.outputMeshes++;stats.bones+=bones.length;
    stats.sourceTriangles+=list.reduce((s,x)=>s+triCount(x.geometry),0);
    stats.outputTriangles+=triCount(merged);stats.batchBytes+=plan.mergedBytes;
  }
  let disposed=false;
  const result:FamilyBatch={stats,dispose(){
    if(disposed)return;disposed=true;
    for(const {mesh,bones,sources,release} of batches){
      mesh.removeFromParent();for(const b of bones)b.removeFromParent();
      for(const x of sources)x.mesh.visible=true;
      mesh.geometry.removeEventListener('dispose',release);
      release();mesh.geometry.dispose();
      // material is borrowed from the source rig, not owned by the optimizer.
    }
    active.delete(body);
  }};
  active.set(body,result);
  return result;
}

export function familyRenderSetting(search:string):{tier:FamilyQuality;batch:boolean}|null{
  const value=new URLSearchParams(search).get('familylod');
  if(value==='low'||value==='medium'||value==='high')return{tier:value,batch:false};
  if(value==='batch'||value==='medium-batch')return{tier:'medium',batch:true};
  if(value==='low-batch')return{tier:'low',batch:true};
  if(value==='high-batch')return{tier:'high',batch:true};
  return null;
}

/** Known family roots only. Opt-in; hero creator and village/GLB rigs are untouched. */
export function beginFamilyRender(root:THREE.Object3D,search:string){
  if(root.name!=='char-hero'&&root.name!=='char-adam')return null;
  const config=familyRenderSetting(search);
  if(!config)return null;
  return {config,geometry:retessellateFamilyPrimitives(root,config.tier)};
}

export interface FamilyRenderReport {
  config:{tier:FamilyQuality;batch:boolean};
  geometry:FamilyGeometryStats;
  batch?:FamilyBatchStats;
}
const reports=new WeakMap<THREE.Object3D,FamilyRenderReport>();
const handles=new WeakMap<THREE.Object3D,FamilyBatch>();
let labSearch:string|undefined;
/** Scoped synchronous override for tests/gallery; cannot leak into the next factory. */
export function withFamilyRenderSearch<T>(search:string,create:()=>T):T{
  const old=labSearch;labSearch=search;
  try{return create();}finally{labSearch=old;}
}
/** One declared factory hook: wrap existing mergeStatic, no animation or game changes. */
export function withFamilyRender<T>(root:THREE.Object3D,body:THREE.Object3D,skip:readonly THREE.Object3D[],merge:()=>T):T{
  const search=labSearch??(typeof location==='undefined'?'':location.search);
  const run=beginFamilyRender(root,search);
  const value=merge();
  if(run){
    const report:FamilyRenderReport={config:run.config,geometry:run.geometry};
    if(run.config.batch){
      const handle=batchFamilyBody(body,skip);
      handles.set(root,handle);report.batch=handle.stats;
    }
    reports.set(root,report);
  }
  return value;
}
export function familyRenderReport(root:THREE.Object3D):FamilyRenderReport|undefined{return reports.get(root);}
/** Call before existing disposeRig when replacing/removing a companion. No shared maps disposed. */
export function releaseFamilyRender(root:THREE.Object3D):void{
  handles.get(root)?.dispose();handles.delete(root);reports.delete(root);
}
