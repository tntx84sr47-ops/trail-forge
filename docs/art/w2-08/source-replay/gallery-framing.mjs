import './source-hooks.mjs';
import assert from 'node:assert/strict';
const T=await import('three');const {createHeroAdult,disposeRig}=await import('./client/src/actors/hero-adult.ts');const {defaultHeroLook}=await import('./shared/hero-look.ts');const {createHeroStylized,createAdamCompanion}=await import('./client/src/actors/character.ts');const {attachHeroArt,releaseHeroArt,syncHeroArt}=await import('./client/src/actors/hero-art-live.ts');const {setArtLite}=await import('./client/src/actors/art-lite.ts');
// Exactly the world-axis fit proposed for the existing diagnostic gallery. Portrait = top quarter, not a semantic head segmentation.
function framing(o,view,dx,dz,aspect){
 o.updateWorldMatrix(true,true);const points=[],v=o.position.clone();
 o.traverseVisible(m=>{if(!m.isMesh||!m.geometry?.attributes.position)return;for(let i=0;i<m.geometry.attributes.position.count;i++){m.getVertexPosition(i,v);v.applyMatrix4(m.matrixWorld);if(!Number.isFinite(v.x+v.y+v.z))throw Error('nonfinite vertex');points.push([v.x,v.y,v.z]);}});
 if(!points.length)throw Error('empty visible mesh');
 const bounds=p=>{const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const a of p)for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],a[j]);hi[j]=Math.max(hi[j],a[j]);}return {lo,hi};};
 const b=bounds(points),cut=b.hi[1]-(b.hi[1]-b.lo[1])*.25,selected=view==='face'?points.filter(p=>p[1]>=cut):points,region=bounds(selected),at=region.lo.map((v,j)=>(v+region.hi[j])/2),tan=Math.tan(Math.PI/6),fill=.8;
 const corners=[];for(const x of [region.lo[0],region.hi[0]])for(const y of [region.lo[1],region.hi[1]])for(const z of [region.lo[2],region.hi[2]])corners.push([x,y,z]);
 let d=.15;for(const p of corners){const x=p[0]-at[0],y=p[1]-at[1],z=p[2]-at[2];const depth=x*dx+z*dz,side=x*dz-z*dx;d=Math.max(d,depth+Math.max(.2,Math.abs(y)/(tan*fill),Math.abs(side)/(tan*aspect*fill)));}d+=.02;
 return {eye:[at[0]+dx*d,at[1],at[2]+dz*d],at,bodyBounds:b,regionBounds:region,selected};
}
const rows=[];let samples=0;
for(const [tag,q] of [['new','?heroart=1'],['old','?heroart=0'],['default','']])for(const [lookName,delta] of [['default',{}],['female-vest',{gender:'female',top:'vest'}],['long',{top:'long',hairStyle:'bun'}]]){
 globalThis.location={search:q};setArtLite(false);const look={...defaultHeroLook(),...delta};const actors=[['father',attachHeroArt(createHeroAdult(look),look),1.76,.93],['jacqueline',createHeroStylized({face:new T.Texture(),shirt:new T.Texture(),jeans:new T.Texture(),cast:new T.Texture()}),1.66,.95],['adam',createAdamCompanion({face:new T.Texture(),shirt:new T.Texture(),pants:new T.Texture()}),1.5,.88]];
 for(const [name,rig,head,body] of actors){rig.setAnim('idle');for(const [w,h] of [[956,440],[844,390]])for(const view of ['body','face'])for(const [axis,dx,dz] of [['z-plus',0,1],['x-plus',1,0],['z-minus',0,-1]]){
  const r=rig.root,aspect=w/h,camera=new T.PerspectiveCamera(60,aspect,.01,100),s=Math.abs(r.scale.y),height=(view==='body'?body:head)*s,d=(view==='body'?3.5:1.1)*s;
  const place=(eye,at)=>{camera.position.fromArray(eye);camera.lookAt(new T.Vector3(...at));camera.updateMatrixWorld(true);};
  const project=(p)=>{let min=[Infinity,Infinity],max=[-Infinity,-Infinity],outside=0;for(const a of p){let v=new T.Vector3(...a).project(camera);if(Math.abs(v.x)>1||Math.abs(v.y)>1||Math.abs(v.z)>1)outside++;min[0]=Math.min(min[0],v.x);min[1]=Math.min(min[1],v.y);max[0]=Math.max(max[0],v.x);max[1]=Math.max(max[1],v.y);}return {outside,occupancy:(max[1]-min[1])/2,extent:Math.max(...min.map(Math.abs),...max.map(Math.abs))};};
  place([dx*d,height+.03,dz*d],[0,height,0]);rig.update(1/60,camera);if(name==='father')syncHeroArt(rig,1/60);let f=framing(r,view,dx,dz,aspect);const old=project(f.selected);
  place(f.eye,f.at);rig.update(1/60,camera);if(name==='father')syncHeroArt(rig,1/60);f=framing(r,view,dx,dz,aspect);place(f.eye,f.at);const next=project(f.selected);samples+=f.selected.length;
  assert.equal(next.outside,0);assert.ok(next.extent<=.800001);rows.push({tag,lookName,name,w,h,view,axis,old,next,selected:f.selected.length});
 }
 if(name==='father')releaseHeroArt(rig);if(name==='father')disposeRig(rig);
 }
}
const sum={cases:rows.length,samples,oldOutside:rows.filter(r=>r.old.outside).length,newOutside:rows.filter(r=>r.next.outside).length,oldUnder60:rows.filter(r=>r.old.occupancy<.6).length,newUnder60:rows.filter(r=>r.next.occupancy<.6).length,byView:Object.fromEntries(['body','face'].map(view=>{const r=rows.filter(x=>x.view===view);return [view,{old:[Math.min(...r.map(x=>x.old.occupancy)),Math.max(...r.map(x=>x.old.occupancy))],next:[Math.min(...r.map(x=>x.next.occupancy)),Math.max(...r.map(x=>x.next.occupancy))],oldOutside:r.filter(x=>x.old.outside).length,nextOutside:r.filter(x=>x.next.outside).length}]}))};console.log(JSON.stringify({sum,rows},null,2));
