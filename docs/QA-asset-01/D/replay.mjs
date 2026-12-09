// QA-D standalone independent replay, read-only. Run from repository root.
// node docs/QA-asset-01/D/replay.mjs > qa-d.json
// Requires the frozen commits locally (git fetch exact PR refs if necessary).
// No dependencies, game files, renderer, or generated artifact writes.
import {execFileSync} from "node:child_process";
import {createHash} from "node:crypto";
const pins={fauna:"f033dc11580d1a77a675371607d9a3ecf0d09a9b",marine:"dfa8ba4ab6abb2e10e1e5082dcceaa7e399d1d5e",actor:"aaa9db6e7baa6ff7ace96b17a123c8bea9778794",gear:"3b83f53ce8ec2e446b33f5a46e2b3edda72b30cf",policy:"f432737b45f2be5e964b8523f0e72386e366b801"};
const root="data/art-manifest/";
const sha256=b=>createHash("sha256").update(b).digest("hex");
const read=(pin,path)=>execFileSync("git",["show",pin+":"+path],{maxBuffer:32*1024*1024});
const source=async(pin,path)=>{const b=read(pin,path);return import("data:text/javascript;base64,"+b.toString("base64"))};
const get=(pin,path)=>{const b=read(pin,path);return {doc:JSON.parse(b),sha256:sha256(b),blob:execFileSync("git",["rev-parse",pin+":"+path],{encoding:"utf8"}).trim()}};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
function geom(p,n,ix){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  let bad=0,deg=0,op=0,idxBad=0,normalErr=0,minArea=Infinity,minCos=1,witness=null,allThreeOppose=0;
  for(const v of p)for(let j=0;j<3;j++){if(!Number.isFinite(v[j]))bad++;lo[j]=Math.min(lo[j],v[j]);hi[j]=Math.max(hi[j],v[j])}
  for(const v of n){if(!v.every(Number.isFinite))bad++;normalErr=Math.max(normalErr,Math.abs(Math.hypot(...v)-1))}
  if(ix.length%3||p.length!==n.length)throw Error("invalid array cardinality");
  for(let i=0;i<ix.length;i+=3){
    const ids=ix.slice(i,i+3);
    if(ids.some(k=>!Number.isInteger(k)||k<0||k>=p.length)){idxBad++;continue}
    const [A,B,C]=ids.map(k=>p[k]),c=cross(sub(B,A),sub(C,A)),area=Math.hypot(...c)/2;
    minArea=Math.min(minArea,area);if(area<1e-10)deg++;
    const sum=[0,1,2].map(j=>ids.reduce((s,k)=>s+n[k][j],0)),d=dot(c,sum);
    if(d<=0){op++;if(ids.every(k=>dot(c,n[k])<0))allThreeOppose++;const cos=d/(Math.hypot(...c)*Math.hypot(...sum));if(cos<minCos){minCos=cos;witness={face:i/3,ids,cos,centroid:A.map((x,j)=>(x+B[j]+C[j])/3)}}}
  }
  return {triangles:ix.length/3,vertices:p.length,bad,deg,op,idxBad,normalErr,minArea,lo,hi,allThreeOppose,witness};
}
const vectors=a=>Array.from({length:a.length/3},(_,i)=>Array.from(a.slice(i*3,i*3+3)));
function raw(m){const p=vectors(m.positions),n=vectors(m.normals),ix=m.indices?Array.from(m.indices):p.map((_,i)=>i);return {...geom(p,n,ix),rawBytes:(m.positions.length+m.normals.length+(m.colors?.length??0)+(m.uv?.length??0))*4+(m.indices?ix.length*2:0)}}
function support(a,b){const max=(p,axis)=>p.reduce((v,q)=>Math.max(v,dot(q,axis)),-Infinity);let delta=0,worst=null;for(let i=0;i<19;i++)for(let j=0;j<72;j++){const el=Math.PI*i/18,az=2*Math.PI*j/72,axis=[Math.sin(el)*Math.cos(az),Math.cos(el),Math.sin(el)*Math.sin(az)];const d=Math.abs(max(a,axis)-max(b,axis));if(d>delta){delta=d;worst=[i,j]}}return {directions:1368,deltaM:delta,worst}}
function decoded(d,meshes=d.meshes){
 const buffers=d.buffers.map(b=>{if(!b.uri?.startsWith("data:"))throw Error("nonembedded buffer");return Buffer.from(b.uri.split(",")[1],"base64")});
 const readAccessor=id=>{const a=d.accessors[id],b=d.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3}[a.type],size={5126:4,5125:4,5123:2,5121:1}[a.componentType],v=buffers[b.buffer],start=(b.byteOffset??0)+(a.byteOffset??0),stride=b.byteStride??n*size;
 if(!n||!size||a.sparse)throw Error("unsupported geometry accessor "+id);
 return Array.from({length:a.count},(_,i)=>Array.from({length:n},(_,j)=>{const o=start+i*stride+j*size;return a.componentType===5126?v.readFloatLE(o):a.componentType===5125?v.readUInt32LE(o):a.componentType===5123?v.readUInt16LE(o):v.readUInt8(o)}))};
 return {bufferSha256:buffers.map(sha256),meshes:meshes.flatMap(m=>m.primitives.map((p,pi)=>{if(p.mode!==undefined&&p.mode!==4)throw Error("nontriangles");const a=readAccessor(p.attributes.POSITION),n=readAccessor(p.attributes.NORMAL),ix=p.indices!==undefined?readAccessor(p.indices).flat():a.map((_,i)=>i),g=geom(a,n,ix),ac=d.accessors[p.attributes.POSITION];let boundsError=0;for(let j=0;j<3;j++)boundsError=Math.max(boundsError,Math.abs(g.lo[j]-ac.min[j]),Math.abs(g.hi[j]-ac.max[j]));return {mesh:m.name,primitive:pi,material:d.materials?.[p.material]?.name,...g,boundsError}}))}
}
const F=await source(pins.fauna,root+"fauna01-mesh.mjs"),M=await source(pins.marine,root+"marine01-geometry.mjs"),H=await source(pins.policy,"client/src/render/gfx/hero-detail-policy.mjs");
const result={pins,node:process.version,scope:"source geometry and embedded static rest buffers only; no native or device acceptance",source:[],gltf:[],gear:[],policy:[]};
for(const k of ["deer","boar","raccoon","rowboat","ferry","oar"]){const build=t=>k==="oar"?M.buildOar(t):["rowboat","ferry"].includes(k)?M.buildMarine(k,t):F.buildFauna(k,t),a=build("near"),b=build("mid");result.source.push({kind:k,near:raw(a),mid:raw(b),support:support(vectors(a.positions),vectors(b.positions)),socketsSame:a.sockets?JSON.stringify(a.sockets)===JSON.stringify(b.sockets):null})}
let base;
for(const file of ["hero-portable-complete-body.gltf","hero-portable-eyes.gltf","hero-portable-hair-mid.gltf","hero-portable-hair-near.gltf","hero-portable-head.gltf","hero-portable-outfit.gltf","horse-portable-mid.gltf","horse-portable-near.gltf","npc-portable-smith.gltf"]){const {doc,sha256,blob}=get(pins.actor,root+file);if(file.includes("complete-body"))base=doc;result.gltf.push({file,sha256,blob,...decoded(doc)})}
const E=await source(pins.gear,root+"m36-portable-equipment.mjs"),L=await source(pins.gear,root+"m36-portable-limbs.mjs");
for(const family of ["quilt","lamellar","composite"])for(const lod of ["near","mid"]){const {doc,audit}=E.buildEquipment(base,family,lod,"core-fit");result.gear.push({family,lod,fit:"core-fit",generatedJsonSha256:sha256(JSON.stringify(doc)),sourceAudit:audit,...decoded(doc,[doc.meshes.at(-1)])})}
for(const slot of ["shoulderLames","shoulderTrim","shoulders","gloves","bracers","greaves","boots"]){const {doc,audit}=L.buildLimbEquipment(base,slot,"seam-fit");result.gear.push({slot,fit:"seam-fit",generatedJsonSha256:sha256(JSON.stringify(doc)),sourceAudit:audit,...decoded(doc,[doc.meshes.at(-1)])})}
{const file="m36-headgear-iron-mid.gltf",{doc,sha256,blob}=get(pins.gear,root+file);result.gear.push({file,sha256,blob,...decoded(doc)})}
for(const profile of ["phone","desktop"]){let s={average:0,bad:0,good:0,penalty:0},level=0;const step=(height,ms,n)=>{let transitions=0;for(let i=0;i<n;i++){const next=H.selectHeroDetail(level,height,1/60,ms,profile,s);if(next!==level)transitions++;level=next}return{level,transitions,penalty:s.penalty}};result.policy.push({profile,close:step(500,10,360),overload:step(500,35,360),recover:step(500,10,1200),far:step(50,10,1)})}
console.log(JSON.stringify(result,null,2));
