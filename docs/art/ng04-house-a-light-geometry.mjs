// Geometry-only directional visibility reference for M3.7/WORLD; no light sources or renderer.
export function createTrace(model){
 const ts=[];for(const [key,p] of model.prims)for(let i=0;i<p.pos.length;i+=9){const a=p.pos.slice(i,i+3),v=p.pos.slice(i+3,i+6),w=p.pos.slice(i+6,i+9),u=v.map((x,j)=>x-a[j]),q=w.map((x,j)=>x-a[j]),lo=a.map((x,j)=>Math.min(x,v[j],w[j])),hi=a.map((x,j)=>Math.max(x,v[j],w[j]));ts.push({key,a,u,q,lo,hi,mid:lo.map((x,j)=>(x+hi[j])*.5)});}
 function tree(arr){const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const t of arr)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],t.lo[k]);hi[k]=Math.max(hi[k],t.hi[k]);}if(arr.length<=8)return {lo,hi,arr};const d=hi.map((v,k)=>v-lo[k]),k=d.indexOf(Math.max(...d));arr.sort((a,b)=>a.mid[k]-b.mid[k]);const m=arr.length>>1;return {lo,hi,left:tree(arr.slice(0,m)),right:tree(arr.slice(m))};}
 const root=tree(ts);
 function ray(o,d,skipGlass=false,max=30){
  let nearest=max,hit=null;
  function visit(n){
   let a=0,b=nearest;for(let k=0;k<3;k++){if(Math.abs(d[k])<1e-12){if(o[k]<n.lo[k]-1e-8||o[k]>n.hi[k]+1e-8)return;}else{const p=(n.lo[k]-o[k])/d[k],q=(n.hi[k]-o[k])/d[k];a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));if(b<a-1e-8)return;}}
   if(n.arr)for(const t of n.arr){if(skipGlass&&t.key==="glass")continue;const [dx,dy,dz]=d,[vx,vy,vz]=t.q,[ux,uy,uz]=t.u,hx=dy*vz-dz*vy,hy=dz*vx-dx*vz,hz=dx*vy-dy*vx,det=ux*hx+uy*hy+uz*hz;if(Math.abs(det)<1e-11)continue;const sx=o[0]-t.a[0],sy=o[1]-t.a[1],sz=o[2]-t.a[2],u=(sx*hx+sy*hy+sz*hz)/det;if(u< -1e-8||u>1+1e-8)continue;const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=(dx*qx+dy*qy+dz*qz)/det;if(v< -1e-8||u+v>1+1e-8)continue;const z=(vx*qx+vy*qy+vz*qz)/det;if(z>1e-6&&z<nearest){nearest=z;hit={key:t.key,t:z};}}
   else {visit(n.left);visit(n.right);}
  }
  visit(root);return hit;
 }
 return {ray,count:ts.length};
}
export function sampleLight(model){
 const {ray,count}=createTrace(model),nx=24,nz=20,origin=[-1.8,-1.51],step=[3.6/nx,3.02/nz];
 const panes=[{id:"front",axis:2,plane:1.425,x:1,y:1.495,w:.55,h:.65,normal:[0,0,1]},{id:"east",axis:0,plane:1.725,z:0,y:1.47,w:.5,h:.6,normal:[1,0,0]},{id:"west",axis:0,plane:-1.725,z:0,y:1.47,w:.5,h:.6,normal:[-1,0,0]}];
 // The nearest outward glass surface is at outer plane minus .155; interior plane .175 behind facade.
 for(const p of panes)p.plane=p.id==="front"?1.425:p.id==="east"?1.725:-1.725;
 const masks=[],portals=[];let checks=0;const ok=(v,m)=>{checks++;if(!v)throw Error(m)};
 for(const p of panes){let hits=0;for(const u of [-.25,.25])for(const v of [-.3,.3]){const start=p.axis===2?[p.x+u*p.w,p.y+v*p.h,p.plane-.07]:[p.plane-.07*p.normal[0],p.y+v*p.h,u*p.w];const hit=ray(start,p.normal);ok(hit?.key==="glass","pane "+p.id);hits++;}portals.push({...p,hits});}
 for(const elevation of [10,25,40,55,70,85])for(let azimuth=0;azimuth<360;azimuth+=30){
  const a=azimuth*Math.PI/180,e=elevation*Math.PI/180,d=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)];
  const mask=[],counts={blocked:0,glass:0,clear:0};for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
   const o=[origin[0]+(x+.5)*step[0],.365,origin[1]+(z+.5)*step[1]];
   // Baseline opaque glass, plus hypothetical transparent pane transmission. No attenuation model.
   const opaque=ray(o,d),through=ray(o,d,true);let code=0;
   if(!through){if(!opaque){code=2;counts.clear++;}else{ok(opaque.key==="glass","non-glass escape");code=1;counts.glass++;}}
   if(code===0)counts.blocked++;
   mask.push(code);
  }
  ok(counts.blocked+counts.glass+counts.clear===nx*nz,"mask partition");
  const rows=[];for(let z=0;z<nz;z++)rows.push(mask.slice(z*nx,(z+1)*nx).join(""));
  masks.push({azimuth,elevation,counts,rows});
 }
 return {count,grid:{nx,nz,origin,step,y:.365},portals,masks,checks};
}
