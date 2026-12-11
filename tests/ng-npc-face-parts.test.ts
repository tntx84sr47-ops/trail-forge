import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import type {Mesh,Object3D,Vector3} from 'three';
const threeOk=existsSync('client/node_modules/three/package.json');

async function load(){
 const THREE=await import('three');
 const art=await import('../client/src/render/gfx/npc-face-art.ts');
 const {ActorPerformance}=await import('../client/src/render/gfx/actor-performance.ts');
 const {batchRig}=await import('../client/src/render/world2/rig-batch.ts');
 return {THREE,...art,ActorPerformance,batchRig};
}
function meshes(o:Object3D){
 const a:Mesh[]=[];o.traverse(x=>{if((x as Mesh).isMesh)a.push(x as Mesh);});return a;
}
function dispose(o:Object3D){
 for(const m of meshes(o)){
  m.geometry.dispose();
  for(const mat of Array.isArray(m.material)?m.material:[m.material])mat.dispose();
 }
}
function samples(o:Object3D,vec:Vector3){
 o.updateMatrixWorld(true);
 const out:number[][]=[];
 for(const m of meshes(o)){
  const a=m.geometry.attributes,p=a.position!,n=a.normal!,c=a.color!;
  expect(m.geometry.index).toBeNull();expect(n.count).toBe(p.count);expect(c.count).toBe(p.count);
  for(let i=0;i<p.count;i++){
   vec.set(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(m.matrixWorld);
   out.push([vec.x,vec.y,vec.z,n.getX(i),n.getY(i),n.getZ(i),c.getX(i),c.getY(i),c.getZ(i)]);
  }
 }
 return out;
}
/** Compare every vertex as a multiset. Neighbour bins avoid a rounding-boundary false failure. */
function compare(a:number[][],b:number[][]){
 const bins=new Map<string,number[][]>();
 const q=(x:number)=>Math.floor(x/1e-5);
 const key=(x:number,y:number,z:number)=>[x,y,z].join('/');
 for(const v of a){
  const k=key(q(v[0]!),q(v[1]!),q(v[2]!));
  const list=bins.get(k)??[];list.push(v);bins.set(k,list);
 }
 let missing=0;
 for(const v of b){
  let found=false;
  for(let x=-1;x<=1&&!found;x++)for(let y=-1;y<=1&&!found;y++)for(let z=-1;z<=1&&!found;z++){
   const list=bins.get(key(q(v[0]!)+x,q(v[1]!)+y,q(v[2]!)+z));
   if(!list)continue;
   const i=list.findIndex(w=>w.every((value,i)=>Math.abs(value-v[i]!)<=2e-6));
   if(i>=0){list.splice(i,1);found=true;}
  }
  if(!found)missing++;
 }
 expect(missing).toBe(0);
 expect([...bins.values()].reduce((n,x)=>n+x.length,0)).toBe(0);
}
describe('NPC face export for existing actor performance',()=>{
 it.skipIf(!threeOk)('preserves neutral positions, normals, colours and triangle count for all profiles/LODs',async()=>{
  const {THREE,FACE_ART,npcFaceArt,npcFaceParts}=await load();
  expect(FACE_ART.length).toBeGreaterThan(0);
  for(const f of FACE_ART)for(const detail of ['near','far'] as const){
   const a=npcFaceArt(f,detail),b=npcFaceParts(f,detail);
   try{
    expect(b.eyes).toHaveLength(2);expect(b.brows).toHaveLength(2);
    expect(meshes(b.root)).toHaveLength(7);
    const va=samples(a,new THREE.Vector3()),vb=samples(b.root,new THREE.Vector3());
    expect(vb.length).toBe(va.length);
    expect(vb.every(x=>x.every(Number.isFinite))).toBe(true);
    compare(va,vb);
   }finally{dispose(a);dispose(b.root);}
  }
 },60000);
 it.skipIf(!threeOk)('drives existing overlay on independent local pivots, resets, and leaves collar stationary',async()=>{
  const {FACE_ART,npcFaceParts,ActorPerformance}=await load();
  const a=npcFaceParts(FACE_ART[0]!);
  try{
   const collar=a.root.getObjectByName('npc-expression-neck-collar')!;
   const rest=collar.position.clone(),restRot=collar.rotation.clone();
   expect(a.head.parent).toBe(a.root);
   expect(a.eyes[0]!.position.x).toBeLessThan(0);
   expect(a.eyes[1]!.position.x).toBeGreaterThan(0);
   expect(a.eyes.every(o=>o.parent===a.head)).toBe(true);
   const perf=new ActorPerformance('face-fixture','elder',a);
   let blink=false,talk=false,brow=false;
   for(let i=0;i<240;i++){
    const p=perf.step(.05,'talk','warm',.2,.1);
    if(p.blink>.1){blink=true;expect(a.eyes[0]!.scale.y).toBeLessThan(1);}
    if(p.mouth>.01){talk=true;expect(a.mouth.scale.y).toBeGreaterThan(1);}
    if(Math.abs(p.brow)>.01)brow=true;
   }
   expect(blink&&talk&&brow).toBe(true);
   expect(collar.position.equals(rest)).toBe(true);expect(collar.rotation.equals(restRot)).toBe(true);
   perf.reset();
   expect(a.eyes.every(o=>o.scale.y===1)).toBe(true);
   expect(a.mouth.scale.y).toBe(1);expect(a.mouth.scale.x).toBe(1);
   expect(a.head.rotation.x).toBe(0);expect(a.head.rotation.y).toBe(0);
  }finally{dispose(a.root);}
 });
 it.skipIf(!threeOk)('uses the existing W10 batch and retains per-part transforms',async()=>{
  const {THREE,FACE_ART,npcFaceParts,batchRig}=await load();
  const a=npcFaceParts(FACE_ART[0]!);
  const root=new THREE.Group();root.add(a.root);
  const b=batchRig(root);
  try{
   expect(b).toBeTruthy();expect(b!.meshes).toHaveLength(1);expect(b!.parts).toHaveLength(7);
   const eye=a.eyes[0]!,sk=b!.meshes[0]!;
   const before=eye.matrixWorld.clone();
   eye.scale.y=.2;root.updateMatrixWorld(true);sk.skeleton.update();
   const i=b!.parts.findIndex(p=>p.mesh===eye);expect(i).toBeGreaterThanOrEqual(0);
   const actual=new THREE.Matrix4().fromArray(sk.skeleton.boneMatrices!,i*16);
   expect(actual.equals(before)).toBe(false);
   expect(actual.elements.every((v,i)=>Math.abs(v-eye.matrixWorld.elements[i]!)<1e-6)).toBe(true);
  }finally{b?.dispose();dispose(a.root);}
 });
});
