import {test,expect} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {launch} from './helpers/touch';
/* eslint-disable @typescript-eslint/no-explicit-any */
test('Agent01 actual authored face: eyelid and lash morphs follow same blink through actual Three geometry',async()=>{
 test.setTimeout(240000);
 const {browser,page}=await launch({width:956,height:440},'?jac=0&gpu=1&heroart=1&herohead=authored&heroeyes=optics&heroneck=bridge');
 try{
  // Import the exact live renderer module in the Vite app, not a mock face.
  // Keep this fixture detached from gameplay; test its actual morph vertices.
  const receipt=await page.evaluate(async()=>{
   const mod=await import('/src/render/gfx/hero-authored-head.ts' as string);
   const rows:any[]=[];
   for(const hz of [15,30,60,120]){
    const root=mod.createAuthoredHeroHead('#b58a68','#39291e',25,true);
    try{
     const head=root.getObjectByName('authored-head'),lashes=root.getObjectByName('hero-authored-lashes');
     const h= head.morphTargetDictionary,l=lashes.morphTargetDictionary;
     const left=h['eye-left-closure'],right=h['eye-right-closure'];
     const weights=()=>[head.morphTargetInfluences[left],head.morphTargetInfluences[right],lashes.morphTargetInfluences[l.left],lashes.morphTargetInfluences[l.right]];
     // Select real high-displacement vertices once, using the authored targets.
     const probe=(mesh:any,index:number)=>{
      const p=mesh.geometry.getAttribute('position'),delta=mesh.geometry.morphAttributes.position[index];
      let max=0,chosen=-1;
      for(let i=0;i<delta.count;i++){const d=Math.hypot(delta.getX(i),delta.getY(i),delta.getZ(i));if(d>max){max=d;chosen=i;}}
      if(chosen<0||max<=0)throw Error('empty morph');
      const rest=mesh.position.clone().fromBufferAttribute(p,chosen);
      const v=rest.clone(),expected=rest.clone(),d=rest.clone();
      return ()=>{
       mesh.getVertexPosition(chosen,v);
       expected.copy(rest);
       for(let j=0;j<mesh.geometry.morphAttributes.position.length;j++){
        d.fromBufferAttribute(mesh.geometry.morphAttributes.position[j],chosen);
        expected.addScaledVector(d,mesh.morphTargetInfluences[j]);
       }
       return {displacement:v.distanceTo(rest),error:v.distanceTo(expected)};
      };
     };
     const headProbes=[probe(head,left),probe(head,right)],lashProbes=[probe(lashes,l.left),probe(lashes,l.right)];
     mod.blinkAuthoredHero(root);
     let peak=0,mismatch=0,headDelta=0,lashDelta=0,asymmetry=0,vertexError=0;
     const curve=[];
     for(let i=0;i<Math.ceil(hz*.4);i++){
      mod.updateAuthoredHeroFace(root,1/hz,'quiet',0);
      const w=weights();peak=Math.max(peak,w[0],w[1]);mismatch=Math.max(mismatch,Math.abs(w[0]-w[2]),Math.abs(w[1]-w[3]));
      asymmetry=Math.max(asymmetry,Math.abs(w[0]-w[1]));
      for(const p of headProbes){const r=p();headDelta=Math.max(headDelta,r.displacement);vertexError=Math.max(vertexError,r.error);}
      for(const p of lashProbes){const r=p();lashDelta=Math.max(lashDelta,r.displacement);vertexError=Math.max(vertexError,r.error);}
      curve.push({t:(i+1)/hz,w});
     }
     const end=weights();
     const lashRestError=Math.max(...lashProbes.map(p=>p().displacement));
     rows.push({hz,peak,mismatch,headDelta,lashDelta,asymmetry,vertexError,lashRestError,end,curve,metrics:mod.heroLiveEyeMetrics(root)});
    }finally{mod.disposeAuthoredHeroHead(root);}
   }
   return rows;
  });
  writeFileSync('test-results/agent01-face-blink-receipt.json',JSON.stringify(receipt,null,2));
  for(const r of receipt){
   expect(r.peak,'blink closure '+r.hz).toBeGreaterThan(.85);
   expect(r.mismatch).toBeLessThan(1e-9);
   expect(r.headDelta).toBeGreaterThan(.001);
   expect(r.lashDelta).toBeGreaterThan(.001);
   expect(r.asymmetry).toBeGreaterThan(.005);
   expect(r.end).toEqual([0,0,0,0]);
   expect(r.vertexError).toBeLessThan(1e-7);
   expect(r.lashRestError).toBeLessThan(1e-8);
   expect(r.metrics.targetError).toBeLessThan(1e-6);
  }
 }finally{await browser.close();}
});
