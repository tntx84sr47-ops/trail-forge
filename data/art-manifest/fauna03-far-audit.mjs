import {farSource,makeFarFauna,exportFarFauna,farClips} from "./fauna03-far-gltf.mjs";
import {buildFarPoseTable,sampleFarPose,faunaLodAdvice,faunaPaletteKey} from "./fauna03-lod-policy.mjs";
import {deerSkin} from "./fauna02-deer-motion.mjs";
import {deerCrossings} from "./fauna02-deer-crossings.mjs";
export function auditFar(d){
 let checks=0,poseSamples=0,crossingFrames=0;const ok=(x,m)=>{checks++;if(!x)throw Error(m);},rows=[];
 function mask(m,az,scale,center){const size=128,mask=new Uint8Array(size*size),p=[];for(let i=0;i<m.positions.length;i+=3){let [x,y,z]=m.positions.slice(i,i+3).map((v,k)=>v-center[k]);p.push([64+(z*Math.sin(az)-x*Math.cos(az))*scale,92-y*scale]);}
 for(let i=0;i<m.indices.length;i+=3){const [a,b,c]=m.indices.slice(i,i+3).map(k=>p[k]),den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<1e-8)continue;
 for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<=Math.min(size-1,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<=Math.min(size-1,Math.ceil(Math.max(a[0],b[0],c[0])));x++){const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den;if(u>=0&&v>=0&&u+v<=1)mask[y*size+x]=1;}}
 return mask;}
 for(const kind of ["deer","boar","raccoon"]){const s=d.farSource(kind),base=s.build("mid"),m=d.makeFarFauna(kind),N=m.positions.length/3,edges=new Map(),g=d.exportFarFauna(kind),height=Math.max(...base.positions.filter((_,i)=>i%3===1));ok(m.indices.length<base.indices.length*.66,"tri budget");ok(g.animations.length===4&&!g.images&&g.extras.kind===kind,"far gltf");ok(JSON.stringify(base.bones)===JSON.stringify(m.bones),"same rig");
 for(let i=0;i<N;i++){const j=m.sourceVertices[i];for(const [k,n] of [["positions",3],["normals",3],["joints",4],["weights",4]])ok(m[k].slice(i*n,i*n+n).every((x,q)=>x===base[k][j*n+q]),"source "+k);ok(m.colors.slice(i*3,i*3+3).every(x=>x>=0&&x<=1),"color");}
 for(let i=0;i<m.indices.length;i+=3)for(let k=0;k<3;k++){const a=m.indices[i+k],b=m.indices[i+(k+1)%3],key=Math.min(a,b)+":"+Math.max(a,b),v=edges.get(key)??[0,0];v[0]++;v[1]+=a<b?1:-1;edges.set(key,v);}for(const e of edges.values())ok(e[0]===2&&e[1]===0,"manifold");ok(N-edges.size+m.indices.length/3===(kind==="boar"?6:2),"Euler");
 const parts=m.parts?m.parts.map(q=>({...m,indices:m.indices.slice(q.start*3,(q.start+q.count)*3)})):[m];for(const part of parts)ok(d.deerCrossings(part,m.positions).length===0,"bind cross");
 let maxExactPen=0;const hzRows=[];for(const hz of [15,20,30]){let err=0,pen=0;for(const clip of d.farClips){const table=d.buildFarPoseTable(m,clip,hz);for(let i=0;i<96;i++){const phase=i/96,p=s.pose(m,clip,phase),a=d.deerSkin(m,p),v=d.deerSkin(m,d.sampleFarPose(table,phase));poseSamples++;
 for(let j=0;j<v.positions.length;j+=3){err=Math.max(err,Math.hypot(...v.positions.slice(j,j+3).map((x,k)=>x-a.positions[j+k])));pen=Math.max(pen,-v.positions[j+1]);maxExactPen=Math.max(maxExactPen,-a.positions[j+1]);}
 if(i%4===0){crossingFrames++;for(const part of parts)ok(d.deerCrossings(part,v.positions).length===0,"cached crossing "+kind);}
 if(hz===30){for(const l of m.legs){const old=d.deerSkin(base,p).transforms[l.hoof].p;ok(a.transforms[l.hoof].p.every((v,k)=>Math.abs(v-old[k])<1e-10),"exact pivot parity");}}
 }}const pixels=hz===15?20:52;hzRows.push({hz,err,pen,pixelBound:err/height*pixels});}
 ok(maxExactPen<1e-7,"exact ground");const selected=hzRows.find(x=>x.hz===(kind==="deer"?20:30));ok(hzRows[0].pixelBound<1.2&&selected.pixelBound<1.2,"projected cache error");
 let minIou=1;for(let i=0;i<8;i++){const az=i*Math.PI/4,a=mask(base,az,52/height,[0,0,0]),b=mask(m,az,52/height,[0,0,0]);let u=0,v=0;for(let j=0;j<a.length;j++){u+=a[j]||b[j];v+=a[j]&&b[j];}minIou=Math.min(minIou,v/u);}ok(minIou>.8,"silhouette");
 const keys=new Set(Array.from({length:1000},(_,i)=>d.faunaPaletteKey(kind,i,"far").key));ok(keys.size===3,"bounded palette");
 const advice=(previous,pixels,clip="walk",flat=true,visible=true)=>d.faunaLodAdvice({kind,previous,pixels,clip,flat,visible});
 for(const [previous,pixels,clip,flat,tier] of [["near",110,"walk",true,"near"],["near",90,"walk",true,"mid"],["mid",39,"walk",true,"far"],["far",45,"walk",true,"far"],["far",52,"walk",true,"mid"],["far",10,"inspect",true,"mid"],["far",10,"walk",false,"mid"],["mid",2,"walk",true,"hidden"],["hidden",4,"walk",true,"hidden"],["hidden",6,"walk",true,"far"]])ok(advice(previous,pixels,clip,flat).tier===tier,"LOD boundary");
 rows.push({kind,sourceTriangles:base.indices.length/3,triangles:m.indices.length/3,vertices:N,rejections:m.rejections,height,minIou,cache:hzRows,bytes:g.buffers[0].byteLength,palettes:keys.size});
 }return {checks,poseSamples,crossingFrames,rows};
}
console.log(JSON.stringify(auditFar({farSource,makeFarFauna,exportFarFauna,deerSkin,deerCrossings,farClips,buildFarPoseTable,sampleFarPose,faunaLodAdvice,faunaPaletteKey}),null,2));
