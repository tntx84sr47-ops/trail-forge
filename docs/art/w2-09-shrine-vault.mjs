// W2-09 additive review only: two partially preserved barrel vault bays,
// carved relief plaques and side rubble. Existing gallery asset stays unchanged.
import {buildGallery} from './w2-09-shrine-gallery.mjs';
import {base64} from './w2-09-limestone-material.mjs';
export function buildVaultGallery(){
 const base=buildGallery(),g=base.gltf,rows=[],indices=[],pieces=[];
 const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const norm=a=>{const l=Math.hypot(...a);if(l<1e-10)throw Error('degenerate');return a.map(x=>x/l);};
 const hash=(n,s=0)=>{let h=Math.imul(n+913,0x45d9f3b)^Math.imul(s+211,0x119de1f3);h=Math.imul(h^(h>>>16),0x45d9f3b);return((h^(h>>>16))>>>0)/4294967295;};
 function face(p,c){
  const n=norm(cross(sub(p[1],p[0]),sub(p[2],p[0]))),ref=Math.abs(n[1])>.95?[0,0,1]:[0,1,0],t=norm(cross(ref,n)),b=cross(n,t),i=rows.length;
  for(const v of p)rows.push([...v,...n,dot(v,t)/2,dot(v,b)/2,...t,1,...c]);
  for(let j=1;j<p.length-1;j++)indices.push(i,i+j,i+j+1);
 }
 // Convex CCW polygon in local XY, extruded along +Z. All placements are rigid,
 // determinant +1 transforms, retaining outward normals and volume.
 function prism(name,poly,z0,z1,transform,tone){
  const id=pieces.length,first=indices.length/3,c=[tone*(.91+.09*hash(id)),tone*(.91+.075*hash(id)),tone*(.87+.09*hash(id))];
  const lo=poly.map(p=>transform([p[0],p[1],z0])),hi=poly.map(p=>transform([p[0],p[1],z1]));
  face(lo.slice().reverse(),c);face(hi,c);
  for(let j=0;j<poly.length;j++){const k=(j+1)%poly.length;face([lo[j],lo[k],hi[k],hi[j]],c);}
  const p=[...lo,...hi];pieces.push({name,firstTriangle:first,triangles:indices.length/3-first,min:[0,1,2].map(k=>Math.min(...p.map(v=>v[k]))),max:[0,1,2].map(k=>Math.max(...p.map(v=>v[k])))});
 }
 const identity=p=>p;
 const spring=2.05,inner=1.75,outer=2.03,segments=13;
 for(let bay=0;bay<2;bay++){
  const begin=-.74-4*bay,end=-3.26-4*bay;
  for(let row=0;row<4;row++){
   const z1=begin-row*(begin-end)/4-.009,z0=begin-(row+1)*(begin-end)/4+.009;
   for(let k=0;k<segments;k++){
    // One coherent opening in the second bay, tapering into fractured edge.
    if(bay===1&&((row===1||row===2)&&k>=4&&k<=8||row===3&&k>=5&&k<=7||row===0&&k===6))continue;
    const a=k*Math.PI/segments+.005,b=(k+1)*Math.PI/segments-.005;
    const r=outer+(hash(k+row*17,bay)-.5)*.045,at=(rr,t)=>[rr*Math.cos(t),spring+rr*Math.sin(t)];
    prism('vault_'+bay+'_'+row+'_'+k,[at(inner,a),at(r,a),at(r,b),at(inner,b)],z0,z1,identity,.88+.08*hash(row*13+k,bay+4));
   }
  }
 }
 // Four recessed-looking fictional geometric plaques, actual raised relief.
 // Plaque local X is longitudinal, local Y vertical, local Z into the gallery.
 for(const side of [-1,1])for(const center of [-1.45,-5.45]){
  const tr=([x,y,z])=>[side*(1.79-z),y+1.45,center+side*x];
  const basePoly=[[-.30,-.30],[.30,-.30],[.36,-.24],[.36,.24],[.30,.30],[-.30,.30],[-.36,.24],[-.36,-.24]];
  prism('plaque_'+side+'_'+center,basePoly,0,.055,tr,.77);
  const n=12,at=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
  for(let k=0;k<n;k++){
   const a=k*Math.PI*2/n+.02,b=(k+1)*Math.PI*2/n-.02;
   prism('relief_ring_'+side+'_'+center+'_'+k,[at(.19,a),at(.25,a),at(.25,b),at(.19,b)],.056,.081,tr,1);
  }
  prism('relief_center_'+side+'_'+center,[[0,-.10],[.10,0],[0,.10],[-.10,0]],.056,.105,tr,.98);
 }
 // Irregular fallen stones in side margins, deliberately clear of central lane.
 for(let k=0;k<18;k++){
  const side=k%2?1:-1,x=side*(1.38+.22*hash(k,7)),z=-4.8-4.9*hash(k,8);
  const w=.10+.13*hash(k,9),d=.08+.12*hash(k,10),h=.08+.18*hash(k,11),a=hash(k,12)*Math.PI*2;
  const tr=([u,v,t])=>[x+u*Math.cos(a)+t*Math.sin(a),v,z-u*Math.sin(a)+t*Math.cos(a)];
  const p=[[-w,0],[w*.72,0],[w,h*.38],[w*.45,h],[-w*.55,h*.84],[-w,h*.4]];
  prism('fallen_stone_'+k,p,-d,d,tr,.70+.18*hash(k,13));
 }
 const vb=rows.length*60,ib=indices.length*2,bytes=new Uint8Array(vb+ib),dv=new DataView(bytes.buffer);
 if(rows.length>65535)throw Error('index overflow');
 rows.forEach((r,i)=>r.forEach((x,j)=>dv.setFloat32(i*60+j*4,x,true)));indices.forEach((x,i)=>dv.setUint16(vb+i*2,x,true));
 const min=[0,1,2].map(j=>rows.reduce((m,v)=>Math.min(m,Math.fround(v[j])),Infinity)),max=[0,1,2].map(j=>rows.reduce((m,v)=>Math.max(m,Math.fround(v[j])),-Infinity));
 const bi=g.buffers.length,vi=g.bufferViews.length,ai=g.accessors.length,mi=g.meshes.length,ni=g.nodes.length;
 g.buffers.push({byteLength:bytes.length,uri:'data:application/octet-stream;base64,'+base64(bytes)});
 g.bufferViews.push({buffer:bi,byteOffset:0,byteLength:vb,byteStride:60,target:34962},{buffer:bi,byteOffset:vb,byteLength:ib,target:34963});
 const attrs=[['VEC3',0],['VEC3',12],['VEC2',24],['VEC4',32],['VEC3',48]].map(([type,byteOffset])=>({bufferView:vi,byteOffset,componentType:5126,count:rows.length,type}));
 Object.assign(attrs[0],{min,max});g.accessors.push(...attrs,{bufferView:vi+1,componentType:5123,count:indices.length,type:'SCALAR',min:[0],max:[rows.length-1]});
 g.meshes.push({name:'vault_relief_rubble',primitives:[{attributes:{POSITION:ai,NORMAL:ai+1,TEXCOORD_0:ai+2,TANGENT:ai+3,COLOR_0:ai+4},indices:ai+5,material:0}]});
 g.nodes.push({name:'vault_relief_rubble',mesh:mi});g.scenes[0].nodes.push(ni);
 g.asset.generator='Trail Frontier W2-09 vaulted gallery study';
 g.extras={...g.extras,purpose:'offline vaulted gallery, no runtime or collision',vault:{spring,inner,outer,segments,skylight:'second bay crown'},addedPieces:pieces};
 return {gltf:g,base,rows,indices,pieces};
}
