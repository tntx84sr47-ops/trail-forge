// Independent QA-B diagnostic; not production, not collision certification.
export const pins = {
  "rider": "d25a5fd18f316d8d359fa75166f3bd1fef2e619e",
  "near": "182247a84cbde46fdd36736983bad06a313d7bfb",
  "mid": "ac4be2c4e5387960cf2ed0d82ebdecbaa14335fa",
  "hero": "c343cb865887a248614cc2e1e235a1938fbd779b",
  "tack": "2110a4e2c517d15ede4dd140671b5ef7a32803b4",
  "catalog": "8bea65150d016a4a73fbdcefcf763777b73cec57"
};
export const paths = {
  "rider": "data/art-manifest/rider-portable.mjs",
  "near": "data/art-manifest/horse-portable-near.gltf",
  "mid": "data/art-manifest/horse-portable-mid.gltf",
  "hero": "data/art-manifest/hero-portable-complete-body.gltf",
  "tack": "data/art-manifest/rider-portable-tack.mjs",
  "catalog": "data/horse-gear.json"
};
export function run(src,{scratch=false,quick=false}={}){
const load=(s,e)=>Function(s.replace(/export const /g,"const ")+"\nreturn "+e)(),rider=load(scratch?src.rider.replace("[-sign*.8,0,1]","[-sign*1.6,0,1]").replace("sign*.39","sign*.48"):src.rider,"createMountedPilot"),tack=load(src.tack,"buildMountedTack"),catalog=JSON.parse(src.catalog);
function b64(s){const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",a=new Uint8Array(Math.floor(s.length*3/4));let j=0,v=0,b=0;for(const ch of s){if(ch==="=")break;const x=chars.indexOf(ch);if(x<0)continue;v=(v<<6)|x;b+=6;if(b>=8){b-=8;a[j++]=(v>>b)&255;}}return a.subarray(0,j);}
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dist=(a,b)=>Math.hypot(...sub(a,b)),qm=(a,b)=>[...add(add(mul(a.slice(0,3),b[3]),mul(b.slice(0,3),a[3])),cross(a.slice(0,3),b.slice(0,3))),a[3]*b[3]-dot(a.slice(0,3),b.slice(0,3))];
function rot(q,p){const t=mul(cross(q.slice(0,3),p),2);return add(p,add(mul(t,q[3]),cross(q.slice(0,3),t)));}
function tri(p,region){if(!p.flat().every(Number.isFinite))throw Error("nonfinite triangle");return {p,region,min:[0,1,2].map(k=>Math.min(...p.map(x=>x[k]))),max:[0,1,2].map(k=>Math.max(...p.map(x=>x[k])))};}
function mesh(k){const doc=JSON.parse(src[k]),bytes=b64(doc.buffers[0].uri.split(",")[1]),dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),parent=doc.nodes.map(()=>-1);doc.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>{if(parent[c]!==-1)throw Error("multiple parents");parent[c]=i;}));function read(i){const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],n={SCALAR:1,VEC3:3,VEC4:4,MAT4:16}[a.type],s={5126:4,5123:2,5121:1,5125:4}[a.componentType];if(!n||!s||a.sparse||a.normalized)throw Error("unsupported accessor");return Array.from({length:a.count},(_,j)=>Array.from({length:n},(_,k)=>{const p=(v.byteOffset||0)+(a.byteOffset||0)+j*(v.byteStride||n*s)+k*s;return a.componentType===5126?dv.getFloat32(p,true):s===1?dv.getUint8(p):s===2?dv.getUint16(p,true):dv.getUint32(p,true);}));}
const skin=doc.skins[0],ib=read(skin.inverseBindMatrices),vertices=[],tris=[];for(const p of doc.meshes[0].primitives){const pp=read(p.attributes.POSITION),jj=read(p.attributes.JOINTS_0),ww=read(p.attributes.WEIGHTS_0),idx=read(p.indices).flat(),base=vertices.length;if(pp.length!==jj.length||pp.length!==ww.length||idx.length%3||idx.some(i=>i>=pp.length))throw Error("bad mesh counts/indices");for(let v=0;v<pp.length;v++){const [x,y,z]=pp[v];if(Math.abs(ww[v].reduce((a,b)=>a+b,0)-1)>1e-5||ww[v].some(w=>w<0||!Number.isFinite(w))||jj[v].some(j=>j>=skin.joints.length))throw Error("bad skin weights");vertices.push(ww[v].map((w,i)=>{const j=jj[v][i],m=ib[j];return {w,j:skin.joints[j],p:[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]};}).filter(x=>x.w>0));}for(let i=0;i<idx.length;i+=3){const vi=idx.slice(i,i+3).map(x=>x+base),votes={};for(const v of vi)for(const w of vertices[v])votes[w.j]=(votes[w.j]??0)+w.w;tris.push({vi,region:doc.nodes[Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0]].name});}}
return {doc,bytes,skin(pose){const g=[],active=new Set();function get(i){if(g[i])return g[i];if(active.has(i))throw Error("cycle");active.add(i);const p=pose[i],j=parent[i];if(j<0){active.delete(i);return g[i]=p;}const q=get(j);active.delete(i);return g[i]={t:add(q.t,rot(q.q,p.t)),q:qm(q.q,p.q)};}const vs=vertices.map(v=>v.reduce((a,w)=>{const q=get(w.j);return add(a,mul(add(q.t,rot(q.q,w.p)),w.w));},[0,0,0]));return tris.map(({vi,region})=>tri(vi.map(v=>vs[v]),region));}};}
function bvh(ts){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];for(const t of ts)for(let i=0;i<3;i++){min[i]=Math.min(min[i],t.min[i]);max[i]=Math.max(max[i],t.max[i]);}if(ts.length<=8)return {min,max,ts};let axis=0;for(let i=1;i<3;i++)if(max[i]-min[i]>max[axis]-min[axis])axis=i;ts.sort((a,b)=>a.min[axis]+a.max[axis]-b.min[axis]-b.max[axis]);const n=ts.length>>1;return {min,max,l:bvh(ts.slice(0,n)),r:bvh(ts.slice(n))};}
const overlap=(a,b)=>a.min.every((x,k)=>x<=b.max[k]+1e-9&&a.max[k]>=b.min[k]-1e-9);
function hit(a,b,t){const d=sub(b,a),e1=sub(t[1],t[0]),e2=sub(t[2],t[0]),p=cross(d,e2),det=dot(e1,p);if(Math.abs(det)<1e-12)return false;const inv=1/det,s=sub(a,t[0]),u=dot(s,p)*inv;if(u<-1e-9||u>1+1e-9)return false;const q=cross(s,e1),v=dot(d,q)*inv;if(v<-1e-9||u+v>1+1e-9)return false;const w=dot(e2,q)*inv;return w>=-1e-9&&w<=1+1e-9;}
function audit(tree,ts){let pairs=0,tests=0,regions={};function query(t,n){if(!overlap(t,n))return;if(n.ts){for(const s of n.ts){if(!overlap(s,t))continue;tests++;for(let i=0;i<3;i++)if(hit(t.p[i],t.p[(i+1)%3],s.p)||hit(s.p[i],s.p[(i+1)%3],t.p)){pairs++;const k=t.region+"/"+s.region;regions[k]=(regions[k]??0)+1;break;}}}else{query(t,n.l);query(t,n.r);}}for(const t of ts)query(t,tree);return {pairs,tests,regions};}
const A=tri([[0,0,0],[1,0,0],[0,1,0]],"A"),B=tri([[.2,.2,-1],[.2,.2,1],[.8,.2,0]],"B"),C=tri([[.2,.2,2],[.2,.3,2],[.3,.2,2]],"C"),D=tri([[.2,.2,0],[.3,.2,0],[.2,.3,0]],"D");
const controls=[audit(bvh([A]),[B]).pairs,audit(bvh([B]),[A]).pairs,audit(bvh([A]),[C]).pairs,audit(bvh([A]),[D]).pairs];if(JSON.stringify(controls)!=="[1,1,0,0]")throw Error("intersection controls");
const H=mesh("hero"),rows=[],totals={body:0,bodyHitPoses:0,strapHero:0,tests:0,poses:0,contactResidual:0};
for(const lod of ["near","mid"]){const E=mesh(lod),p=rider(E.doc,E.bytes,H.doc);const cases=quick?[["Idle",0],["Gallop",.75]]:["Idle","Walk","Trot","Canter","Gallop"].flatMap(g=>(g==="Idle"?[0]:[0,.25,.5,.75]).map(f=>[g,f]));for(const [gait,phase] of cases){const z=p.pose(gait,phase),ht=bvh(E.skin(z.horsePose)),hs=H.skin(z.heroPose),rt=bvh([...hs]),a=audit(ht,hs);totals.poses++;totals.body+=a.pairs;totals.bodyHitPoses+=+(a.pairs>0);totals.tests+=a.tests;for(const c of z.contacts)totals.contactResidual=Math.max(totals.contactResidual,dist(c.foot,c.stirrup),dist(c.hand,c.grip));const row={lod,gait,phase,body:a,gear:[]};
for(const set of ["work","trail","parade"]){const worn={};for(const slot of ["saddle","stirrups","bridle"]){const def=catalog.gear.find(x=>x.slot===slot&&x.set===set);if(!def)throw Error("missing canonical gear");worn[slot]={id:def.id,cond:1,max:1};}const batches=tack(z,catalog,worn,{adult:true,tamed:true,detail:lod});if(!batches.length)throw Error("empty tack");for(const b of batches){const ts=[];if(b.indices.length%3||b.indices.some(j=>!Number.isInteger(j)||j<0||j*3+2>=b.positions.length))throw Error("bad tack indices");for(let i=0;i<b.indices.length;i+=3)ts.push(tri(b.indices.slice(i,i+3).map(j=>b.positions.slice(j*3,j*3+3)),b.slot+"/"+b.material));const h=audit(ht,ts),r=audit(rt,ts);totals.tests+=h.tests+r.tests;if(b.slot==="stirrups"&&b.material==="leather")totals.strapHero+=r.pairs;row.gear.push({set,slot:b.slot,material:b.material,triangles:ts.length,horse:h,hero:r});}}
rows.push(row);}}
return {controls,scratch,quick,totals,rows};}
// CLI: node p0-mounted-repro.mjs <checkout-root> [--quick] [--scratch] [--delta]
// --delta explicitly permits changed inputs and records their actual Git blob IDs.
if(typeof process!=='undefined'&&process.argv[1]&&import.meta.url===(await import('node:url')).pathToFileURL(process.argv[1]).href){
 const fs=await import('node:fs/promises'),path=await import('node:path'),crypto=await import('node:crypto');
 const root=process.argv[2];if(!root)throw Error('checkout-root required');const src={},actualPins={};
 for(const [k,p] of Object.entries(paths)){const bytes=await fs.readFile(path.join(root,p));actualPins[k]=crypto.createHash('sha1').update('blob '+bytes.length+'\\0'.replace('\\0','\0')).update(bytes).digest('hex');if(!process.argv.includes('--delta')&&actualPins[k]!==pins[k])throw Error('pin mismatch '+k+' '+actualPins[k]);src[k]=bytes.toString('utf8');}
 const result=run(src,{quick:process.argv.includes('--quick'),scratch:process.argv.includes('--scratch')});console.log(JSON.stringify({actualPins,...result},null,2));
 if(result.totals.bodyHitPoses)process.exitCode=2; // body crossings only; tack contacts require approved masks
}
