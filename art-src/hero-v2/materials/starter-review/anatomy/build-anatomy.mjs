// H04 unified facial and hand material review; distal guide is NOT a nail mask.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
function build(obj,raw,support,expression,handFit,N=1024){
 const source=JSON.parse(raw),P=source.positions;
 if(source.recipeCommit!=="c627aa4e1985f0dc46a69ebfc733bb2e22e24491"||source.base!=="d26635e9326e3cca30778fd7b9c00062b03cce09"||P.length!==19158||!P.every(v=>v.length===3&&v.every(Number.isFinite)))throw Error("wrong source");
 const uv=[],faces=[];let group="";
 for(const l of obj.split("\n")){if(l.startsWith("g "))group=l.slice(2).trim();else if(l.startsWith("vt "))uv.push(l.slice(3).trim().split(/\s+/).map(Number));else if(group==="body"&&l.startsWith("f ")){const f=l.slice(2).trim().split(/\s+/).map(s=>s.split("/").slice(0,2).map(x=>Number(x)-1));if(f.length!==4||f.some(v=>v[0]<0||v[0]>=13380||v[1]<0||!uv[v[1]]))throw Error("wrong body face");faces.push([f[0],f[1],f[2]],[f[0],f[2],f[3]])}}
 if(faces.length!==26756)throw Error("wrong triangle count");
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,gauss=(x,s)=>Math.exp(-.5*(x/s)**2);
 function hash(x,y,z){let h=(Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,2147483647))>>>0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295}
 function noise(x,y,z){let i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);return mix(mix(mix(hash(i,j,k),hash(i+1,j,k),a),mix(hash(i,j+1,k),hash(i+1,j+1,k),a),b),mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),a),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),a),b),c)*2-1}
 const sup=JSON.parse(support),expr=JSON.parse(expression);
 if(sup.records.length!==6||expr.coordinateReplayBlob!=="2b578282e8cc616a4884a297d392d73d4f90669b")throw Error("wrong support");
 const W=Array.from({length:4},()=>new Float32Array(13380));
 function accumulate(rows,field,threshold=.08){const body=rows.filter(v=>v[0]<13380),max=Math.max(...body.map(v=>Math.hypot(...v.slice(1))));if(!(max>0))throw Error("empty target");for(const row of body){const i=row[0],v=Math.hypot(...row.slice(1))/max;let x=clamp((v-threshold)/(.55-threshold),0,1);x=x*x*(3-2*x);W[field][i]=Math.max(W[field][i],x)}}
 for(const row of sup.records){const field=row.path.includes("mouth-")?0:row.path.includes("nose-")?2:3;accumulate(row.rows,field)}
 for(const rec of expr.records.filter(x=>x.name==="eye-left-closure"||x.name==="eye-right-closure"))accumulate(rec.rows,1,.12);
 for(let i=0;i<13380;i++){const [x,y,z]=P[i];W[0][i]*=clamp((z-1.36)/.075,0,1)*clamp((.195-Math.abs(x))/.035,0,1)*clamp((y-4.54)/.055,0,1);}
 const fit=JSON.parse(handFit);if(fit.source.coordinateReplayBlob!=="2b578282e8cc616a4884a297d392d73d4f90669b"||fit.source.base!==source.base||!Number.isFinite(fit.groundRawDm))throw Error("H07 source mismatch");
 const handW=Array.from({length:3},()=>new Float32Array(13380)),handSide=[0,0],perDigit={};
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),len=a=>Math.hypot(...a),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
 for(let i=0;i<13380;i++){const [x,y,z]=P[i],p=[x*.1,(y-fit.groundRawDm)*.1,z*.1],side=x>=0?"l":"r",h=fit.sides[side].hand;
 if(Math.abs(p[0])<.31||p[1]<.74||p[1]>.94||p[2]<.14||p[2]>.34)continue;
 let best=null;for(const [name,d] of Object.entries(h.digits)){const chain=[...d.jointHeads,d.tip];for(let j=0;j<3;j++){const q=chain[j],v=sub(chain[j+1],q),t=clamp(dot(sub(p,q),v)/dot(v,v),0,1),dist=len(sub(p,q.map((x,k)=>x+t*v[k])));if(best===null||dist<best.dist)best={name,d,j,t,dist};}}
 if(!best||best.dist>.018)continue;const b=best,near=smooth((.018-b.dist)/.009);let joint=0;for(const q of b.d.jointHeads.slice(1))joint=Math.max(joint,gauss(len(sub(p,q)),.008));
 const distal=b.j===2?smooth((b.t-.20)/.45)*near:0;
 const field=near*joint;handW[0][i]=field;handW[1][i]=distal;handW[2][i]=near;
 if(near>.05){handSide[side==="l"?0:1]++;const key=side+"-"+b.name;perDigit[key]=(perDigit[key]||0)+1;}
 }

 const palettes=[[],[],[],[]];for(let k=0;k<256;k++){let m=((k>>5)-3.5)*2.7,f=((k>>3&3)-1.5)*4.2,l=(k&7)/7;palettes[0].push([Math.round(207+m+f-10*l),Math.round(169+m-.55*f-31*l),Math.round(148+m-.45*f-21*l)])}
 for(let i=0;i<32;i++)palettes[1].push([255,Math.round(255*(.36+.011*i)),0]);
 for(let k=0;k<64;k++)palettes[2].push([(k>>4)*85,(k>>2&3)*85,(k&3)*85]);
 for(let k=0;k<64;k++)palettes[3].push([(k>>4)*85,(k>>2&3)*85,(k&3)*85]);
 const F=[new Uint8Array(N*N).fill(112),new Uint8Array(N*N).fill(17),new Uint8Array(N*N),new Uint8Array(N*N)],mask=new Uint8Array(N*N);let covered=0,overlap=0,deg=0;const regionCounts=[0,0,0,0],strongCounts=[0,0,0,0],handPixels=[0,0,0];
 for(const f of faces){const [A,B,C]=f.map(v=>[uv[v[1]][0]*N,(1-uv[v[1]][1])*N]),pp=f.map(v=>P[v[0]]),den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-12){deg++;continue}
 const xx=[A[0],B[0],C[0]],yy=[A[1],B[1],C[1]];
 for(let y=clamp(Math.ceil(Math.min(...yy)-.5),0,N-1);y<=clamp(Math.floor(Math.max(...yy)-.5),0,N-1);y++)for(let x=clamp(Math.ceil(Math.min(...xx)-.5),0,N-1);x<=clamp(Math.floor(Math.max(...xx)-.5),0,N-1);x++){
 const a=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,b=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,c=1-a-b;if(Math.min(a,b,c)<-1e-9)continue;
 const k=y*N+x;if(mask[k]){if(Math.min(a,b,c)>1e-9)overlap++;continue}
 const [px,py,pz]=pp[0].map((v,i)=>(a*v+b*pp[1][i]+c*pp[2][i])*.1),n1=noise(px*18,py*18,pz*18),n2=noise(px*65,py*65,pz*65),n3=noise(px*210,py*210,pz*210);
 // Broad pigment zones in actual source coordinates, not precise anatomical masks.
 const cheek=gauss(Math.abs(px)-.041,.024)*gauss(py-.518,.025)*gauss(pz-.122,.035);
 const ear=gauss(Math.abs(px)-.075,.015)*gauss(py-.539,.035)*gauss(pz-.055,.06);
 const extrem=clamp((Math.abs(px)-.30)/.13,0,1);
 const masks=W.map(arr=>a*arr[f[0][0]]+b*arr[f[1][0]]+c*arr[f[2][0]]);
 const [lip,lid,nose,earMask]=masks;for(let i=0;i<4;i++){if(masks[i]>.05)regionCounts[i]++;if(masks[i]>.5)strongCounts[i]++}
 const hm=handW.map(arr=>a*arr[f[0][0]]+b*arr[f[1][0]]+c*arr[f[2][0]]),[joint,distal,hand]=hm;
 for(let i=0;i<3;i++)if(hm[i]>.05)handPixels[i]++;
 const m=clamp(Math.round(3.5+1.25*n1+.7*n2+.25*n3),0,7),w=clamp(Math.round(1.4+.65*cheek+.6*earMask+.5*nose+.35*lid+.3*extrem+.4*n1+.25*n2),0,3),l=clamp(Math.round(lip*7+joint*.85),0,7);
 F[0][k]=m*32+w*8+l;
 F[1][k]=clamp(Math.round((.55+.022*n1+.017*n2+.009*n3+.018*extrem-.018*cheek-.10*lip-.04*nose-.025*lid-.015*earMask+.035*joint+.012*hand-.36)/.011),0,31);
 F[2][k]=Math.round(lip*3)*16+Math.round(lid*3)*4+Math.round(Math.max(nose,earMask)*3);
 F[3][k]=Math.round(joint*3)*16+Math.round(distal*3)*4+Math.round(hand*3);
 mask[k]=1;covered++;
 }}
 if(deg||overlap)throw Error("UV degeneracy/overlap "+deg+"/"+overlap);
 let frontier=[];for(let k=0;k<mask.length;k++)if(mask[k]){const x=k%N,y=k/N|0;if((x>0&&!mask[k-1])||(x+1<N&&!mask[k+1])||(y>0&&!mask[k-N])||(y+1<N&&!mask[k+N]))frontier.push(k)}
 let padded=0;for(let r=0;r<16;r++){let next=[];for(const k of frontier){let x=k%N,y=k/N|0;for(const j of [x>0?k-1:-1,x+1<N?k+1:-1,y>0?k-N:-1,y+1<N?k+N:-1])if(j>=0&&!mask[j]){for(const f of F)f[j]=f[k];mask[j]=2;next.push(j);padded++}}frontier=next}
 const stats=F.map((f,i)=>{const h=new Uint32Array(256);for(let k=0;k<f.length;k++)if(mask[k]===1)h[f[k]]++;const used=Array.from(h).map((v,j)=>v?j:-1).filter(j=>j>=0);return {used:used.length,min:used[0],max:used.at(-1)}});
 return {F,palettes,stats,covered,padded,deg,overlap,N,regionCounts,strongCounts,vertexCounts:W.map(w=>Array.from(w).filter(x=>x>.05).length),handPixels,handSide,perDigit,handVertexCounts:handW.map(w=>Array.from(w).filter(x=>x>.05).length)};
}
function png(field,palette,N){const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];const crcTable=Array.from({length:256},(_,x)=>{for(let k=0;k<8;k++)x=x&1?(x>>>1)^0xedb88320:x>>>1;return x>>>0});function chunk(name,data){const type=Array.from(name,x=>x.charCodeAt(0));let c=0xffffffff;for(const v of type)c=(c>>>8)^crcTable[(c^v)&255];for(const v of data)c=(c>>>8)^crcTable[(c^v)&255];return [...be(data.length),...type,...data,...be((c^0xffffffff)>>>0)]}
 // Fixed-Huffman DEFLATE, with exact repeated-byte runs at distance 1.
 let raw=new Uint8Array(N*(N+1));for(let y=0;y<N;y++)raw.set(field.subarray(y*N,(y+1)*N),y*(N+1)+1);
 let z=[0x78,0x01],bits=0,nb=0;function put(v,k){bits|=v<<nb;nb+=k;while(nb>=8){z.push(bits&255);bits>>>=8;nb-=8}}function rev(v,k){let t=0;for(let i=0;i<k;i++)t=(t<<1)|((v>>i)&1);return t}function sym(v){if(v<144)put(rev(48+v,8),8);else if(v<256)put(rev(400+v-144,9),9);else if(v<280)put(rev(v-256,7),7);else put(rev(192+v-280,8),8)}
 const lb=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258],le=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
 put(1,1);put(1,2);for(let i=0;i<raw.length;){let run=0;if(i&&raw[i]===raw[i-1])while(run<258&&i+run<raw.length&&raw[i+run]===raw[i-1])run++;if(run>=3){let q=lb.length-1;while(lb[q]>run)q--;sym(257+q);put(run-lb[q],le[q]);put(0,5);i+=run}else{sym(raw[i]);i++}}sym(256);if(nb)z.push(bits&255);let a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521}z.push(...be((b<<16)|a));
 const out=[137,80,78,71,13,10,26,10];out.push(...chunk("IHDR",[...be(N),...be(N),8,3,0,0,0]));out.push(...chunk("PLTE",palette.flat()));for(let i=0;i<z.length;i+=32000)out.push(...chunk("IDAT",z.slice(i,i+32000)));out.push(...chunk("IEND",[]));return Uint8Array.from(out)
}
const [base,coords,support,expression,fit,out]=process.argv.slice(2);if(!base||!coords||!support||!expression||!fit||!out)throw Error('usage: node build-anatomy.mjs base.obj replay.json support.json expression.json hand-fit.json NEW_OUTPUT');
const pin=(p,sha)=>{const b=fs.readFileSync(p);if(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex')!==sha)throw Error('wrong input pin: '+p);return b.toString('utf8')};
const g=build(pin(base,'d26635e9326e3cca30778fd7b9c00062b03cce09'),pin(coords,'2b578282e8cc616a4884a297d392d73d4f90669b'),pin(support,'6dd83ded2e2b063a5a185ba2ed3229f10bf91535'),pin(expression,'86ed7746303f442db8c726260dd5473ba583944f'),pin(fit,'aead3aadc2203b33d116ce5f812fd10022390467'));if(g.covered!==654441||g.padded!==128764||Object.keys(g.perDigit).length!==10)throw Error('wrong UV coverage');fs.mkdirSync(out,{recursive:false});for(const [i,n] of ["baseColor-anatomy.png","orm-anatomy.png","anatomy-guide.png","hands-guide.png"].entries())fs.writeFileSync(path.join(out,n),png(g.F[i],g.palettes[i],g.N));
