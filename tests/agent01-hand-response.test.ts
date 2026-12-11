import {existsSync} from 'node:fs';
import {describe,it,expect} from 'vitest';
const haveThree=existsSync(new URL('../client/node_modules/three/package.json',import.meta.url));
describe.skipIf(!haveThree)('Agent01 articulated finger response on actual skeleton',()=>{
 for(const detail of ['near','mid'] as const)for(const hz of [15,30,60,120])for(const side of [-1,1] as const){
  it(detail+' '+hz+'Hz side '+side,async()=>{
   const {HeroArticulatedHand}=await import('../client/src/render/gfx/hero-articulated-hand.ts');
   const hand=new HeroArticulatedHand('#b58a68',side,detail);
   const bones=hand.mesh.skeleton.bones.slice(1);
   const pose=()=>bones.map(b=>b.rotation.x);
   const diff=(a:number[],b:number[])=>Math.max(...a.map((v,i)=>Math.abs(v-b[i]!)));
   try{
    hand.update(1/hz,0,0);const rest=pose();
    let prior=rest;let stagger=0;let maxStep=0;
    for(let i=0;i<hz;i++){
     hand.update(1/hz,.54,0);const p=pose();
     for(let j=0;j<p.length;j++)expect(p[j]!).toBeLessThanOrEqual(prior[j]!+1e-12);
     maxStep=Math.max(maxStep,diff(p,prior));
     stagger=Math.max(stagger,Math.abs((rest[0]!-p[0]!)-(rest[9]!-p[9]!)));
     prior=p;
    }
    expect(stagger).toBeGreaterThan(.015);
    expect(maxStep).toBeLessThan(.55);
    for(let i=0;i<bones.length;i++){
     const thumb=i>=12,j=i%3,amplitude=j===0?(thumb?.43:1):j===1?(thumb?.48:1.13):(thumb?.30:.72);
     expect(Math.abs(prior[i]!-(rest[i]!-.54*amplitude))).toBeLessThan(1e-5);
    }
    for(let i=0;i<hz;i++){
     hand.update(1/hz,0,0);const p=pose();
     for(let j=0;j<p.length;j++)expect(p[j]!).toBeGreaterThanOrEqual(prior[j]!-1e-12);
     prior=p;
    }
    expect(diff(prior,rest)).toBeLessThan(1e-5);
    hand.update(1/hz,0,3.4);const walk=pose();
    expect(rest[0]!-walk[0]!).toBeGreaterThan(0);
    expect(rest[0]!-walk[0]!).toBeLessThan(.09);
    const snapshot=pose();hand.update(NaN,NaN,Infinity);expect(pose()).toEqual(snapshot);
    hand.update(1/hz,NaN,Infinity);expect(pose().every(Number.isFinite)).toBe(true);
   }finally{hand.dispose();}
  });
 }
});
