// CPU diagnostic of actual existing glTF face and localized facial weights; no game renderer.
export function renderReview(face,eyes,tracks){
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 function read(g){const b=new Uint8Array(g.buffers[0].byteLength);let n=0,a=0,k=0;for(const c of g.buffers[0].uri.split(",")[1]){if(c==="=")break;a=(a<<6)|abc.indexOf(c);k+=6;if(k>=8){k-=8;b[n++]=(a>>>k)&255;}}if(n!==b.length)throw Error("buffer");return i=>{const x=g.accessors[i],v=g.bufferViews[x.bufferView],o=(v.byteOffset||0)+(x.byteOffset||0),l=x.count*(x.type==="VEC3"?3:x.type==="VEC2"?2:1);return Array.from(x.componentType===5126?new Float32Array(b.buffer,o,l):new Uint16Array(b.buffer,o,l));};}
 const F=read(face),E=read(eyes),pr=face.meshes[0].primitives[0],p=F(pr.attributes.POSITION),nor=F(pr.attributes.NORMAL),ix=F(pr.indices),dp=pr.targets.map(t=>F(t.POSITION)),dn=pr.targets.map(t=>F(t.NORMAL));
 const eyeParts=eyes.nodes.map(n=>{const ep=eyes.meshes[n.mesh].primitives[0];return {p:E(ep.attributes.POSITION).map((v,i)=>v+n.translation[i%3]),n:E(ep.attributes.NORMAL),ix:E(ep.indices)};});
 const tr=tracks.tracks.find(t=>t.id==="pro_arrive");
 function peak(field,predicate){let best=-1,k=-1;for(let i=0;i<tr.times.length;i++){const w=tr.weights.slice(3*i,3*i+3);if(predicate(w,tr.times[i])&&w[field]>best){best=w[field];k=i;}}if(k<0)throw Error("sample");return {t:tr.times[k],w:tr.weights.slice(k*3,k*3+3)};}
 const talk=peak(2,w=>w[0]<.05),blink=peak(0,w=>w[2]===0),combined=peak(0,w=>w[2]>.2);
 const states=[{label:"Neutral",t:0,w:[0,0,0]}, {label:"Speech peak",...talk},{label:"Blink peak",...blink},{label:"Speech + blink",...combined},{label:"Full eyelid target (diagnostic)",t:null,w:[1,1,0]},{label:"Full mouth target (diagnostic)",t:null,w:[0,0,1]}];
 const N=176,W=N*6,H=N*2,pixels=new Uint8Array(W*H),palette=[];
 // Two independently shaded surfaces, no simulated skin detail, no eye texture.
 palette.push([28,35,42]);for(let i=0;i<80;i++){const s=i/79;palette.push([Math.round(75+130*s),Math.round(51+104*s),Math.round(37+87*s)]);}for(let i=0;i<80;i++){const s=i/79;palette.push([Math.round(90+145*s),Math.round(91+139*s),Math.round(86+125*s)]);}
 function raster(w,angle){
  const depth=new Float64Array(N*N);depth.fill(-Infinity);const out=new Uint8Array(N*N);
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),scale=N/.37;
  const pp=p.map((v,i)=>v+dp.reduce((n,d,k)=>n+d[i]*w[k],0)),nn=nor.map((v,i)=>v+dn.reduce((n,d,k)=>n+d[i]*w[k],0));
  function draw(pos,n,idx,mat){
   const pts=[],ns=[];for(let i=0;i<pos.length;i+=3){const x=pos[i],y=pos[i+1]-.005,z=pos[i+2]-.05;pts.push([N*.5+scale*(x*c-z*s),N*.5-scale*y,x*s+z*c]);const nx=n[i],ny=n[i+1],nz=n[i+2];ns.push([nx*c-nz*s,ny,nx*s+nz*c]);}
   for(let j=0;j<idx.length;j+=3){const ia=idx[j],ib=idx[j+1],ic=idx[j+2],A=pts[ia],B=pts[ib],C=pts[ic],na=ns[ia],nb=ns[ib],nc=ns[ic];const xmin=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])-.5)),xmax=Math.min(N-1,Math.floor(Math.max(A[0],B[0],C[0])-.5)),ymin=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1])-.5)),ymax=Math.min(N-1,Math.floor(Math.max(A[1],B[1],C[1])-.5));
    if(xmin>xmax||ymin>ymax)continue;const den=(B[1]-C[1])*(A[0]-C[0])+(C[0]-B[0])*(A[1]-C[1]);if(Math.abs(den)<1e-12)continue;
    for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){const u=((B[1]-C[1])*(x+.5-C[0])+(C[0]-B[0])*(y+.5-C[1]))/den,v=((C[1]-A[1])*(x+.5-C[0])+(A[0]-C[0])*(y+.5-C[1]))/den,q=1-u-v;if(Math.min(u,v,q)<-1e-9)continue;const z=u*A[2]+v*B[2]+q*C[2],i=y*N+x;if(z<=depth[i])continue;depth[i]=z;const nx=u*na[0]+v*nb[0]+q*nc[0],ny=u*na[1]+v*nb[1]+q*nc[1],nz=u*na[2]+v*nb[2]+q*nc[2],len=Math.hypot(nx,ny,nz)||1,l=Math.max(0,(-.36*nx+.47*ny+.805*nz)/len);out[i]=mat+Math.round(79*(.19+.81*l));}
   }
  }
  draw(pp,nn,ix,1);for(const e of eyeParts)draw(e.p,e.n,e.ix,81);return out;
 }
 const observations=[];for(let row=0;row<2;row++){const angle=row?35:0,base=raster(states[0].w,angle);for(let col=0;col<states.length;col++){const state=states[col],im=raster(state.w,angle);for(let y=0;y<N;y++)pixels.set(im.subarray(y*N,(y+1)*N),(row*N+y)*W+col*N);let changed=0,eyePx=0;for(let i=0;i<im.length;i++){changed+=+(im[i]!==base[i]);eyePx+=+(im[i]>=81);}observations.push({label:state.label,angle,t:state.t,weights:state.w,changedPixels:changed,eyePixels:eyePx});}}
 // Lossless indexed PNG, standard stored-deflate blocks. Embedded for repo review.
 function crc(a){let c=0xffffffff;for(const v of a){c^=v;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
 const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255],chunk=(type,data)=>{const a=[...type].map(c=>c.charCodeAt(0)).concat(Array.from(data));return u32(data.length).concat(a,u32(crc(a)));};
 const raw=new Uint8Array((W+1)*H);for(let y=0;y<H;y++)raw.set(pixels.subarray(y*W,(y+1)*W),y*(W+1)+1);
 let z=[0x78,0x01],a=1,b=0;for(const v of raw){a=(a+v)%65521;b=(b+a)%65521;}for(let i=0;i<raw.length;i+=65535){const len=Math.min(65535,raw.length-i),inv=65535-len;z=z.concat([+(i+len===raw.length),len&255,len>>>8,inv&255,inv>>>8],Array.from(raw.subarray(i,i+len)));}z=z.concat(u32((b<<16)|a));
 const png=[137,80,78,71,13,10,26,10].concat(chunk("IHDR",u32(W).concat(u32(H),[8,3,0,0,0])),chunk("PLTE",palette.flat()),chunk("IDAT",z),chunk("IEND",[]));
 function encode(a){let chunks=[],s="";for(let i=0;i<a.length;i+=3){const x=(a[i]<<16)|((a[i+1]||0)<<8)|(a[i+2]||0);s+=abc[(x>>>18)&63]+abc[(x>>>12)&63]+(i+1<a.length?abc[(x>>>6)&63]:"=")+(i+2<a.length?abc[x&63]:"=");if(s.length>=16384){chunks.push(s);s="";}}return chunks.join("")+s;}
 const uri="data:image/png;base64,"+encode(png);
 const labels=states.map((s,i)=>`<text x="${i*N+N/2}" y="23" text-anchor="middle" fill="#e9edf1" font-size="12">${["Neutral","Speech peak","Blink peak","Speech + blink","Full blink target","Full mouth target"][i]}</text>`).join("");
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H+60}" viewBox="0 0 ${W} ${H+60}"><rect width="100%" height="100%" fill="#1c232a"/><g font-family="sans-serif">${labels}<image x="0" y="32" width="${W}" height="${H}" href="${uri}"/><text x="12" y="${H+50}" font-size="12" fill="#c7d2da">CPU diagnostic • front / 35° • actual morph geometry and normals • untextured eye surfaces • no game renderer</text></g></svg>`;
 return {uri,svg,states,observations,width:W,height:H};
}
