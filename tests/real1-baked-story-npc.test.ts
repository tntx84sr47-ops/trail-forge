import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import path from 'node:path';

const threeOk = existsSync(path.resolve('client/node_modules/three/package.json'));
async function fixture(scale = .66, name = 'resident_child_girl') {
  const THREE = await import('three');
  const { bakeNpc } = await import('../client/src/story/bake.ts');
  const root = new THREE.Group();
  root.name = name;
  root.scale.setScalar(scale);
  const mat = new THREE.MeshStandardMaterial();
  const mat2 = new THREE.MeshStandardMaterial();
  const boot = new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.3),mat);
  boot.position.y=.3; // local sole +.2
  const body = new THREE.Mesh(new THREE.BoxGeometry(.4,1,.4),mat2);
  body.position.y=1;
  root.add(boot,body);
  const dispose = () => { boot.geometry.dispose();body.geometry.dispose();mat.dispose();mat2.dispose(); };
  const camera = new THREE.PerspectiveCamera();
  const v = { group:root, rig:{ setAnim(){},update(){} },dispose };
  return {THREE,bakeNpc,root,v,boot,body,camera};
}

describe('REAL-1 baked story NPC contact (requires client Three)',()=>{
  it.skipIf(!threeOk)('preserves child scale and one contact plane across material buckets and breathing',async()=>{
    const {THREE,bakeNpc,root,v,boot,body,camera}=await fixture();
    const original=new THREE.Box3().setFromObject(root);
    const baked=bakeNpc(v,camera)!;
    expect(baked).toBeTruthy();
    try{
      expect(baked.group.scale.x).toBeCloseTo(.66,6);
      expect(baked.group.scale.y).toBeCloseTo(.66,6);
      const bounds=new THREE.Box3().setFromObject(baked.group);
      expect(bounds.min.y).toBeCloseTo(0,6);
      expect(bounds.max.y).toBeCloseTo(original.max.y-original.min.y,6);
      expect(baked.group.children).toHaveLength(2);
      expect(boot.position.y).toBe(.3);
      expect(body.position.y).toBe(1);
      for(const h of [-6,0,18]){
        baked.group.position.set(11,h,-7);
        for(let i=0;i<60;i++){
          baked.update(1/60,camera);
          expect(new THREE.Box3().setFromObject(baked.group).min.y).toBeCloseTo(h,5);
          expect(baked.group.scale.y).toBeGreaterThanOrEqual(.66*.9919);
          expect(baked.group.scale.y).toBeLessThanOrEqual(.66*1.0081);
        }
      }
    }finally{baked.dispose();}
  });
  it.skipIf(!threeOk)('preserves authored spectral offset instead of grounding it',async()=>{
    const {THREE,bakeNpc,v,camera}=await fixture(1,'keeper_iva');
    const baked=bakeNpc(v,camera)!;
    try{expect(new THREE.Box3().setFromObject(baked.group).min.y).toBeCloseTo(.2,6);}
    finally{baked.dispose();}
  });
  it.skipIf(!threeOk)('all 19 actual NPC profiles and both live shore variants preserve scale and intended contact',async()=>{
    const THREE=await import('three');
    const {bakeNpc}=await import('../client/src/story/bake.ts');
    const {createStoryNpc}=await import('../client/src/mobs/npc-view.ts');
    const {NPC_IDS}=await import('../client/src/mobs/npc-profiles.ts');
    const {setAnimationGround,animationGround}=await import('../client/src/actors/grounding.ts');
    const prior=animationGround();
    const cam=new THREE.PerspectiveCamera();cam.position.set(0,1.6,4);
    const fixtures: {id:string;label:string;overrides?:Parameters<typeof createStoryNpc>[1]}[]=[
      ...NPC_IDS.map(id=>({id,label:id})),
      {id:'resident_fisher',label:'story_marta',overrides:{gender:'female',hairStyle:'bun'}},
      {id:'resident_fisher',label:'story_iva_shore',overrides:{gender:'female',hairStyle:'long',topColor:'#a8604f'}},
    ];
    let queryCount=0;
    const ground={heightAt(){queryCount++;return 25;},focus:{x:1000,z:1000},interest(){queryCount++;return {x:1000,y:50,z:1000};}};
    setAnimationGround(ground);
    try{
      expect(fixtures).toHaveLength(21);
      for(const fixture of fixtures){
        const npc=createStoryNpc(fixture.id,fixture.overrides)!;
        const scale=npc.group.scale.y;
        const baked=bakeNpc(npc,cam);
        if(!baked){npc.dispose();throw Error('bake failed: '+fixture.label);}
        try{
          expect(animationGround()).toBe(ground);
          expect(baked.group.scale.x).toBe(scale);
          expect(baked.group.children.length).toBeGreaterThanOrEqual(1);
          expect(baked.group.children.length).toBeLessThanOrEqual(2);
          for(const floor of [-6,7,18]){
            baked.group.position.set(11,floor,-7);baked.group.rotation.y=.8;
            for(let i=0;i<60;i++){
              baked.update(1/60,cam);
              baked.group.updateWorldMatrix(true,true);
              const b=new THREE.Box3().setFromObject(baked.group,true);
              const height=b.max.y-b.min.y,gap=b.min.y-floor;
              expect(Number.isFinite(height)&&height>.5,fixture.label).toBe(true);
              if(fixture.id==='keeper_iva'){
                expect(gap,fixture.label).toBeGreaterThan(.005);
                expect(gap,fixture.label).toBeLessThan(.3);
              }else expect(Math.abs(gap),fixture.label).toBeLessThan(1e-5);
            }
          }
        }finally{baked.dispose();}
      }
      expect(queryCount).toBe(0);
    }finally{setAnimationGround(prior);}
  });
});

describe('REAL-1 static snapshot isolation and safe fallback',()=>{
  it.skipIf(!threeOk)('does not sample an unrelated live ground/focus/interest and restores the same context',async()=>{
    const {THREE,bakeNpc,root,v,camera}=await fixture();
    const {animationGround,setAnimationGround}=await import('../client/src/actors/grounding.ts');
    const previous=animationGround();
    let samples=0, updates=0;
    const live={heightAt(){samples++;return 90;},focus:{x:100,z:100},interest(){samples++;return {x:100,y:90,z:100};}};
    const old=v.rig.update;
    v.rig.update=()=>{
      updates++;
      const ctx=animationGround();
      ctx?.heightAt(0,0);
      ctx?.interest?.(0,0);
      expect(ctx).toBeUndefined();
      old();
    };
    root.position.set(20,7,-30);
    root.rotation.y=.8;
    setAnimationGround(live);
    try{
      const baked=bakeNpc(v,camera)!;
      expect(baked).toBeTruthy();
      try{
        expect(samples).toBe(0);
        expect(updates).toBe(2);
        expect(animationGround()).toBe(live);
        expect(baked.group.position.equals(root.position)).toBe(true);
        expect(baked.group.quaternion.angleTo(root.quaternion)).toBeLessThan(1e-6);
        expect(new THREE.Box3().setFromObject(baked.group).min.y).toBeCloseTo(7,5);
      }finally{baked.dispose();}
    }finally{setAnimationGround(previous);}
  });
  it.skipIf(!threeOk)('restores context and leaves the root attached when an update throws',async()=>{
    const {THREE,bakeNpc,root,v,camera}=await fixture();
    const {animationGround,setAnimationGround}=await import('../client/src/actors/grounding.ts');
    const prior=animationGround();
    const live={heightAt:()=>3};
    const scene=new THREE.Scene();scene.add(root);
    root.position.set(4,7,9);
    v.rig.update=()=>{throw Error('fixture failure');};
    setAnimationGround(live);
    try{
      expect(bakeNpc(v,camera)).toBeNull();
      expect(animationGround()).toBe(live);
      expect(root.parent).toBe(scene);
      expect(root.position.toArray()).toEqual([4,7,9]);
    }finally{setAnimationGround(prior);v.dispose();}
  });
  it.skipIf(!threeOk)('ignores hidden subtrees and does not ground from invisible props',async()=>{
    const {THREE,bakeNpc,root,v,camera}=await fixture();
    const hidden=new THREE.Group();hidden.visible=false;
    const prop=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial());
    prop.position.y=-50;hidden.add(prop);root.add(hidden);
    const baked=bakeNpc(v,camera)!;
    try{
      expect(baked.group.children).toHaveLength(2);
      expect(new THREE.Box3().setFromObject(baked.group).max.y).toBeLessThan(2);
    }finally{baked.dispose();prop.geometry.dispose();prop.material.dispose();}
  });
  it.skipIf(!threeOk)('keeps unsupported multi-material rigs live',async()=>{
    const {THREE,bakeNpc,root,v,camera}=await fixture();
    const scene=new THREE.Scene();scene.add(root);
    const mats=[new THREE.MeshStandardMaterial(),new THREE.MeshStandardMaterial()];
    const prop=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mats);root.add(prop);
    root.position.y=9;
    try{
      expect(bakeNpc(v,camera)).toBeNull();
      expect(root.parent).toBe(scene);
      expect(root.position.y).toBe(9);
    }finally{v.dispose();prop.geometry.dispose();mats.forEach(m=>m.dispose());}
  });
});

/** Real Three geometry acceptance for the existing bake path, not a renderer or physical device test. */
function runReal1BakeMatrix(THREE: typeof import('three'), bakeNpc: typeof import('../client/src/story/bake.ts').bakeNpc, verify: boolean){
  const cam = new THREE.PerspectiveCamera();
  let checks=0, fixtures=0, breathingSteps=0, maxGap=0, maxScaleError=0, maxHeightError=0, scaleFailures=0, contactFailures=0;
  const check=(pass: boolean, message: string)=>{checks++; if(verify&&!pass)throw new Error(message);};
  const bounds=(o: import('three').Object3D)=>{o.updateWorldMatrix(true,true);return new THREE.Box3().setFromObject(o,true);};
  for(const scale of [.66,.94,1,1.07])for(const floor of [-6,0,18])for(const yaw of [0,.8,-2.2]){
    const root=new THREE.Group();
    root.name='resident_fisher';root.scale.setScalar(scale);
    const m1=new THREE.MeshStandardMaterial(),m2=new THREE.MeshStandardMaterial();
    const boot=new THREE.Mesh(new THREE.BoxGeometry(.2,.2,.3),m1);boot.position.y=.3;
    const body=new THREE.Mesh(new THREE.BoxGeometry(.4,1,.4),m2);body.position.y=1;
    const raw=new THREE.BoxGeometry(.12,.15,.17);
    const other=new THREE.Mesh(raw.toNonIndexed(),m2);raw.dispose();
    other.position.set(.15,1.25,.1);other.rotation.z=.4;
    root.add(boot,body,other);
    const source=bounds(root);
    const sourceHeight=source.max.y-source.min.y;
    const originals=[boot.geometry,body.geometry,other.geometry];
    let sourceDisposes=0;
    for(const g of originals)g.addEventListener('dispose',()=>sourceDisposes++);
    const baked=bakeNpc({group:root,rig:{setAnim(){},update(){}},dispose(){for(const g of originals)g.dispose();m1.dispose();m2.dispose();}},cam);
    if(!baked)throw new Error('fixture did not bake');
    try{
      // Same placement order as story-world: build detached, then assign ground position and yaw.
      baked.group.position.set(11,floor,-7);baked.group.rotation.y=yaw;
      const b=bounds(baked.group);
      const scaleError=Math.abs(baked.group.scale.x-scale);
      const gap=Math.abs(b.min.y-floor);
      const heightError=Math.abs((b.max.y-b.min.y)-sourceHeight);
      maxScaleError=Math.max(maxScaleError,scaleError);
      maxHeightError=Math.max(maxHeightError,heightError);
      if(scaleError>1e-5)scaleFailures++;
      if(gap>1e-5)contactFailures++;
      check(scaleError<1e-5,'authored scale');
      check(heightError<1e-5,'relative geometry height');
      check(baked.group.children.length===2,'two material buckets');
      for(let i=0;i<60;i++){
        baked.update(1/60,cam);
        const e=Math.abs(bounds(baked.group).min.y-floor);
        maxGap=Math.max(maxGap,e);
        breathingSteps++;
        check(e<1e-5,'breathing keeps contact plane');
      }
      fixtures++;
      let resultDisposes=0;
      for(const o of baked.group.children)(o as import('three').Mesh).geometry.addEventListener('dispose',()=>resultDisposes++);
      baked.dispose();
      check(resultDisposes===2&&sourceDisposes===3,'owned disposal');
    }catch(e){throw e;}
  }
  return {checks,fixtures,breathingSteps,maxGap,maxScaleError,maxHeightError,scaleFailures,contactFailures};
}

describe('REAL-1 Three r187 baked NPC placement matrix',()=>{
  it.skipIf(!threeOk)('preserves scale and contact through 36 story-world placements and 2160 breathing frames',async()=>{
    const THREE=await import('three');
    const {bakeNpc}=await import('../client/src/story/bake.ts');
    const {animationGround,setAnimationGround}=await import('../client/src/actors/grounding.ts');
    const previous=animationGround();
    try{
      setAnimationGround(undefined);
      const result=runReal1BakeMatrix(THREE,bakeNpc,true);
      expect(result.fixtures).toBe(36);
      expect(result.breathingSteps).toBe(2160);
      expect(result.maxGap).toBeLessThan(1e-5);
    }finally{setAnimationGround(previous);}
  });
});
