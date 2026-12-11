import { describe,it,expect } from 'vitest';
import { existsSync } from 'node:fs';
import type { NpcState } from '../shared/types';
const haveThree=existsSync('client/node_modules/three/package.json');
describe('agent07 local torso variation',()=>{
  it.skipIf(!haveThree)('keeps neckline and pivots fixed and clothes clear on real varied rest rigs',async()=>{
    const THREE=await import('three');
    const {residentTorsoShape,torsoFactor,shapedTunicRadius}=await import('../client/src/actors/npc-torso-shape');
    const {createVillager,disposeVillager}=await import('../client/src/actors/npc-look');
    const {TUNIC_DEPTH}=await import('../client/src/actors/npc-costume-fit');
    expect(residentTorsoShape(undefined,false)).toEqual({chest:1,waist:1,hem:1});
    const variants=new Set<string>();let min=Infinity,samples=0,rigs=0;
    for(const gender of ['m','f'])for(const [role,profession] of [['migrant','farmer'],['migrant','trader'],['migrant','lumberjack'],['elder','elder'],['child','child']] as const)for(let i=0;i<6;i++){
      const n={id:'torso-'+role+'-'+profession+'-'+gender+'-'+i,role,profession,gender,palette:1,taskKind:'idle'} as NpcState;
      const shape=residentTorsoShape(n.id,role==='child');
      expect(shape.chest).toBeGreaterThanOrEqual(.93);expect(shape.chest).toBeLessThanOrEqual(1.07);
      expect(shape.waist).toBeGreaterThanOrEqual(.89);expect(shape.waist).toBeLessThanOrEqual(1.11);
      expect(shape.hem).toBeGreaterThanOrEqual(.94);expect(shape.hem).toBeLessThanOrEqual(1.06);
      expect(torsoFactor(.48,shape)).toBe(1);expect(torsoFactor(.06,shape)).toBeCloseTo(shape.waist,12);
      variants.add(JSON.stringify(shape));
      const rig=createVillager(n,true);rigs++;
      try{
        const joints=rig.userData.midJoints;
        expect(joints.torso.userData.abs).toEqual([0,.9,0]);
        expect(joints.head.userData.abs).toEqual([0,1.5,0]);
        const tunic=joints.torso.children.find((o:any)=>o.userData.npcTunic);
        expect(tunic).toBeTruthy();
        const costume=rig.getObjectByName('npc-costume-base') as THREE.Mesh;
        expect(costume).toBeTruthy();
        const p=costume.geometry.getAttribute('position');expect(p.count%3).toBe(0);
        for(let j=0;j<p.count;j+=3)for(const [a,b,c] of [[1,0,0],[0,1,0],[0,0,1],[1/3,1/3,1/3],[.5,.5,0],[.5,0,.5],[0,.5,.5]]){
          const x=a!*p.getX(j)+b!*p.getX(j+1)+c!*p.getX(j+2),y=a!*p.getY(j)+b!*p.getY(j+1)+c!*p.getY(j+2),z=a!*p.getZ(j)+b!*p.getZ(j+1)+c!*p.getZ(j+2);
          const body=shapedTunicRadius(y,gender==='f',shape);if(body<=0)continue;
          min=Math.min(min,Math.hypot(x,z/TUNIC_DEPTH)-body);samples++;
        }
      }finally{disposeVillager(rig);}
    }
    console.log('AGENT07_TORSO_SHAPE',JSON.stringify({rigs,variants:variants.size,samples,minClearance:min}));
    expect(variants.size).toBe(60);expect(samples).toBeGreaterThan(10000);
    expect(min).toBeGreaterThanOrEqual(-.003);
  });
});
