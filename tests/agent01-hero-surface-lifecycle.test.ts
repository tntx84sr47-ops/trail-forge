import {existsSync} from 'node:fs';
import {describe,expect,it} from 'vitest';
import {defaultHeroLook,SKIN_TONES,type TopStyle,type BottomStyle} from '../shared/hero-look.ts';

// Match the repository's optional client dependency; this lane's CI always installs it.
const haveThree=existsSync(new URL('../client/node_modules/three/package.json',import.meta.url));
describe.skipIf(!haveThree)('Agent01 actual weighted surface lifecycle',()=>{
 for(const [top,bottom,skin] of [
  ['tee','shorts',0],['vest','shorts',7],['long','jeans',3],['tee','cargo',4],
 ] as [TopStyle,BottomStyle,number][]){
  it(top+'/'+bottom+'/'+skin+' preserves original index and restores all authored data',async()=>{
   const THREE=await import('three');
   const {HeroWeightedLimb}=await import('../client/src/render/gfx/hero-fullbody-binding.ts');
   const {installLiveSkinMaterials}=await import('../client/src/actors/hero-live-surface.ts');
   const look={...defaultHeroLook(),top,bottom,skin};
   const root=new THREE.Group();
   const sculpt={skin:SKIN_TONES[skin]!,hair:look.hairColor,top:look.topColor,bottom:look.bottomColor,build:.5,female:false,age:'young' as const,
    sleeve:top==='tee'?'short' as const:top==='vest'?'none' as const:'long' as const,
    trousers:bottom==='shorts'?'short' as const:'long' as const};
   const limbs=(['arm','arm','leg','leg'] as const).map(kind=>new HeroWeightedLimb(kind,sculpt,new THREE.Object3D(),'near'));
   const rows=limbs.map(l=>{
    const mesh:import('three').SkinnedMesh=l.mesh;
    root.add(mesh);
    const g=mesh.geometry,index=g.index!,color=g.getAttribute('color');
    const attributes=['position','normal','uv','skinIndex','skinWeight'].map(name=>({name,ref:g.getAttribute(name),bytes:Array.from(g.getAttribute(name).array)}));
    return {mesh,g,index,indexArray:index.array,indexBytes:Array.from(index.array),color,colors:Array.from(color.array),material:mesh.material,attributes,skeleton:mesh.skeleton};
   });
   try{
    for(let cycle=0;cycle<3;cycle++){
     const mount=installLiveSkinMaterials(root,look);
     const expected=(top==='long'?0:2)+(bottom==='shorts'?2:0);
     const released={count:0};
     try{
      expect(mount.meshes).toBe(expected);
      let count=0;
      for(const r of rows){
       expect(r.g.index).toBe(r.index);
       expect(r.index.array).toBe(r.indexArray);
       expect(r.g.getAttribute('color')).toBe(r.color);
       expect(r.mesh.skeleton).toBe(r.skeleton);
       for(const a of r.attributes){expect(r.g.getAttribute(a.name)).toBe(a.ref);expect(Array.from(a.ref.array)).toEqual(a.bytes);}
       if(Array.isArray(r.mesh.material)){
        count++;
        expect(r.mesh.material[0]).toBe(r.material);
        r.mesh.material[1]!.addEventListener('dispose',()=>released.count++);
        expect(r.g.groups.reduce((n,g)=>n+g.count,0)).toBe(r.index.count);
        expect(r.g.groups.some(g=>g.materialIndex===1)).toBe(true);
       }
      }
      expect(count).toBe(expected);
     }finally{mount.dispose();}
     mount.dispose(); // idempotent, no double disposal
     expect(released.count).toBe(expected);
     for(const r of rows){
      expect(r.mesh.material).toBe(r.material);
      expect(r.g.index).toBe(r.index);
      expect(r.index.array).toBe(r.indexArray);
      expect(Array.from(r.index.array)).toEqual(r.indexBytes);
      expect(Array.from(r.color.array)).toEqual(r.colors);
      expect(r.g.groups).toHaveLength(0);
     }
    }
   }finally{for(const l of limbs)l.dispose();}
  });
 }
});
