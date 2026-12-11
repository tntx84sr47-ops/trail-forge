import {existsSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {defaultHeroLook,SKIN_TONES} from '../shared/hero-look.ts';
import {hasVisibleHeldMesh,heroLiveAction} from '../client/src/actors/hero-live-action.mjs';
const haveThree=existsSync(new URL('../client/node_modules/three/package.json',import.meta.url));
describe.skipIf(!haveThree)('Agent01 real hand deformation through existing body binding',()=>{
 for(const detail of ['near','mid'] as const) for(const hz of [15,30,60,120]){
  it(detail+' '+hz+'Hz: independent fingers, release and actual posed vertices',async()=>{
   const T=await import('three');
   const {mountHeroFullBody}=await import('../client/src/render/gfx/hero-fullbody-binding.ts');
   const {createHeroAdult,disposeRig}=await import('../client/src/actors/hero-adult.ts');
   const look=defaultHeroLook(),rig=createHeroAdult(look),root=rig.root;
   const torso=root.getObjectByName('gear-vest')!.parent!;
   const limb=(name:string,leg:boolean)=>{
    const sock=root.getObjectByName(name)!;
    const lower=leg?sock.parent!.parent!:sock.parent!,upper=lower.parent!;
    return {upper,lower,oldUpper:upper.children.filter(x=>x instanceof T.Mesh),oldLower:lower.children.filter(x=>x instanceof T.Mesh)};
   };
   const arms=[limb('gear-glove-l',false),limb('gear-glove-r',false)],legs=[limb('gear-boot-l',true),limb('gear-boot-r',true)];
   const body=mountHeroFullBody({torso,oldTorso:torso.children.filter(x=>x instanceof T.Mesh),arms,legs},
    {skin:SKIN_TONES[look.skin]!,hair:look.hairColor,top:look.topColor,bottom:look.bottomColor,build:look.build,female:false,age:'young'},detail);
   const hands=arms.map(a=>a.lower.getObjectByName('art-hero-hand') as import('three').SkinnedMesh);
   const state=()=>hands.map(h=>h.skeleton.bones.slice(1).map(b=>b.rotation.x));
   const vertices=()=>hands.map(h=>{
    root.updateMatrixWorld(true);h.skeleton.update();
    const p=h.geometry.getAttribute('position');
    const points:number[]=[];
    for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i);h.applyBoneTransform(i,v);points.push(v.x,v.y,v.z);}
    expect(points.every(Number.isFinite)).toBe(true);return points;
   });
   const delta=(a:number[],b:number[])=>Math.max(...a.map((x,i)=>Math.abs(x-b[i]!)));
   const step=(right:boolean,left:boolean,anim='idle',seconds=.75)=>{
    const a=heroLiveAction(anim,0,right,left);
    for(let i=0;i<Math.ceil(hz*seconds);i++)body.update(1/hz,0,0,0,0,a.grip);
   };
   try{
    expect(hands.every(h=>h.isSkinnedMesh&&h.skeleton.bones.length===16)).toBe(true);
    step(false,false);const open=state(),v0=vertices();
    step(true,false);const right=state(),vr=vertices();
    expect(delta(right[0]!,open[0]!)).toBeLessThan(1e-8);
    expect(delta(right[1]!,open[1]!)).toBeGreaterThan(.3);
    expect(delta(vr[0]!,v0[0]!)).toBeLessThan(1e-8);
    expect(delta(vr[1]!,v0[1]!)).toBeGreaterThan(.01);
    step(false,true);const left=state(),vl=vertices();
    expect(delta(left[0]!,open[0]!)).toBeGreaterThan(.3);
    expect(delta(left[1]!,open[1]!)).toBeLessThan(.001);
    expect(delta(vl[0]!,v0[0]!)).toBeGreaterThan(.01);
    expect(delta(vl[1]!,v0[1]!)).toBeLessThan(.001);
    step(true,true,'work');const effort=state();vertices();
    for(let i=0;i<2;i++)expect(delta(effort[i]!,open[i]!)).toBeGreaterThan(.5);
    step(false,false,'idle',1);const released=state();vertices();
    for(let i=0;i<2;i++)expect(delta(released[i]!,open[i]!)).toBeLessThan(.001);
    expect(root.getObjectByName('hero-held-tool')!.parent).toBe(arms[1]!.lower);
    expect(root.getObjectByName('offhand')!.parent).toBe(arms[0]!.lower);
   }finally{body.dispose();disposeRig(rig);}
  });
 }
});

describe.skipIf(!haveThree)('Agent01 held mesh availability on actual tool socket',()=>{
 it('ignores empty or hidden groups and invisible materials, independent of body visibility',async()=>{
  const T=await import('three');
  const {createHeroAdult,disposeRig}=await import('../client/src/actors/hero-adult.ts');
  const rig=createHeroAdult(defaultHeroLook());
  const right=rig.root.getObjectByName('hero-held-tool')!,left=rig.root.getObjectByName('offhand')!;
  const nested=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(.1,.1,.1),new T.MeshStandardMaterial());
  try{
   expect(hasVisibleHeldMesh(right)).toBe(false);expect(hasVisibleHeldMesh(left)).toBe(false);
   right.add(nested);expect(hasVisibleHeldMesh(right)).toBe(false);
   nested.add(mesh);expect(hasVisibleHeldMesh(right)).toBe(true);
   nested.visible=false;expect(hasVisibleHeldMesh(right)).toBe(false);
   nested.visible=true;mesh.visible=false;expect(hasVisibleHeldMesh(right)).toBe(false);
   mesh.visible=true;mesh.material.visible=false;expect(hasVisibleHeldMesh(right)).toBe(false);
   mesh.material.visible=true;right.visible=false;expect(hasVisibleHeldMesh(right)).toBe(false);
   right.visible=true;rig.root.visible=false;expect(hasVisibleHeldMesh(right)).toBe(true);
   rig.root.visible=true;nested.removeFromParent();
   rig.holdTool('axe');expect(hasVisibleHeldMesh(right)).toBe(true);
   expect(heroLiveAction('idle',0,hasVisibleHeldMesh(right),hasVisibleHeldMesh(left)).grip).toEqual({left:0,right:.34});
   rig.holdTool(null);expect(hasVisibleHeldMesh(right)).toBe(false);
   expect(heroLiveAction('idle',0,hasVisibleHeldMesh(right),hasVisibleHeldMesh(left)).grip).toEqual({left:0,right:0});
  }finally{rig.holdTool(null);nested.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();disposeRig(rig);}
 });
});
