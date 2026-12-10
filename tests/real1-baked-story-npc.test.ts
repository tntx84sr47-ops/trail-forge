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
  it.skipIf(!threeOk)('actual resident_fisher, elder and child rigs have a grounded baked bound',async()=>{
    const THREE=await import('three');
    const {bakeNpc}=await import('../client/src/story/bake.ts');
    const {createStoryNpc}=await import('../client/src/mobs/npc-view.ts');
    const {setAnimationGround,animationGround}=await import('../client/src/actors/grounding.ts');
    const prior=animationGround();
    const cam=new THREE.PerspectiveCamera();
    setAnimationGround(undefined);
    try{
      for(const id of ['resident_fisher','elder_lakeside','resident_child_girl','resident_child_boy']){
        const npc=createStoryNpc(id)!;
        const scale=npc.group.scale.y;
        const baked=bakeNpc(npc,cam);
        if(!baked){npc.dispose();throw Error('bake failed: '+id);}
        try{
          expect(baked.group.scale.y).toBeCloseTo(scale,6);
          baked.group.position.y=7;
          for(let i=0;i<10;i++){
            baked.update(1/60,cam);
            const b=new THREE.Box3().setFromObject(baked.group);
            expect(b.min.y).toBeCloseTo(7,5);
            expect(b.max.y).toBeGreaterThan(7.5);
          }
        }finally{baked.dispose();}
      }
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
