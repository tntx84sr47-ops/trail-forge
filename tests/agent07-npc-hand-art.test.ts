import {describe,it,expect} from 'vitest';
import {existsSync} from 'node:fs';
import type {NpcState} from '../shared/types';
describe('agent07 villager hands',()=>{
  it.skipIf(!existsSync('client/node_modules/three/package.json'))('retains the exact old palm mesh and adds five tapered digit surfaces',async()=>{
    const THREE=await import('three');
    const {npcHandGeometry,NPC_DIGITS,NPC_PALM_RADII}=await import('../client/src/actors/npc-hand-art');
    expect(NPC_DIGITS).toHaveLength(5);
    const palm=new THREE.SphereGeometry(.052,9,7);palm.scale(.8,1.1,.95);
    const original=palm.getAttribute('position');
    for(const side of [-1,1] as const){
      const g=npcHandGeometry(side),p=g.getAttribute('position'),idx=g.index!;
      expect(p.count).toBe(original.count+5*7*9);
      expect(idx.count/3).toBe(palm.index!.count/3+5*6*8*2);
      for(let i=0;i<original.count;i++){
        expect(p.getX(i)).toBe(original.getX(i));expect(p.getY(i)).toBe(original.getY(i));expect(p.getZ(i)).toBe(original.getZ(i));
      }
      for(let digit=0;digit<5;digit++){
        const start=original.count+digit*63;
        const root=new THREE.Vector3().fromBufferAttribute(p,start);
        expect(Math.hypot(root.x/NPC_PALM_RADII[0],root.y/NPC_PALM_RADII[1],root.z/NPC_PALM_RADII[2])).toBeLessThan(1);
        const tip=new THREE.Vector3().fromBufferAttribute(p,start+54);
        expect(tip.y).toBeLessThan(root.y);
        for(let i=0;i<9;i++)expect(tip.distanceTo(new THREE.Vector3().fromBufferAttribute(p,start+54+i))).toBeLessThan(1e-7);
      }
      expect(Array.from(p.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(g.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
      expect(g.boundingBox!.min.y).toBeLessThan(-.08);g.dispose();
    }
    palm.dispose();
  });
  it.skipIf(!existsSync('client/node_modules/three/package.json'))('keeps both live hand centers and single mesh per hand in the rest rig',async()=>{
    const {createVillager,disposeVillager}=await import('../client/src/actors/npc-look');
    const n={id:'hand-test',role:'migrant',profession:'farmer',gender:'f',palette:1,taskKind:'idle'} as NpcState;
    const rig=createVillager(n,true),j=rig.userData.midJoints;
    try{
      for(const arm of [j.armL,j.armR]){
        const hands=arm.elbow.children.filter((o:any)=>o.userData.npcHand);
        expect(hands).toHaveLength(1);
        expect(hands[0].position.distanceTo(arm.handCenter.position)).toBeLessThan(1e-12);
        expect(hands[0].scale.toArray()).toEqual([1,1,1]);
      }
    }finally{disposeVillager(rig);}
  });
});
