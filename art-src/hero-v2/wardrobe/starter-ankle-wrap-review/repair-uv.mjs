// H08 repair exact original GLBs without geometric changes.
function repair(input,side){
 const req=(v,m)=>{if(!v)throw Error(m)},sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),norm=a=>Math.hypot(...a),unit=a=>a.map(v=>v/norm(a)),det=(a,b)=>a[0]*b[1]-a[1]*b[0];
 const dv=new DataView(input.buffer,input.byteOffset,input.byteLength),jn=dv.getUint32(12,true),g=JSON.parse(String.fromCharCode(...input.slice(20,20+jn))),bin=28+jn;
 req(dv.getUint32(0,true)===0x46546c67&&g.nodes[0].name==="H08_AnkleWrap_"+side,"source header");
 function acc(i,k){let a=g.accessors[i],v=g.bufferViews[a.bufferView],o=bin+(v.byteOffset||0)+(a.byteOffset||0),size=a.componentType===5126?4:2;return Array.from({length:a.count},(_,j)=>Array.from({length:k},(_,l)=>size===4?dv.getFloat32(o+(j*k+l)*size,true):dv.getUint16(o+(j*k+l)*size,true)))}
 const P=acc(0,3),N=acc(1,3),UV=acc(2,2),I=acc(3,1).flat(),F=Array.from({length:I.length/3},(_,i)=>I.slice(3*i,3*i+3));
 req(P.length===7695&&F.length===14360,"source geometry count");
 function metrics(p,n,uv,faces){let deg=0,bad=0,minDot=1,minUV=Infinity,minArea=Infinity;for(let f of faces){const [a,b,c]=f.map(i=>p[i]),q=cross(sub(b,a),sub(c,a)),area=norm(q)/2;req(area>1e-12,"zero geom");minArea=Math.min(minArea,area);const t=f.map(i=>uv[i]),u=Math.abs(det(sub(t[1],t[0]),sub(t[2],t[0])))/2;minUV=Math.min(minUV,u);if(u<1e-12)deg++;let z=unit(f.map(i=>n[i]).reduce((s,v)=>s.map((x,k)=>x+v[k]),[0,0,0])),d=dot(unit(q),z);if(d<0)bad++;minDot=Math.min(minDot,d)}return {degenerate_uv:deg,negative_face_normal:bad,min_normal_dot:minDot,min_uv_area:minUV,min_triangle_area_m2:minArea}}
 const before=metrics(P,N,UV,F);req(before.degenerate_uv===1048,"expected defect count");
 const pos=[],uv=[],ns=[],out=[],source=[],lookup=new Map(),K=15,steps=512,cols=6;
 function group(i){if(i>=steps*14*2)return i<steps*14*2+12?"cap0":"cap1";let k=Math.floor(i/2)%14;return k<6?"outer":k===6?"edgeHigh":k<13?"inner":"edgeLow"}
 function param(id,gr){let j=Math.floor(id/K),k=id%K,h=k%14,u=h<=6?h:13-h,layer=h<=6?1:0,along=UV[id][1];if(gr==="outer"||gr==="inner"){return [u/6*.018/.064,along]}if(gr==="edgeHigh"||gr==="edgeLow")return [layer*.00027/.064,along];return [u/6*.018/.064,layer*.00027/.064]}
 // Keep physical surface islands distinct at folds and caps; positions are exact original floats.
 function vert(id,gr){let key=id+":"+gr;if(!lookup.has(key)){lookup.set(key,pos.length);pos.push(P[id].slice());uv.push(param(id,gr));source.push(id);ns.push([0,0,0])}return lookup.get(key)}
 for(let i=0;i<F.length;i++){let gr=group(i),f=F[i].map(id=>vert(id,gr));out.push(f);let q=cross(sub(pos[f[1]],pos[f[0]]),sub(pos[f[2]],pos[f[0]]));for(let j of f)for(let k=0;k<3;k++)ns[j][k]+=q[k]}
 for(let i=0;i<ns.length;i++){req(norm(ns[i])>0,"normal zero");ns[i]=unit(ns[i])}
 // At highly folded corners, split any triangle whose averaged vertex normal faces away
 // or whose individual corner normal is almost tangent. Preserve its exact geometry and UVs.
 let flatFaces=0;
 for(let i=0;i<out.length;i++){let f=out[i],n=unit(cross(sub(pos[f[1]],pos[f[0]]),sub(pos[f[2]],pos[f[0]])));if(f.some(j=>dot(ns[j],n)<.1)){flatFaces++;out[i]=f.map(j=>{let a=pos.length;pos.push(pos[j].slice());uv.push(uv[j].slice());ns.push(n.slice());source.push(source[j]);return a})}}
 // Remove now-unused entries, retaining exact face order.
 let used=[...new Set(out.flat())].sort((a,b)=>a-b),remap=new Map(used.map((v,i)=>[v,i])),p=used.map(i=>pos[i]),u=used.map(i=>uv[i]),n=used.map(i=>ns[i]),src=used.map(i=>source[i]),f=out.map(q=>q.map(i=>remap.get(i)));
 req(f.every((q,i)=>q.every((v,j)=>src[v]===F[i][j]&&p[v].every((a,k)=>a===P[F[i][j]][k]))),"changed geometry");
 let after=metrics(p,n,u,f);req(after.degenerate_uv===0&&after.negative_face_normal===0&&after.min_normal_dot>0,"repair gate");
 const arrays=[new Float32Array(p.flat()),new Float32Array(n.flat()),new Float32Array(u.flat()),new Uint16Array(f.flat())],views=[],access=[];let bytes=0;req(p.length<65536,"index range");
 for(let i=0;i<4;i++){let a=arrays[i];views.push({buffer:0,byteOffset:bytes,byteLength:a.byteLength,target:i===3?34963:34962});access.push({bufferView:i,componentType:i===3?5123:5126,count:a.length/[3,3,2,1][i],type:["VEC3","VEC3","VEC2","SCALAR"][i],...(i===0?{min:g.accessors[0].min,max:g.accessors[0].max}:{})});bytes+=a.byteLength}
 const json=JSON.stringify({...g,asset:{version:"2.0",generator:"H08 wrap physical UV/normal repair"},buffers:[{byteLength:bytes}],bufferViews:views,accessors:access}),jlen=(json.length+3)&~3,blen=(bytes+3)&~3,res=new Uint8Array(28+jlen+blen),d=new DataView(res.buffer);d.setUint32(0,0x46546c67,true);d.setUint32(4,2,true);d.setUint32(8,res.length,true);d.setUint32(12,jlen,true);d.setUint32(16,0x4e4f534a,true);res.fill(32,20,20+jlen);for(let i=0;i<json.length;i++)res[20+i]=json.charCodeAt(i);d.setUint32(20+jlen,blen,true);d.setUint32(24+jlen,0x004e4942,true);let offset=28+jlen;for(let a of arrays){res.set(new Uint8Array(a.buffer),offset);offset+=a.byteLength}
 // Verify actual binary bytes, not only pre-quantized data.
 const px=Array.from({length:p.length},(_,i)=>[0,1,2].map(k=>d.getFloat32(28+jlen+(i*3+k)*4,true))),nx=Array.from({length:p.length},(_,i)=>[0,1,2].map(k=>d.getFloat32(28+jlen+views[1].byteOffset+(i*3+k)*4,true))),ux=Array.from({length:p.length},(_,i)=>[0,1].map(k=>d.getFloat32(28+jlen+views[2].byteOffset+(i*2+k)*4,true))),fx=f.map((_,i)=>[0,1,2].map(k=>d.getUint16(28+jlen+views[3].byteOffset+(i*3+k)*2,true)));
 after=metrics(px,nx,ux,fx);req(after.degenerate_uv===0&&after.negative_face_normal===0&&fx.every((q,i)=>q.every((v,j)=>px[v].every((x,k)=>x===P[F[i][j]][k]))),"binary repair");
 return {res,stats:{side,before,after,source_vertices:P.length,repaired_vertices:p.length,triangles:F.length,flat_corner_fallback_faces:flatFaces,exact_triangle_position_order:true,maximum_position_change_m:0,bytes:res.length}};
}
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import {createHash} from 'node:crypto';import {join} from 'node:path';const [l,r,out]=process.argv.slice(2);if(!out)throw Error('usage: WRAP_L.glb WRAP_R.glb OUT');const paths=[l,r],sides=['L','R'],pins=['0cf945e8966bb472d495375b6d30fb88557727d8','98a3cd46423237f59a55b2709729c80268c9ae8b'];mkdirSync(out,{recursive:true});for(let i=0;i<2;i++){const raw=readFileSync(paths[i]);if(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex')!==pins[i])throw Error('source pin');const x=repair(raw,sides[i]);writeFileSync(join(out,'wrap-'+sides[i]+'-uv-fixed.glb'),x.res);console.log(JSON.stringify(x.stats));}
