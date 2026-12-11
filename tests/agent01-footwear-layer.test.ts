import {existsSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
import {defaultHeroLook} from '../shared/hero-look.ts';
const haveThree=existsSync(new URL('../client/node_modules/three/package.json',import.meta.url));
describe.skipIf(!haveThree)('Agent01 footwear visual ownership on actual adult gear sockets',()=>{
 for(const id of ['trail_boots','waxed_boots'])for(const grade of [0,4]){
  it(id+' grade '+grade+' restores base after unequip',async()=>{
   const T=await import('three');
   const {createHeroAdult,disposeRig}=await import('../client/src/actors/hero-adult.ts');
   const {syncFootwearLayer}=await import('../client/src/actors/hero-footwear-layer.ts');
   const rig=createHeroAdult(defaultHeroLook());
   const sockets=['gear-boot-l','gear-boot-r'].map(n=>rig.root.getObjectByName(n)!);
   const bases=sockets.map(s=>[new T.Mesh(new T.BoxGeometry(.1,.1,.1),new T.MeshStandardMaterial()),new T.Mesh(new T.BoxGeometry(.1,.02,.1),new T.MeshStandardMaterial())].map(m=>{s.parent!.add(m);return m;}));
   const sync=()=>sockets.map((s,i)=>syncFootwearLayer(s,bases[i]!));
   try{
    rig.wearGear?.({});expect(sync()).toEqual([false,false]);
    expect(bases.flat().every(m=>m.visible)).toBe(true);
    rig.wearGear?.({feet:id},{feet:grade});expect(sync()).toEqual([true,true]);
    expect(bases.flat().every(m=>!m.visible)).toBe(true);
    for(const socket of sockets)expect(socket.getObjectByName('gear:'+id)).toBeDefined();
    const saved=sockets.map(s=>s.children[0]);
    rig.root.visible=false;expect(sync()).toEqual([true,true]);
    expect(sockets.map(s=>s.children[0])).toEqual(saved);
    rig.root.visible=true;
    sockets[0]!.visible=false;expect(sync()).toEqual([false,true]);sockets[0]!.visible=true;
    expect(sync()).toEqual([true,true]);
    rig.wearGear?.({});expect(sync()).toEqual([false,false]);
    expect(bases.flat().every(m=>m.visible)).toBe(true);
   }finally{rig.wearGear?.({});for(const m of bases.flat()){m.removeFromParent();m.geometry.dispose();m.material.dispose();}disposeRig(rig);}
  });
 }
});
