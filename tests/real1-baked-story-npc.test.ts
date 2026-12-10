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
