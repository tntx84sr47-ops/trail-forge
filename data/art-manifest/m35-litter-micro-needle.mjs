// M35-LIT-09: metric, curved litter needles. Five stable blades, three explicit LODs; no runtime changes.
import {detailTangents} from "./m35-textured-detail-gltf.mjs";
export function curvedNeedleTuft(seed=42,lod=0,style="dry"){
 if(!Number.isSafeInteger(seed)||![0,1,2].includes(lod)||!["dry","curled","broken"].includes(style))throw Error("invalid needle tuft");
 const rows=[4,3,1][lod],crossRows=lod===0?3:2,positions=[],uv=[],indices=[],colors=[],blades=[];
 let state=seed>>>0;const rnd=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,k)=>v-b[k]);
 for(let k=0;k<5;k++){
 const angle=k*2.399963+(rnd()-.5)*.8,dx=Math.cos(angle),dz=Math.sin(angle),sx=-dz,sz=dx,baseX=(rnd()-.5)*.006,baseZ=(rnd()-.5)*.006,baseY=.0015+rnd()*.001;
 const length=(.064+.048*rnd())*(style==="broken"?.50+.35*rnd():1),width=.00065+.00045*rnd(),bend=(rnd()-.5)*(style==="curled"?.036:.018),lift=(.004+.007*rnd())*(style==="curled"?1.8:1);
 const center=t=>[baseX+dx*length*t+sx*bend*Math.sin(Math.PI*t),baseY+.003*t+lift*Math.sin(Math.PI*t)+.004*t*t,baseZ+dz*length*t+sz*bend*Math.sin(Math.PI*t)];
 function arc(t){let sum=0,prev=center(0);for(let j=1;j<=16;j++){const p=center(t*j/16);sum+=Math.hypot(...sub(p,prev));prev=p}return sum}
 const start=positions.length/3,firstIndex=indices.length,ring=[];
 for(let j=0;j<rows;j++){const t=j/rows,c=center(t),D=[dx*length+sx*bend*Math.PI*Math.cos(Math.PI*t),dz*length+sz*bend*Math.PI*Math.cos(Math.PI*t)],len=Math.hypot(...D),P=[-D[1]/len,D[0]/len],w=width*(1-.76*t),r=[];
 for(let m=0;m<crossRows;m++){const a=m/(crossRows-1)*2-1;r.push(positions.length/3);positions.push(c[0]+P[0]*w*a,c[1]+(crossRows===3&&m===1?w*.48:0),c[2]+P[1]*w*a);uv.push(arc(t)/.06,.5+.14*a);colors.push(.30,.19,.071)}ring.push(r)}
 const tip=positions.length/3,tipP=center(1);positions.push(...tipP);uv.push(arc(1)/.06,.5);colors.push(.26,.15,.052);
 for(let j=0;j<rows-1;j++)for(let m=0;m<crossRows-1;m++){const a=ring[j][m],b=ring[j][m+1],c=ring[j+1][m],d=ring[j+1][m+1];indices.push(a,b,c,b,d,c)}
 for(let m=0;m<crossRows-1;m++)indices.push(ring.at(-1)[m],ring.at(-1)[m+1],tip);
 blades.push({start,vertexCount:positions.length/3-start,firstIndex,indexCount:indices.length-firstIndex,base:center(0),tip:tipP,length,tipU:arc(1)/.06});
 }
 const acc=positions.map(()=>0),p=i=>positions.slice(i*3,i*3+3);
 for(let i=0;i<indices.length;i+=3){const ids=indices.slice(i,i+3),[a,b,c]=ids.map(p),n=cross(sub(b,a),sub(c,a));for(const id of ids)for(let k=0;k<3;k++)acc[id*3+k]+=n[k]}
 const normals=[];for(let i=0;i<acc.length;i+=3){const n=acc.slice(i,i+3),l=Math.hypot(...n);if(l<1e-12)throw Error("zero normal");normals.push(...n.map(v=>v/l))}
 return {seed,lod,style,positions,normals,uv,indices,colors,blades,seams:[],doubleSided:true};
}
export function auditCurvedNeedleTuft(m){
 const p=i=>m.positions.slice(i*3,i*3+3),sub=(a,b)=>a.map((v,k)=>v-b[k]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
 let checks=0,minArea=Infinity;const ok=(v,s)=>{checks++;if(!v)throw Error(s+" "+m.seed+" "+m.lod+" "+m.style)};
 ok(m.blades.length===5,"blades");ok(m.indices.length/3===[70,25,5][m.lod],"triangle budget");
 for(const b of m.blades){
 const edges=new Map(),used=new Set();for(let i=b.firstIndex;i<b.firstIndex+b.indexCount;i+=3){const ids=m.indices.slice(i,i+3),[a,c,d]=ids.map(p),n=cross(sub(c,a),sub(d,a));const area=Math.hypot(...n)/2;minArea=Math.min(minArea,area);ok(area>1e-10&&n[1]>0,"upward nondegenerate");for(const id of ids){ok(id>=b.start&&id<b.start+b.vertexCount,"blade index");used.add(id)}for(let k=0;k<3;k++){const x=ids[k],y=ids[(k+1)%3],key=[Math.min(x,y),Math.max(x,y)].join(",");if(!edges.has(key))edges.set(key,[]);edges.get(key).push(x<y?1:-1)}}
 ok(used.size===b.vertexCount,"unreferenced");for(const v of edges.values())ok(v.length===1||v.length===2&&v[0]+v[1]===0,"edge orientation");ok(used.size-edges.size+b.indexCount/3===1,"disk topology");}
 const t=detailTangents(m);ok(t.degenerate===0&&t.fallback===0,"tangent");
 for(let i=0;i<m.positions.length/3;i++){const n=m.normals.slice(i*3,i*3+3),q=t.tangents.slice(i*4,i*4+3);ok(p(i).every(Number.isFinite),"finite");ok(Math.abs(Math.hypot(...n)-1)<1e-8&&Math.abs(Math.hypot(...q)-1)<1e-8&&Math.abs(dot(n,q))<1e-8,"normal tangent frame");ok(m.uv[i*2]>=0&&m.uv[i*2+1]>=0&&m.uv[i*2+1]<=1,"uv")}
 return {checks,triangles:m.indices.length/3,vertices:m.positions.length/3,minArea};
}
