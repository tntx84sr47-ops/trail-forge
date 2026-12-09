// Offline triangle-to-triangle surface contact diagnostic; not an engine physics test.
function triangleContact(a,b,eps=1e-7){
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const ea=[sub(a[1],a[0]),sub(a[2],a[1]),sub(a[0],a[2])],eb=[sub(b[1],b[0]),sub(b[2],b[1]),sub(b[0],b[2])],na=cross(ea[0],ea[1]),nb=cross(eb[0],eb[1]);
 if(Math.hypot(...na)<1e-12||Math.hypot(...nb)<1e-12)return false;
 function separated(axis){const l=Math.hypot(...axis);if(l<1e-12)return false;const t=eps*l,A=a.map(p=>dot(p,axis)),B=b.map(p=>dot(p,axis));return Math.max(...A)<Math.min(...B)-t||Math.max(...B)<Math.min(...A)-t;}
 if(separated(na)||separated(nb))return false;
 for(const x of ea)for(const y of eb)if(separated(cross(x,y)))return false;
 // Additional in-plane axes are necessary for coplanar separated triangles.
 for(const e of ea)if(separated(cross(na,e)))return false;
 for(const e of eb)if(separated(cross(nb,e)))return false;
 return true;
}
function meshContacts(A,B,cell=.055,referenceA=null,referenceB=null,exclude=null,onContact=null){
 const eps=1e-7,key=(x,y,z)=>x+","+y+","+z,grid=new Map();
 function bounds(p){return {lo:[0,1,2].map(j=>Math.min(...p.map(x=>x[j]))),hi:[0,1,2].map(j=>Math.max(...p.map(x=>x[j])))};}
 function cells(box,visit){const lo=box.lo.map(x=>Math.floor((x-eps)/cell)),hi=box.hi.map(x=>Math.floor((x+eps)/cell));for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++)visit(key(x,y,z));}
 const bb=B.map(bounds);bb.forEach((box,i)=>cells(box,k=>{const row=grid.get(k);if(row)row.push(i);else grid.set(k,[i]);}));
 let candidates=0,contacts=0,inherited=0,novel=0,unclassified=0;const hitA=new Set(),hitB=new Set(),examples=[];
 for(let i=0;i<A.length;i++){const box=bounds(A[i]),ids=new Set();cells(box,k=>{for(const j of grid.get(k)||[])ids.add(j);});for(const j of ids){if(exclude&&exclude(i,j))continue;const b=bb[j];if(box.lo.some((x,k)=>x>b.hi[k]+eps||b.lo[k]>box.hi[k]+eps))continue;candidates++;if(triangleContact(A[i],B[j],eps)){contacts++;if(onContact)onContact(i,j);if(referenceA&&referenceB){if(triangleContact(referenceA[i],referenceB[j],eps))inherited++;else novel++;}else unclassified++;hitA.add(i);hitB.add(j);if(examples.length<6)examples.push([i,j]);}}}
 return {candidates,contacts,inherited,novel,unclassified,trianglesA:hitA.size,trianglesB:hitB.size,examples};
}
export function auditKitContacts(d,frames=5,overlays=[],scope='cross-node'){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",str=d.buffers[0].uri.split(",")[1],bytes=new Uint8Array(d.buffers[0].byteLength);let pos=0;
 for(let i=0;i<str.length;i+=4){const a=abc.indexOf(str[i]),b=abc.indexOf(str[i+1]),c=abc.indexOf(str[i+2]),e=abc.indexOf(str[i+3]),v=(a<<18)|(b<<12)|(Math.max(c,0)<<6)|Math.max(e,0);bytes[pos++]=v>>16&255;if(c>=0)bytes[pos++]=v>>8&255;if(e>=0)bytes[pos++]=v&255;}if(pos!==bytes.length)throw Error("buffer");
 const dv=new DataView(bytes.buffer),cache=new Map(),dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
 function read(id){if(cache.has(id))return cache.get(id);const a=d.accessors[id],b=d.bufferViews[a.bufferView],n=dims[a.type],s=a.componentType===5126?4:2,off=(b.byteOffset||0)+(a.byteOffset||0);if(b.byteStride||![5123,5126].includes(a.componentType))throw Error("accessor format");const v=Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(off+i*s,true):dv.getUint16(off+i*s,true));cache.set(id,v);return v;}
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const rot=(q,p)=>{const t=mul(cross(q.slice(0,3),p),2);return add(add(p,mul(t,q[3])),cross(q.slice(0,3),t));};
 const qnorm=q=>mul(q,1/Math.hypot(...q));
 function slerp(a,b,t){let v=dot(a,b);if(v<0){v=-v;b=mul(b,-1);}if(v>.9995)return qnorm(add(mul(a,1-t),mul(b,t)));const w=Math.acos(Math.max(-1,Math.min(1,v))),s=Math.sin(w);return add(mul(a,Math.sin((1-t)*w)/s),mul(b,Math.sin(t*w)/s));}
 const skin=d.skins[0],parents=new Map();d.nodes.forEach((n,i)=>(n.children||[]).forEach(k=>parents.set(k,i)));
 const ib=read(skin.inverseBindMatrices);for(let j=0;j<skin.joints.length;j++){const a=ib.slice(j*16,j*16+16);if([0,5,10,15].some(k=>Math.abs(a[k]-1)>1e-6)||[1,2,3,4,6,7,8,9,11].some(k=>Math.abs(a[k])>1e-6))throw Error("nontranslation bind");}

 if(!['cross-node','internal'].includes(scope))throw Error('scope');
 if(!Number.isInteger(frames)||frames<2||frames>61)throw Error("frame count");
 function transforms(clip,time){const locals=d.nodes.map(n=>({t:n.translation||[0,0,0],q:n.rotation||[0,0,0,1]}));for(const c of clip.channels){const s=clip.samplers[c.sampler],times=read(s.input),v=read(s.output),n=c.target.path==="rotation"?4:3;let i=0;while(i+1<times.length-1&&times[i+1]<time)i++;const j=Math.min(i+1,times.length-1),f=j===i?0:Math.max(0,Math.min(1,(time-times[i])/(times[j]-times[i]))),a=v.slice(i*n,i*n+n),b=v.slice(j*n,j*n+n);if(n===4)locals[c.target.node].q=slerp(a,b,f);else locals[c.target.node].t=add(mul(a,1-f),mul(b,f));}
 const worlds=new Map();function world(i){if(worlds.has(i))return worlds.get(i);const x=locals[i],p=parents.get(i);const w=p===undefined?x:{q:qmul(world(p).q,x.q),t:add(world(p).t,rot(world(p).q,x.t))};worlds.set(i,w);return w;}
 return skin.joints.map((i,j)=>{const w=world(i);return {q:w.q,t:add(w.t,rot(w.q,ib.slice(j*16+12,j*16+15)))};});}
 function deform(v,T){let p=[0,0,0];for(let j=0;j<4;j++)if(v.w[j]>0){const a=T[v.j[j]];p=add(p,mul(add(rot(a.q,v.p),a.t),v.w[j]));}return p;}

 function source(p){const v=read(p.attributes.POSITION),j=read(p.attributes.JOINTS_0),w=read(p.attributes.WEIGHTS_0),ix=read(p.indices);return {v:Array.from({length:v.length/3},(_,i)=>({p:v.slice(i*3,i*3+3),j:j.slice(i*4,i*4+4),w:w.slice(i*4,i*4+4)})),ix};}
 const groups=[];
 for(const n of d.nodes){if(n.mesh===undefined||n.skin!==0)continue;const body=n.name==="HeroBody";d.meshes[n.mesh].primitives.forEach((p,i)=>groups.push({name:n.name+":"+i,node:n.name,body,src:source(p)}));}
 const mapped=new Map();for(const o of overlays)for(const [i,m] of o.sourceMap.entries())mapped.set('M36_Limb_'+o.audit.slot+':'+i,m);
 for(const g of groups){if(g.body){g.reference=g.src;continue;}const m=mapped.get(g.name);if(!m)continue;const ref=source(d.meshes[0].primitives[m.sourcePrimitive]);if(m.vertexIds.length!==g.src.v.length)throw Error('reference vertex count');g.reference={v:m.vertexIds.map(i=>ref.v[i]),ix:g.src.ix};}
 const pairs=[];for(let i=0;i<groups.length;i++)for(let j=scope==='internal'?i:i+1;j<groups.length;j++){const a=groups[i],b=groups[j];if(a.body&&b.body)continue;if(scope==='internal'?a.node!==b.node:a.node===b.node)continue;pairs.push([i,j]);}
 // Exclude triangles sharing a rest-position vertex, including duplicated UV seam vertices.
 const keys=groups.map(g=>{const p=g.src.v.map(v=>v.p.map(x=>Math.round(x*1e6)).join(',')),faces=[];for(let k=0;k<g.src.ix.length;k+=3)faces.push(g.src.ix.slice(k,k+3).map(i=>p[i]));return faces;});
 const byPair=new Map(),clips=[],anchors=d.asset.extras?.m36Rivets?.anchors||[],anchorByFace=new Map();for(const [i,a] of anchors.entries())for(let f=a.firstTriangle;f<a.firstTriangle+a.triangleCount;f++)anchorByFace.set(f,{...a,index:i});
 const buckleFrames=[],buckleAnchors=d.asset.extras?.m36Buckles?.anchors||[],buckleByFace=new Map();for(const a of buckleAnchors)for(let f=a.firstTriangle;f<a.firstTriangle+a.triangleCount;f++)buckleByFace.set(f,a);
 const rivetFrames=[],linkFrames=[],linkAnchors=d.asset.extras?.m36Links?.anchors||[],linkByFace=new Map();for(const [i,a] of linkAnchors.entries())for(let f=a.firstTriangle;f<a.firstTriangle+a.triangleCount;f++)linkByFace.set(f,{...a,index:i});
 for(const clip of d.animations){const time=read(clip.samplers[0].input),end=time[time.length-1];let candidates=0,contacts=0;const worst=[];
 for(let f=0;f<frames;f++){const rivetHits=new Set();let planned=0,unexpected=0,linkPlanned=0,linkUnexpected=0;const linkHits=new Set(),buckleSeats=new Set(),tongueSeats=new Set();let bucklePlanned=0,buckleUnexpected=0;const T=transforms(clip,end*f/(frames-1)),make=s=>{const points=s.v.map(v=>deform(v,T)),tri=[];for(let k=0;k<s.ix.length;k+=3)tri.push(s.ix.slice(k,k+3).map(i=>points[i]));return tri;},meshes=groups.map(g=>make(g.src)),refs=groups.map((g,i)=>g.reference===g.src?meshes[i]:g.reference?make(g.reference):null);
 for(const [i,j] of pairs){const classify=(fa,fb)=>{const a=groups[i],b=groups[j],ar=a.node==='M36_Limb_shoulderRivets',br=b.node==='M36_Limb_shoulderRivets';const al=a.node==='M36_Limb_shoulderLinks',bl=b.node==='M36_Limb_shoulderLinks';const ak=a.node==='M36_Limb_shoulderBuckles',bk=b.node==='M36_Limb_shoulderBuckles';if(ak||bk){const x=buckleByFace.get(ak?fa:fb),other=ak?b:a,otherFace=ak?fb:fa,own=ak?fa:fb;if(ak!==bk&&x&&other.node==='M36_Limb_shoulderLinks'&&own<x.firstTriangle+x.frameCount&&otherFace>=x.linkFirstTriangle+24&&otherFace<x.linkFirstTriangle+48){bucklePlanned++;buckleSeats.add(x.index);}else if(ak&&bk&&x&&buckleByFace.get(fb)===x&&fa<x.firstTriangle+x.frameCount&&fb>=x.firstTriangle+x.frameCount){bucklePlanned++;tongueSeats.add(x.index);}else buckleUnexpected++;return;}if(al||bl){const anchor=linkByFace.get(al?fa:fb),host=al?b:a,face=al?fb:fa,hi=anchor?.hosts.findIndex(h=>host.name==='M36_Limb_'+h.slot+':'+h.side&&face===h.face);if(al!==bl&&anchor&&hi>=0){linkPlanned++;linkHits.add(anchor.index+':'+hi);}else linkUnexpected++;}if(!ar&&!br)return;const anchor=anchorByFace.get(ar?fa:fb),host=ar?b:a,face=ar?fb:fa;if(ar!==br&&anchor&&host.name==='M36_Limb_'+anchor.slot+':'+anchor.side&&face===anchor.face){planned++;rivetHits.add(anchor.index);}else unexpected++;};const r=meshContacts(meshes[i],meshes[j],.055,refs[i],refs[j],scope==='internal'?(a,b)=>(i===j&&a>=b)||keys[i][a].some(x=>keys[j][b].includes(x)):null,classify);candidates+=r.candidates;contacts+=r.contacts;const name=groups[i].name+" / "+groups[j].name,rec=byPair.get(name)||{pair:name,candidates:0,contacts:0,framesWithContact:0,maxContacts:0,inherited:0,novel:0,unclassified:0,example:null};rec.candidates+=r.candidates;rec.contacts+=r.contacts;rec.inherited+=r.inherited;rec.novel+=r.novel;rec.unclassified+=r.unclassified;if(r.contacts){rec.framesWithContact++;if(r.contacts>rec.maxContacts){rec.maxContacts=r.contacts;rec.example={clip:clip.name,time:end*f/(frames-1),triangles:r.examples};}}byPair.set(name,rec);if(r.contacts)worst.push({pair:name,frame:f,contacts:r.contacts});}
 if(buckleAnchors.length)buckleFrames.push({clip:clip.name,frame:f,planned:bucklePlanned,unexpected:buckleUnexpected,seated:buckleSeats.size,tongues:tongueSeats.size});
 if(linkAnchors.length)linkFrames.push({clip:clip.name,frame:f,planned:linkPlanned,unexpected:linkUnexpected,seated:linkHits.size,anchors:linkAnchors.length*2});
 if(anchors.length)rivetFrames.push({clip:clip.name,frame:f,planned,unexpected,seated:rivetHits.size,anchors:anchors.length});
 }
 clips.push({clip:clip.name,frames,candidates,contacts,worst:worst.sort((a,b)=>b.contacts-a.contacts).slice(0,3)});
 }
 return {scope,buckleFrames,rivetFrames,linkFrames,framesPerClip:frames,groupCount:groups.length,pairCount:pairs.length,clips,pairs:[...byPair.values()].filter(r=>r.contacts).sort((a,b)=>b.contacts-a.contacts),limits:scope==="internal"?"same-node surface contacts, shared rest-position vertices excluded; includes intentional plate/layer overlap; no penetration depth or continuous time":"surface triangle SAT with 0.1 micrometre tolerance, includes touching; excludes within-node self-contact, body/body, separate head/hair and props, intervals between samples and enclosed volume without surface contact"};
}
export function contactSelfTest(){const a=[[0,0,0],[1,0,0],[0,1,0]], cases=[["crossing",[[.2,.2,-1],[.2,.2,1],[.7,.2,0]],true],["parallel",[[0,0,.01],[1,0,.01],[0,1,.01]],false],["coplanar overlap",[[.2,.2,0],[1,.2,0],[.2,1,0]],true],["coplanar disjoint",[[.8,.8,0],[1,.8,0],[.8,1,0]],false],["touching",[[1,0,0],[2,0,0],[1,1,0]],true]];for(const [name,b,expected] of cases)if(triangleContact(a,b)!==expected||triangleContact(b,a)!==expected)throw Error(name);const g=meshContacts([a],[cases[0][1],cases[1][1]]);if(g.contacts!==1)throw Error("grid");return cases.length+1;}
