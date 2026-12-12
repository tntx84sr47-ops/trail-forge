// Exact father-a current GLB skin appearance transfer, not a selection or final art.
import fs from 'node:fs';
import crypto from 'node:crypto';
function bake(b,N=1024){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength);if(d.getUint32(0,true)!==0x46546c67||d.getUint32(4,true)!==2||d.getUint32(8,true)!==b.length)throw Error("GLB");
 const n=d.getUint32(12,true);let js="";for(let i=20;i<20+n;i+=8192)js+=String.fromCharCode(...b.subarray(i,Math.min(i+8192,20+n)));const j=JSON.parse(js),bin=28+n;
 const p=j.meshes.find(m=>m.name==="H_Body").primitives.find(p=>j.materials[p.material].name==="H_Skin"),mat=j.materials[p.material].pbrMetallicRoughness;
 if(mat.baseColorTexture||!p.attributes.COLOR_0||mat.baseColorFactor[3]!==1)throw Error("unexpected skin material");
 function acc(id,dim,type){const a=j.accessors[id],v=j.bufferViews[a.bufferView],sz=type===5126?4:2;if(a.componentType!==type||a.sparse||v.buffer!==0||v.byteStride&&v.byteStride!==dim*sz)throw Error("layout");const off=bin+(v.byteOffset||0)+(a.byteOffset||0);return Array.from({length:a.count},(_,i)=>Array.from({length:dim},(_,k)=>type===5126?d.getFloat32(off+(i*dim+k)*sz,true):d.getUint16(off+(i*dim+k)*sz,true)))}
 const uv=acc(p.attributes.TEXCOORD_0,2,5126),col=acc(p.attributes.COLOR_0,3,5126),ix=acc(p.indices,1,5123).flat();if(uv.length!==14517||col.length!==uv.length||ix.length!==80268)throw Error("counts");
 const srgb=x=>x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const rgb=new Uint8Array(N*N*3),mask=new Uint8Array(N*N);let covered=0,overlap=0,deg=0;
 for(let i=0;i<rgb.length;i+=3)for(let c=0;c<3;c++)rgb[i+c]=Math.round(255*srgb(mat.baseColorFactor[c]));
 for(let i=0;i<ix.length;i+=3){const ids=ix.slice(i,i+3),[A,B,C]=ids.map(k=>uv[k].map(v=>v*N)),[ca,cb,cc]=ids.map(k=>col[k]),den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-12){deg++;continue}
 for(let y=clamp(Math.ceil(Math.min(A[1],B[1],C[1])-.5),0,N-1);y<=clamp(Math.floor(Math.max(A[1],B[1],C[1])-.5),0,N-1);y++)for(let x=clamp(Math.ceil(Math.min(A[0],B[0],C[0])-.5),0,N-1);x<=clamp(Math.floor(Math.max(A[0],B[0],C[0])-.5),0,N-1);x++){const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-9)continue;const k=y*N+x;if(mask[k]){if(Math.min(a,b,c)>1e-9)overlap++;continue}for(let t=0;t<3;t++)rgb[k*3+t]=Math.round(255*srgb(clamp(mat.baseColorFactor[t]*(a*ca[t]+b*cb[t]+c*cc[t]),0,1)));mask[k]=1;covered++}}
 if(deg||overlap)throw Error("UV overlap/degenerate "+overlap+"/"+deg);
 let frontier=[];for(let k=0;k<mask.length;k++)if(mask[k]){let x=k%N,y=k/N|0;if((x&&!mask[k-1])||(x+1<N&&!mask[k+1])||(y&&!mask[k-N])||(y+1<N&&!mask[k+N]))frontier.push(k)}
 let padded=0;for(let t=0;t<16;t++){let next=[];for(const k of frontier){let x=k%N,y=k/N|0;for(const q of [x?k-1:-1,x+1<N?k+1:-1,y?k-N:-1,y+1<N?k+N:-1])if(q>=0&&!mask[q]){rgb.set(rgb.subarray(k*3,k*3+3),q*3);mask[q]=2;next.push(q);padded++}}frontier=next}
 const histogram=new Map;for(let k=0;k<rgb.length;k+=3){let v=(rgb[k]<<16)|(rgb[k+1]<<8)|rgb[k+2];histogram.set(v,(histogram.get(v)||0)+1)}
 // Weighted median-cut in 8-bit sRGB; preserve actual tint rather than re-authoring it.
 const pts=Array.from(histogram,([v,w])=>({c:[v>>16,v>>8&255,v&255],w,v})),boxes=[pts];
 function info(a){const mins=[255,255,255],maxs=[0,0,0];let w=0;for(const p of a){w+=p.w;for(let c=0;c<3;c++){mins[c]=Math.min(mins[c],p.c[c]);maxs[c]=Math.max(maxs[c],p.c[c])}}let ranges=maxs.map((v,i)=>v-mins[i]),axis=ranges.indexOf(Math.max(...ranges));return {w,axis,score:a.length>1?ranges[axis]*Math.sqrt(w):0}}
 while(boxes.length<256){let best=-1,score=0;for(let i=0;i<boxes.length;i++){let s=info(boxes[i]).score;if(s>score){best=i;score=s}}if(best<0)break;let a=boxes[best],{axis,w}=info(a);a.sort((p,q)=>p.c[axis]-q.c[axis]||p.v-q.v);let sum=0,i=0;while(i<a.length-1&&sum<w/2)sum+=a[i++].w;i=Math.max(1,Math.min(a.length-1,i));boxes.splice(best,1,a.slice(0,i),a.slice(i))}
 const palette=boxes.map(a=>{let w=a.reduce((s,p)=>s+p.w,0);return [0,1,2].map(c=>Math.round(a.reduce((s,p)=>s+p.c[c]*p.w,0)/w))});
 const mapping=new Map;for(const p of pts){let best=0,err=Infinity;for(let i=0;i<palette.length;i++){let q=palette[i],e=q.reduce((s,v,c)=>s+(v-p.c[c])**2,0);if(e<err){err=e;best=i}}mapping.set(p.v,best)}
 const field=new Uint8Array(N*N);let maxError=0,sumSq=0;const ranges=[[255,0],[255,0],[255,0]];
 for(let k=0;k<field.length;k++){let a=k*3,v=rgb[a]<<16|rgb[a+1]<<8|rgb[a+2];field[k]=mapping.get(v);if(mask[k]===1)for(let c=0;c<3;c++){let e=Math.abs(rgb[a+c]-palette[field[k]][c]);maxError=Math.max(maxError,e);sumSq+=e*e;ranges[c][0]=Math.min(ranges[c][0],rgb[a+c]);ranges[c][1]=Math.max(ranges[c][1],rgb[a+c])}}
 return {field,palette,N,covered,padded,overlap,deg,unique:histogram.size,maxError,rmse:Math.sqrt(sumSq/(covered*3)),ranges,factor:mat.baseColorFactor};
}
function png(field,palette,N){const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];const crcTable=Array.from({length:256},(_,x)=>{for(let k=0;k<8;k++)x=x&1?(x>>>1)^0xedb88320:x>>>1;return x>>>0});function chunk(name,data){const type=Array.from(name,x=>x.charCodeAt(0));let c=0xffffffff;for(const v of type)c=(c>>>8)^crcTable[(c^v)&255];for(const v of data)c=(c>>>8)^crcTable[(c^v)&255];return [...be(data.length),...type,...data,...be((c^0xffffffff)>>>0)]}
 // Fixed-Huffman DEFLATE, with exact repeated-byte runs at distance 1.
 let raw=new Uint8Array(N*(N+1));for(let y=0;y<N;y++)raw.set(field.subarray(y*N,(y+1)*N),y*(N+1)+1);
 let z=[0x78,0x01],bits=0,nb=0;function put(v,k){bits|=v<<nb;nb+=k;while(nb>=8){z.push(bits&255);bits>>>=8;nb-=8}}function rev(v,k){let t=0;for(let i=0;i<k;i++)t=(t<<1)|((v>>i)&1);return t}function sym(v){if(v<144)put(rev(48+v,8),8);else if(v<256)put(rev(400+v-144,9),9);else if(v<280)put(rev(v-256,7),7);else put(rev(192+v-280,8),8)}
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 put(1,1);put(1,2);for(let i=0;i<raw.length;){let run=0;if(i&&raw[i]===raw[i-1])while(run<258&&i+run<raw.length&&raw[i+run]===raw[i-1])run++;if(run>=3){let q=lb.length-1;while(lb[q]>run)q--;sym(257+q);put(run-lb[q],le[q]);put(0,5);i+=run}else{sym(raw[i]);i++}}sym(256);if(nb)z.push(bits&255);let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521}z.push(...be((b<<16)|a));
 const out=[137,80,78,71,13,10,26,10];out.push(...chunk("IHDR",[...be(N),...be(N),8,3,0,0,0]));out.push(...chunk("PLTE",palette.flat()));for(let i=0;i<z.length;i+=32000)out.push(...chunk("IDAT",z.slice(i,i+32000)));out.push(...chunk("IEND",[]));return Uint8Array.from(out)
}
const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('usage: node bake-existing-tint.mjs source.glb NEW.png');const b=fs.readFileSync(input);if(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!=='213400bab6875dff3e11a3b4f117d18af0497822')throw Error('source GLB mismatch');const g=bake(b);if(g.covered!==654441||g.padded!==128764||g.maxError>4)throw Error('quality gate');fs.writeFileSync(output,png(g.field,g.palette,g.N),{flag:'wx'});
