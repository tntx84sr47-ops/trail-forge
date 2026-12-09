// M3l: offline transverse surface-contact diagnostic for the actual eye mesh.
// Open/nonconvex geometry: no inside/outside or watertight collision claim.
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const box=p=>[0,1,2].map(j=>[Math.min(...p.map(v=>v[j])),Math.max(...p.map(v=>v[j]))]);
const overlaps=(a,b)=>a.every((v,j)=>v[0]<=b[j][1]+1e-9&&v[1]>=b[j][0]-1e-9);
const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function readMesh(doc,meshIndex,translation=[0,0,0]){
 const b=new Uint8Array(doc.buffers[0].byteLength),s=doc.buffers[0].uri.split(',')[1];if(!s)throw Error('embedded buffer required');
 for(let i=0,j=0;i<s.length;i+=4){const n=(abc.indexOf(s[i])<<18)|(abc.indexOf(s[i+1])<<12)|((abc.indexOf(s[i+2])&63)<<6)|(abc.indexOf(s[i+3])&63);b[j++]=n>>16;b[j++]=n>>8;b[j++]=n;}
 const v=new DataView(b.buffer);
 function read(i){const a=doc.accessors[i],w=doc.bufferViews[a.bufferView],n=a.type==='VEC3'?3:a.type==='SCALAR'?1:0,z=a.componentType===5126?4:a.componentType===5123?2:a.componentType===5125?4:0;if(!n||!z||w.buffer!==0||a.sparse||w.byteStride)throw Error('unsupported accessor');return Array.from({length:a.count*n},(_,k)=>{const off=(w.byteOffset||0)+(a.byteOffset||0)+z*k;return a.componentType===5126?v.getFloat32(off,true):a.componentType===5123?v.getUint16(off,true):v.getUint32(off,true);});}
 const m=doc.meshes[meshIndex];if(m.primitives.length!==1)throw Error('single primitive required');const t=m.primitives[0],p=read(t.attributes.POSITION),ix=read(t.indices);
 return {p:p.map((x,i)=>x+translation[i%3]),ix,d:(t.targets||[]).map(t=>read(t.POSITION))};
}
const points=(p,ix)=>ix.map(i=>p.slice(i*3,i*3+3));
// Strictly transverse edge/triangle hit; coplanar and endpoint-only contact
// excluded deliberately. Interior of the triangle includes its boundary.
export function segmentHit(a,b,t){
 const dir=sub(b,a),e1=sub(t[1],t[0]),e2=sub(t[2],t[0]),h=cross(dir,e2),det=dot(e1,h);
 if(Math.abs(det)<1e-15)return false;
 const s=sub(a,t[0]),u=dot(s,h)/det,q=cross(s,e1),v=dot(dir,q)/det,w=dot(e2,q)/det;
 return u>=-1e-8&&v>=-1e-8&&u+v<=1+1e-8&&w>1e-7&&w<1-1e-7;
}
const edgeHit=(a,b)=>a.some((p,i)=>segmentHit(p,a[(i+1)%3],b));
export const transverse=(a,b)=>edgeHit(a,b)||edgeHit(b,a);
export function prepareEye(mesh){
 const tris=[];for(let i=0;i<mesh.ix.length;i+=3){const t=points(mesh.p,mesh.ix.slice(i,i+3));tris.push({t,b:box(t)});}
 const unique=new Map(),ids=Array.from({length:mesh.p.length/3},(_,i)=>{const k=mesh.p.slice(i*3,i*3+3).join(',');if(!unique.has(k))unique.set(k,unique.size);return unique.get(k);}),edges=new Map();
 for(let i=0;i<mesh.ix.length;i+=3)for(let j=0;j<3;j++){const a=ids[mesh.ix[i+j]],b=ids[mesh.ix[i+(j+1)%3]],k=[Math.min(a,b),Math.max(a,b)].join(',');edges.set(k,(edges.get(k)||0)+1);}
 return {tris,b:box(Array.from({length:mesh.p.length/3},(_,i)=>mesh.p.slice(i*3,i*3+3))),openEdges:[...edges.values()].filter(n=>n===1).length,nonmanifoldEdges:[...edges.values()].filter(n=>n>2).length};
}
export function surfacePairs(head,eye,weights){
 if(weights.length!==head.d.length||weights.some(w=>!Number.isFinite(w)||w<0||w>1))throw Error('invalid weights');
 const p=head.p.map((x,i)=>head.d.reduce((s,d,k)=>s+d[i]*weights[k],x)),pairs=new Set(),faceIds=new Set();
 for(let i=0;i<head.ix.length;i+=3){const t=points(p,head.ix.slice(i,i+3)),b=box(t);if(!overlaps(b,eye.b))continue;for(let j=0;j<eye.tris.length;j++){const e=eye.tris[j];if(overlaps(b,e.b)&&transverse(t,e.t)){pairs.add(i/3+':'+j);faceIds.add(i/3);}}}
 return {pairs,faceIds};
}
export function compareEye(before,after,eyes){
 if(before.p.length!==after.p.length||before.d.length!==3||after.d.length!==3||before.p.some((x,i)=>x!==after.p[i])||before.ix.length!==after.ix.length||before.ix.some((x,i)=>x!==after.ix[i]))throw Error('matched head topology and rest required');
 const poses=Array.from({length:21},(_,i)=>i/20).map(w=>[w,w,0]);
 for(const w of [0,.25,.5,.75,1])for(const u of [0,.5,1])poses.push([w,1-w,u]);
 const rows=[];for(let i=0;i<eyes.length;i++){const eye=eyes[i];for(const weights of poses){const a=surfacePairs(before,eye,weights),b=surfacePairs(after,eye,weights);rows.push({eye:i,weights,before:a.pairs.size,after:b.pairs.size,beforeFaces:a.faceIds.size,afterFaces:b.faceIds.size,newPairs:[...b.pairs].filter(k=>!a.pairs.has(k)).length,removedPairs:[...a.pairs].filter(k=>!b.pairs.has(k)).length});}}
 return rows;
}
