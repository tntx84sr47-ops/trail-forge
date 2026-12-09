import {buildFauna} from "./fauna01-mesh.mjs";
import {faunaGltf} from "./fauna01-gltf.mjs";
export function auditFauna(build,exportMesh){
 let checks=0,rows=[];const ok=(x,m)=>{checks++;if(!x)throw Error(m)};const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 for(const k of ["deer","boar","raccoon"])for(const t of ["near","mid"]){
 const m=build(k,t),g=exportMesh(m),p=m.positions,n=m.normals,c=m.colors,ii=m.indices,count=p.length/3;ok(JSON.stringify(m)===JSON.stringify(build(k,t)),"determinism");ok(p.length===n.length&&n.length===c.length,"attributes");ok(ii.length%3===0&&ii.length/3<=1500,"budget");ok(g.meshes.length===1&&g.meshes[0].primitives.length===1,"single primitive");
 for(let j=0;j<p.length;j+=3){ok(p.slice(j,j+3).every(Number.isFinite),"position");ok(p[j+1]>=-1e-8,"floor");ok(Math.abs(Math.hypot(...n.slice(j,j+3))-1)<1e-7,"normal");ok(c.slice(j,j+3).every(v=>v>=0&&v<=1),"color");}
 for(let j=0;j<ii.length;j+=3){const [a,b,d]=ii.slice(j,j+3);ok([a,b,d].every(v=>Number.isInteger(v)&&v>=0&&v<count)&&new Set([a,b,d]).size===3,"indices");const u=[0,1,2].map(q=>p[b*3+q]-p[a*3+q]),v=[0,1,2].map(q=>p[d*3+q]-p[a*3+q]),w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];ok(Math.hypot(...w)>1e-10,"area");ok(w.reduce((s,x,q)=>s+x*n[a*3+q],0)>0,"winding");}
 const base64=g.buffers[0].uri.split(",")[1];const bytes=[];for(let j=0;j<base64.length;j+=4){const a=alphabet.indexOf(base64[j]),b=alphabet.indexOf(base64[j+1]),d=alphabet.indexOf(base64[j+2]),e=alphabet.indexOf(base64[j+3]);bytes.push(a*4+(b>>4));if(d>=0)bytes.push(((b&15)<<4)|(d>>2));if(e>=0)bytes.push(((d&3)<<6)|e);}
 ok(bytes.length===g.buffers[0].byteLength,"byte length");const dv=new DataView(Uint8Array.from(bytes).buffer);[p,n,c,ii].forEach((arr,q)=>{const view=g.bufferViews[q];ok(view.byteOffset%4===0&&view.byteOffset+view.byteLength<=bytes.length,"view");for(let j=0;j<arr.length;j++)ok(q===3?dv.getUint16(view.byteOffset+j*2,true)===arr[j]:dv.getFloat32(view.byteOffset+j*4,true)===Math.fround(arr[j]),"binary roundtrip");});
 const prior=rows.find(x=>x.kind===k&&x.tier==="near");if(prior){ok(ii.length<prior.triangles*3*.65,"LOD reduction");ok(g.accessors[0].max[1]===prior.height,"height parity");}
 rows.push({kind:k,tier:t,triangles:ii.length/3,vertices:count,height:g.accessors[0].max[1],bytes:bytes.length});
 }return {checks,rows};
}
console.log(JSON.stringify(auditFauna(buildFauna,faunaGltf),null,2));
