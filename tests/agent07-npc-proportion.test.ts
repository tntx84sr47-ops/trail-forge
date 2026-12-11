import { describe,it,expect,vi } from 'vitest';
import { existsSync,readFileSync } from 'node:fs';
import { residentShape,residentPostureAllowed,residentVisualIdentity } from '../client/src/actors/npc-proportion';
import type { NpcState } from '../shared/types';
describe('agent07 resident stature',()=>{
  it('preserves age classes, bounded stride and neutral-only posture',()=>{
    const scales=new Set<number>(),widths=new Set<number>(),depths=new Set<number>();
    for(const [role,base,stride] of [['migrant',1,2.8],['elder',.92,2.8],['child',.62,3.6]] as const){
      expect(residentShape({role})).toEqual({scale:base,width:1,depth:1,stride,pitch:0,roll:0,headPitch:0});
      for(const gender of ['f','m'])for(let i=0;i<200;i++){
        const n={id:'person-'+i,role,gender},a=residentShape(n);
        expect(a).toEqual(residentShape(n));
        expect(a.scale/base).toBeGreaterThanOrEqual(.915);
        expect(a.scale/base).toBeLessThanOrEqual(1.085);
        expect(a.scale*a.stride).toBeCloseTo(base*stride,10);
        expect(Math.abs(a.pitch)).toBeLessThanOrEqual(.04);
        expect(Math.abs(a.roll)).toBeLessThanOrEqual(.022);
        expect(a.width).toBeGreaterThanOrEqual(.88);expect(a.width).toBeLessThanOrEqual(1.12);
        expect(a.depth).toBeGreaterThanOrEqual(.90);expect(a.depth).toBeLessThanOrEqual(1.10);
        if(role==='migrant'){scales.add(a.scale);widths.add(a.width);depths.add(a.depth);}
      }
    }
    expect(scales.size).toBeGreaterThan(100);expect(widths.size).toBeGreaterThan(100);expect(depths.size).toBeGreaterThan(100);
    for(const clip of ['idle','walk','sit','sleep','talk','work','carry','fight']){
      expect(residentPostureAllowed(clip,false)).toBe(['idle','walk'].includes(clip));
      expect(residentPostureAllowed(clip,true)).toBe(false);
    }
  });
  it('keeps the live NPC loop from resetting the authored scale',()=>{
    const src=readFileSync('client/src/actors/fauna.ts','utf8');
    const block=src.slice(src.indexOf('for (const n of nearNpcs)'),src.indexOf('this.updateChips(dt);',src.indexOf('for (const n of nearNpcs)')));
    expect(block).toContain('villagerNeedsRebuild(m,n)');
    expect(block).toContain('disposeVillager(previous)');
    expect(block).not.toContain('scale.setScalar');
    expect(residentVisualIdentity({id:'a',role:'child'})).not.toBe(residentVisualIdentity({id:'a',role:'migrant'}));
  });
  it.skipIf(!existsSync('client/node_modules/three/package.json'))('keeps rest silhouette height identical in full-size source and flattened far LOD',async()=>{
    const THREE=await import('three');
    const {createVillager,syncFarVillagers,villagerNeedsRebuild,disposeVillager}=await import('../client/src/actors/npc-look');
    vi.stubGlobal('location',{search:''});
    try{
      const heights:number[]=[];
      for(const [role,profession,gender] of [['migrant','farmer','f'],['migrant','farmer','m'],['elder','elder','f'],['child','child','m']] as const)for(let i=0;i<3;i++){
        const n={id:'lineup-'+i+'-'+role+'-'+gender,role,profession,gender,palette:1,mood:'idle',taskKind:'idle',anim:'idle',cargo:null,x:12,y:0,z:0,yaw:0} as NpcState;
        const source=createVillager(n,true),shape=residentShape(n);
        expect(source.children[0]!.scale.x).toBe(shape.scale*shape.width);
        expect(source.children[0]!.scale.z).toBe(shape.scale*shape.depth);
        expect(source.children[0]!.scale.y).toBe(shape.scale);
        const bounds=new THREE.Box3().setFromObject(source,true);
        const group=new THREE.Group();
        syncFarVillagers(group,[n],new Set(),0,0,1/60,0);
        expect(group.children).toHaveLength(1);
        const far=group.children[0]!;
        const flat=new THREE.Box3().setFromObject(far,true);
        expect(flat.max.y-flat.min.y).toBeCloseTo(bounds.max.y-bounds.min.y,5);
        expect(flat.max.x-flat.min.x).toBeCloseTo(bounds.max.x-bounds.min.x,5);
        expect(flat.max.z-flat.min.z).toBeCloseTo(bounds.max.z-bounds.min.z,5);
        heights.push(flat.max.y-flat.min.y);
        expect(villagerNeedsRebuild(source,n)).toBe(false);
        expect(villagerNeedsRebuild(source,{...n,taskKind:'trade'})).toBe(false);
        expect(villagerNeedsRebuild(source,{...n,palette:2})).toBe(true);
        expect(villagerNeedsRebuild(source,{...n,role:role==='child'?'migrant':'child'})).toBe(true);
        syncFarVillagers(group,[],new Set(),0,0,1/60,0);
        const owned=source.userData.npcOwnedMaterials as Set<import('three').Material>;
        disposeVillager(source);expect(owned.size).toBe(0);
      }
      console.log('AGENT07_STATURE',JSON.stringify({heights}));
      expect(new Set(heights.map(x=>x.toFixed(4))).size).toBeGreaterThan(8);
    }finally{vi.unstubAllGlobals();}
  });
});
