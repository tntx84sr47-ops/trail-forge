import { describe,it,expect,vi } from 'vitest';
import { existsSync } from 'node:fs';
import { residentShape,residentPostureAllowed } from '../client/src/actors/npc-proportion';
import type { NpcState } from '../shared/types';
describe('agent07 resident stature',()=>{
  it('preserves age classes, bounded stride and neutral-only posture',()=>{
    const scales=new Set<number>();
    for(const [role,base,stride] of [['migrant',1,2.8],['elder',.92,2.8],['child',.62,3.6]] as const){
      expect(residentShape({role})).toEqual({scale:base,stride,pitch:0,roll:0,headPitch:0});
      for(const gender of ['f','m'])for(let i=0;i<200;i++){
        const n={id:'person-'+i,role,gender},a=residentShape(n);
        expect(a).toEqual(residentShape(n));
        expect(a.scale/base).toBeGreaterThanOrEqual(.915);
        expect(a.scale/base).toBeLessThanOrEqual(1.085);
        expect(a.scale*a.stride).toBeCloseTo(base*stride,10);
        expect(Math.abs(a.pitch)).toBeLessThanOrEqual(.04);
        expect(Math.abs(a.roll)).toBeLessThanOrEqual(.022);
        if(role==='migrant')scales.add(a.scale);
      }
    }
    expect(scales.size).toBeGreaterThan(100);
    for(const clip of ['idle','walk','sit','sleep','talk','work','carry','fight']){
      expect(residentPostureAllowed(clip,false)).toBe(['idle','walk'].includes(clip));
      expect(residentPostureAllowed(clip,true)).toBe(false);
    }
  });
  it.skipIf(!existsSync('client/node_modules/three/package.json'))('keeps rest silhouette height identical in full-size source and flattened far LOD',async()=>{
    const THREE=await import('three');
    const {createVillager,syncFarVillagers}=await import('../client/src/actors/npc-look');
    vi.stubGlobal('location',{search:''});
    try{
      const heights:number[]=[];
      for(const [role,profession,gender] of [['migrant','farmer','f'],['migrant','farmer','m'],['elder','elder','f'],['child','child','m']] as const)for(let i=0;i<3;i++){
        const n={id:'lineup-'+i+'-'+role+'-'+gender,role,profession,gender,palette:1,mood:'idle',taskKind:'idle',anim:'idle',cargo:null,x:12,y:0,z:0,yaw:0} as NpcState;
        const source=createVillager(n,true),shape=residentShape(n);
        expect(source.children[0]!.scale.x).toBe(shape.scale);
        expect(source.children[0]!.scale.y).toBe(shape.scale);
        const bounds=new THREE.Box3().setFromObject(source,true);
        const group=new THREE.Group();
        syncFarVillagers(group,[n],new Set(),0,0,1/60,0);
        expect(group.children).toHaveLength(1);
        const far=group.children[0]!;
        const flat=new THREE.Box3().setFromObject(far,true);
        expect(flat.max.y-flat.min.y).toBeCloseTo(bounds.max.y-bounds.min.y,5);
        heights.push(flat.max.y-flat.min.y);
        syncFarVillagers(group,[],new Set(),0,0,1/60,0);
        source.traverse((o:any)=>o.geometry?.dispose());
        for(const m of source.userData.npcOwnedMaterials??[])m.dispose();
      }
      console.log('AGENT07_STATURE',JSON.stringify({heights}));
      expect(new Set(heights.map(x=>x.toFixed(4))).size).toBeGreaterThan(8);
    }finally{vi.unstubAllGlobals();}
  });
});
