import './source-hooks.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {createHeroAdult,disposeRig}=await import('./client/src/actors/hero-adult.ts');
const {defaultHeroLook}=await import('./shared/hero-look.ts');
const {attachHeroArt,syncHeroArt,releaseHeroArt}=await import('./client/src/actors/hero-art-live.ts');
const {setArtLite}=await import('./client/src/actors/art-lite.ts');
globalThis.location={search:'?heroart=1'};
const rows=[];
for(const [name,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long'}]])for(const lite of [false,true])for(const gloves of ['leather_gloves','work_gloves']){
 setArtLite(lite);const look={...defaultHeroLook(),...delta},r=attachHeroArt(createHeroAdult(look),look);r.wearGear({hands:gloves});
 for(const state of ['empty','held']){
  r.holdTool(state==='held'?'axe':null);r.holdOffhand(state==='held'?'lantern':null);r.setAnim('idle');for(let i=0;i<120;i++){r.update(1/60);syncHeroArt(r,1/60)}r.root.updateMatrixWorld(true);
  for(const side of ['l','r']){
   const socket=r.root.getObjectByName('gear-glove-'+side),wrist=socket.parent,hand=wrist.getObjectByName('art-hero-hand');assert.ok(hand?.isSkinnedMesh&&socket.children.length===1);
   const inv=wrist.matrixWorld.clone().invert();const out=[];const sample=(mesh,label)=>{const geo=mesh.geometry,pt=mesh.position.clone(),pos=[];for(let i=0;i<geo.attributes.position.count;i++){mesh.getVertexPosition(i,pt);pt.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);pos.push(pt.x,pt.y,pt.z)}const indices=geo.index?Array.from(geo.index.array):Array.from({length:pos.length/3},(_,i)=>i);assert.ok(pos.every(Number.isFinite));assert.ok(indices.length%3===0);out.push({label,positions:pos,indices})};
   assert.equal(hand.visible,true);sample(hand,'skin');socket.traverse(o=>{if(o.isMesh&&o.visible)sample(o,'glove')});assert.ok(out.length>1);rows.push({name,lite,gloves,state,side,meshes:out});
  }
 }
 releaseHeroArt(r);disposeRig(r);
}
assert.equal(rows.length,48);fs.writeFileSync(process.argv[2]??'glove-geometry.json',JSON.stringify(rows));console.log('geometry cases',rows.length,'vertices',rows.reduce((n,r)=>n+r.meshes.reduce((k,m)=>k+m.positions.length/3,0),0));
