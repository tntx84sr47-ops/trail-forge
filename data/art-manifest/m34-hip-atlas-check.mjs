/** Reproducible CPU atlas sampling audit. Bilinear only; no anisotropy/GPU claim.
 * node data/art-manifest/m34-hip-atlas-check.mjs
 */
import assert from 'node:assert/strict';
import {buildHybridHipRoof} from './m34-hip-hybrid.mjs';
import {bakeHipReviewProfile} from './m34-hip-review-profiles.mjs';
import {packHipAtlas,atlasHipMesh} from './m34-hip-atlas.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
export function sampleHipMap(map,key,u,v){
 const n=map.size,x=clamp(u*n-.5,0,n-1),y=clamp(v*n-.5,0,n-1),a=Math.floor(x),b=Math.floor(y),c=Math.min(n-1,a+1),d=Math.min(n-1,b+1),fx=x-a,fy=y-b;
 const ix=[(b*n+a)*4,(b*n+c)*4,(d*n+a)*4,(d*n+c)*4],w=[(1-fx)*(1-fy),fx*(1-fy),(1-fx)*fy,fx*fy];
 return [0,1,2].map(j=>ix.reduce((s,p,i)=>s+w[i]*(key==='albedo'?lin(map[key][p+j]):key==='normal'?map[key][p+j]/127.5-1:map[key][p+j]/255),0));
}
export function auditHipAtlas(){
 let checks=0;const ck=(v,m)=>{assert.ok(v,m);checks++},model=buildHybridHipRoof(),rows=[];
 for(const cell of [128,256,512]){
  const chains=model.faces.map(f=>bakeHipReviewProfile(model,f.index,cell,'smooth').levels),atlas=packHipAtlas(chains),mesh=atlasHipMesh(model,atlas),g=mesh.groups.find(g=>g.material==='slate_atlas');
  ck(mesh.groups.length===2,'two material groups');ck(mesh.triangles===model.triangles,'triangle count');ck(mesh.groups.reduce((s,g)=>s+g.position.length/9,0)===model.triangles,'actual triangles');
  ck(mesh.groups.find(g=>g.material==='slate')===model.groups.find(g=>g.material==='slate'),'original slate group retained');
  let cursor=0;
  for(const q of model.groups.filter(g=>g.material.startsWith('slate_face_'))){
   const face=Number(q.material.split('_').at(-1)),rect=atlas.rects[face];
   for(const key of ['position','normal','triangleTiles','triangleFaces']){
    const offset=cursor*(key==='position'||key==='normal'?3:1/3);
    ck(q[key].every((v,i)=>v===g[key][offset+i]),'unchanged '+key);
   }
   for(let i=0;i<q.uv.length;i+=2){ck(Math.abs(g.uv[cursor*2+i]-(rect.u0+q.uv[i]*rect.scale))<1e-12,'U remap');ck(Math.abs(g.uv[cursor*2+i+1]-(rect.v0+q.uv[i+1]*rect.scale))<1e-12,'V remap');}
   cursor+=q.position.length/3;
  }
  let color=0,orm=0,angle=0,maxAngle=0,count=0,maxNormal=0,guard=0;
  for(const [l,m] of atlas.levels.entries()){
   const n=m.size/2,pad=n/32,inner=n-2*pad;
   for(let face=0;face<4;face++){
    const ox=face%2*n,oy=Math.floor(face/2)*n;
    // Every gutter pixel must copy its nearest interior texel exactly.
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
     if(x>=pad&&x<pad+inner&&y>=pad&&y<pad+inner)continue;
     const k=((oy+y)*m.size+ox+x)*4,p=((oy+clamp(y,pad,pad+inner-1))*m.size+ox+clamp(x,pad,pad+inner-1))*4;
     for(const key of ['albedo','normal','orm'])ck(m[key].subarray(k,k+4).every((v,j)=>v===m[key][p+j]),'gutter');guard++;
    }
    const rect=atlas.rects[face],ref=chains[face][l];
    for(let y=0;y<=20;y++)for(let x=0;x<=20;x++){
     const u=x/20,v=y/20,a=rect.u0+u*rect.scale,b=rect.v0+v*rect.scale;
     // GPU bilinear support never reaches a foreign cell at these coordinates.
     ck(Math.floor(a*m.size-.5)>=ox&&Math.ceil(a*m.size-.5)<ox+n&&Math.floor(b*m.size-.5)>=oy&&Math.ceil(b*m.size-.5)<oy+n,'filter isolation');
     for(const key of ['albedo','orm','normal']){
      const p=sampleHipMap(ref,key,u,v),q=sampleHipMap(m,key,a,b);
      if(key==='normal'){const len=Math.hypot(...p)*Math.hypot(...q),deg=Math.acos(clamp(p.reduce((s,v,j)=>s+v*q[j],0)/len,-1,1))*180/Math.PI;angle+=deg;maxAngle=Math.max(maxAngle,deg);}
      else {const err=p.reduce((s,v,j)=>s+Math.abs(v-q[j]),0)/3;if(key==='albedo')color+=err;else orm+=err;}
     }
     count++;
    }
   }
   for(let i=0;i<m.normal.length;i+=4){maxNormal=Math.max(maxNormal,Math.abs(Math.hypot(m.normal[i]/127.5-1,m.normal[i+1]/127.5-1,m.normal[i+2]/127.5-1)-1));ck(m.orm[i+2]===0&&m.orm[i+3]===255,'opaque dielectric');}
  }
  ck(maxNormal<.015,'normalized atlas');ck(atlas.levels.at(-1).size===64,'last isolated mip');
  rows.push({cell,atlasSize:cell*2,inner:atlas.inner,maxLod:atlas.maxLod,bytes:atlas.bytes,groups:mesh.groups.length,triangles:mesh.triangles,guard,samples:count,meanLinearRGBError:color/count,meanORMError:orm/count,meanNormalAngle:angle/count,maxNormalAngle:maxAngle,maxNormal});
 }
 return {checks,rows};
}

console.log(JSON.stringify(auditHipAtlas()));
