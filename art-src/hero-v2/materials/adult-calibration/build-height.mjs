// H04: authoring height atlas only; no final normal map or identity approval.
import fs from 'node:fs';
import crypto from 'node:crypto';
function generate(b,N){
 const d=new DataView(b.buffer,b.byteOffset,b.byteLength),n=d.getUint32(12,true),j=JSON.parse(String.fromCharCode(...b.subarray(20,20+n)).trim()),start=28+n;
 if(d.getUint32(0,true)!==0x46546c67||j.materials[0].name!=="H_Skin")throw Error("wrong GLB");
 const p=j.meshes[0].primitives[0];
 function read(i){const ac=j.accessors[i],bv=j.bufferViews[ac.bufferView],num={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[ac.type],size={5121:1,5123:2,5125:4,5126:4}[ac.componentType],get={5121:"getUint8",5123:"getUint16",5125:"getUint32",5126:"getFloat32"}[ac.componentType];if(!num||!size||ac.normalized||ac.sparse)throw Error("unsupported accessor");const offset=start+(bv.byteOffset||0)+(ac.byteOffset||0),stride=bv.byteStride||num*size;return Array.from({length:ac.count},(_,k)=>Array.from({length:num},(_,q)=>d[get](offset+k*stride+q*size,true)))}
 const pos=read(p.attributes.POSITION),uv=read(p.attributes.TEXCOORD_0),ji=read(p.attributes.JOINTS_0),w=read(p.attributes.WEIGHTS_0),idx=read(p.indices).flat(),jn=j.skins[0].joints.map(i=>j.nodes[i].name);
 if(idx.length!==26756*3||pos.length!==14517)throw Error("wrong mesh");
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), mix=(a,b,t)=>a+(b-a)*t;
 const hash=(x,y,z)=>{let h=(Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647))>>>0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
 function noise(x,y,z){let i=Math.floor(x),k=Math.floor(y),l=Math.floor(z),a=x-i,b=y-k,c=z-l;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);return mix(mix(mix(hash(i,k,l),hash(i+1,k,l),a),mix(hash(i,k+1,l),hash(i+1,k+1,l),a),b),mix(mix(hash(i,k,l+1),hash(i+1,k,l+1),a),mix(hash(i,k+1,l+1),hash(i+1,k+1,l+1),a),b),c)*2-1}
 const gauss=(x,s)=>Math.exp(-0.5*(x/s)**2);
 const weights=ji.map((v,i)=>{let head=0,ext=0;for(let q=0;q<4;q++){const name=jn[v[q]];if(name==="head")head+=w[i][q];if(/^(hand|thumb|index|middle|ring|pinky|foot|ball)_/.test(name))ext+=w[i][q]}return [head,ext]});
 const fields=[new Uint8Array(N*N).fill(128)],filled=new Uint8Array(N*N);
 const heightPalette=Array.from({length:256},(_,i)=>[i,i,i]);
 let covered=0,overlap=0;
 for(let i=0;i<idx.length;i+=3){const ids=idx.slice(i,i+3),q=ids.map(k=>uv[k].map(v=>v*N)),[A,B,C]=q;
 const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-12)throw Error("degenerate UV");
 const loX=clamp(Math.ceil(Math.min(...q.map(v=>v[0]))-.5),0,N-1),hiX=clamp(Math.floor(Math.max(...q.map(v=>v[0]))-.5),0,N-1),loY=clamp(Math.ceil(Math.min(...q.map(v=>v[1]))-.5),0,N-1),hiY=clamp(Math.floor(Math.max(...q.map(v=>v[1]))-.5),0,N-1);
 for(let y=loY;y<=hiY;y++)for(let x=loX;x<=hiX;x++){const X=x+.5,Y=y+.5,a=((B[1]-C[1])*(X-C[0])+(C[0]-B[0])*(Y-C[1]))/den,c=((C[1]-A[1])*(X-C[0])+(A[0]-C[0])*(Y-C[1]))/den,e=1-a-c;if(Math.min(a,c,e)<-1e-9)continue;const k=y*N+x;if(filled[k]){if(Math.min(a,c,e)>1e-9)overlap++;continue}
 const pp=ids.map(v=>pos[v]),ww=ids.map(v=>weights[v]),v=pp[0].map((z,l)=>a*z+c*pp[1][l]+e*pp[2][l]),head=a*ww[0][0]+c*ww[1][0]+e*ww[2][0],ext=a*ww[0][1]+c*ww[1][1]+e*ww[2][1], [px,py,pz]=v;
 const n1=noise(px*80,py*80,pz*80),n2=noise(px*190,py*190,pz*190),n3=noise(px*320,py*320,pz*320);
 // Physical height +/- 0.12mm mapped to 0..255; not photographed pores.
 const mm=(.033*n1+.027*n2+.016*n3)*(1-.25*head+.10*ext);
 fields[0][k]=Math.round(clamp((mm/.24+.5)*255,0,255));
 filled[k]=1;covered++;
 }}
 // Multi-source Manhattan dilation, keeps unpainted padding from contaminating normal mip levels.
 let frontier=[];for(let k=0;k<filled.length;k++)if(filled[k]){const x=k%N,y=k/N|0;if((x>0&&!filled[k-1])||(x+1<N&&!filled[k+1])||(y>0&&!filled[k-N])||(y+1<N&&!filled[k+N]))frontier.push(k)}
 let padded=0;for(let ring=0;ring<32;ring++){let next=[];for(const k of frontier){let x=k%N,y=k/N|0;for(const q of [x>0?k-1:-1,x+1<N?k+1:-1,y>0?k-N:-1,y+1<N?k+N:-1])if(q>=0&&!filled[q]){for(const f of fields)f[q]=f[k];filled[q]=2;next.push(q);padded++}}frontier=next}
 return {fields,palettes:[heightPalette],covered,padded,overlap,N};
}
function png(field,palette,N){const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];const crcTable=Array.from({length:256},(_,x)=>{for(let k=0;k<8;k++)x=x&1?(x>>>1)^0xedb88320:x>>>1;return x>>>0});function chunk(name,data){const type=Array.from(name,x=>x.charCodeAt(0));let c=0xffffffff;for(const v of type)c=(c>>>8)^crcTable[(c^v)&255];for(const v of data)c=(c>>>8)^crcTable[(c^v)&255];return [...be(data.length),...type,...data,...be((c^0xffffffff)>>>0)]}
 // Fixed-Huffman DEFLATE, with exact repeated-byte runs at distance 1.
 let raw=new Uint8Array(N*(N+1));for(let y=0;y<N;y++)raw.set(field.subarray(y*N,(y+1)*N),y*(N+1)+1);
 let z=[0x78,0x01],bits=0,nb=0;function put(v,k){bits|=v<<nb;nb+=k;while(nb>=8){z.push(bits&255);bits>>>=8;nb-=8}}function rev(v,k){let t=0;for(let i=0;i<k;i++)t=(t<<1)|((v>>i)&1);return t}function sym(v){if(v<144)put(rev(48+v,8),8);else if(v<256)put(rev(400+v-144,9),9);else if(v<280)put(rev(v-256,7),7);else put(rev(192+v-280,8),8)}
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 put(1,1);put(1,2);for(let i=0;i<raw.length;){let run=0;if(i&&raw[i]===raw[i-1])while(run<258&&i+run<raw.length&&raw[i+run]===raw[i-1])run++;if(run>=3){let q=lb.length-1;while(lb[q]>run)q--;sym(257+q);put(run-lb[q],le[q]);put(0,5);i+=run}else{sym(raw[i]);i++}}sym(256);if(nb)z.push(bits&255);let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521}z.push(...be((b<<16)|a));
 const out=[137,80,78,71,13,10,26,10];out.push(...chunk("IHDR",[...be(N),...be(N),8,3,0,0,0]));out.push(...chunk("PLTE",palette.flat()));for(let i=0;i<z.length;i+=32000)out.push(...chunk("IDAT",z.slice(i,i+32000)));out.push(...chunk("IEND",[]));return Uint8Array.from(out)
}

const [src,out]=process.argv.slice(2); if(!src||!out)throw Error('usage: node build-height.mjs input.glb new-height.png');const b=fs.readFileSync(src);if(crypto.createHash('sha256').update(b).digest('hex')!=='d88b02511591ea4d79cd28ce8512f0ac9691e42fa1fb55c4640d3f50ff247faa')throw Error('wrong GLB');const g=generate(b,2048);fs.writeFileSync(out,png(g.fields[0],g.palettes[0],2048),{flag:'wx'});
