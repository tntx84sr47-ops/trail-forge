// Matched CPU diagnostic, tranche 12 vs 13, actual closing scene. node stall-joinery-preview.mjs OLD_STALL.gltf
function stallJoineryPreview(layouts,models){
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",W=880,H=370;
  function decode(uri){let s=uri.split(",")[1],arr=[];for(let i=0;i<s.length;i+=4){let n=alphabet.indexOf(s[i])<<18|alphabet.indexOf(s[i+1])<<12|Math.max(0,alphabet.indexOf(s[i+2]))<<6|Math.max(0,alphabet.indexOf(s[i+3]));arr.push(n>>16&255);if(s[i+2]!=="=")arr.push(n>>8&255);if(s[i+3]!=="=")arr.push(n&255)}return Uint8Array.from(arr)}
  function b64(bytes){let o="";for(let i=0;i<bytes.length;i+=3){let n=bytes[i]<<16|(bytes[i+1]||0)<<8|(bytes[i+2]||0);o+=alphabet[n>>18&63]+alphabet[n>>12&63]+(i+1<bytes.length?alphabet[n>>6&63]:"=")+(i+2<bytes.length?alphabet[n&63]:"=")}return o}
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>{let l=Math.hypot(...a);return a.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function texture(uri){
    let a=decode(uri),d=new DataView(a.buffer),ids=[],w=0,h=0;
    function crc(bytes){let c=0xffffffff;for(let b of bytes){c^=b;for(let k=0;k<8;k++)c=c>>>1^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
    for(let i=8;i<a.length;){let n=d.getUint32(i),name=String.fromCharCode(...a.slice(i+4,i+8)),j=i+8;if(crc(a.slice(i+4,j+n))!==d.getUint32(j+n))throw Error("PNG CRC");if(name==="IHDR"){w=d.getUint32(j);h=d.getUint32(j+4)}if(name==="IDAT")for(let x of a.slice(j,j+n))ids.push(x);i=j+n+4}
    let p=2,raw=[],last=false;while(!last){let flag=ids[p++];last=!!(flag&1);if(flag&6)throw Error("stored deflate expected");let n=ids[p]|ids[p+1]<<8,m=ids[p+2]|ids[p+3]<<8;p+=4;if((n^m)!==65535)throw Error("deflate length");for(let v of ids.slice(p,p+n))raw.push(v);p+=n}
    let x=1,y=0;for(let v of raw){x=(x+v)%65521;y=(y+x)%65521}if(((y<<16|x)>>>0)!==((ids[p]<<24|ids[p+1]<<16|ids[p+2]<<8|ids[p+3])>>>0)||raw.length!==h*(w*3+1)||!([128,256].includes(w)&&[64,128].includes(h)))throw Error("PNG payload");
    let pixels=[];for(let j=0;j<h;j++){let q=j*(w*3+1);if(raw[q]!==0)throw Error("PNG filter");pixels.push(...raw.slice(q+1,q+1+w*3))}
    return {w,h,pixels};
  }
  const eye=unit([.38,.19,1]),right=unit(cross([0,1,0],eye)),up=cross(eye,right),light=unit([-.4,.9,.7]),pix=new Uint8Array(W*H*3),depth=new Float32Array(W*H).fill(-Infinity),coverage=[0,0];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let f=(x%440-220)/180,g=(y-325)/35,shadow=.14*Math.exp(-(f*f+g*g)*2);let v=Math.round(236-12*y/H-60*shadow);pix.set([v,v-2,v-6],(y*W+x)*3)}
  for(let [lod,layout] of layouts.entries()){
    let sceneTotal=0;for(let placed of layout.placed){let g=models[placed.asset],yaw=placed.yawRadians,co=Math.cos(yaw),si=Math.sin(yaw),rotate=q=>[co*q[0]+si*q[2],q[1],-si*q[0]+co*q[2]];
    let b=decode(g.buffers[0].uri);if(b.length!==g.buffers[0].byteLength)throw Error("buffer size");let dv=new DataView(b.buffer),maps=(g.images||[]).map(x=>texture(x.uri));if(maps.length&&maps.length!==3)throw Error("texture count");if(maps.length)for(let i=0;i<maps[1].pixels.length;i+=3){let v=maps[1].pixels.slice(i,i+3).map(x=>2*x/255-1);if(Math.abs(Math.hypot(...v)-1)>.012||maps[2].pixels[i]!==255||maps[2].pixels[i+2]!==0)throw Error("normal/ORM channel")};let total=0;
    for(let prim of g.meshes[0].primitives){
    function read(id){let a=g.accessors[id],v=g.bufferViews[a.bufferView],dim=a.type==="VEC3"?3:a.type==="VEC2"?2:1,size=a.componentType===5126?4:2,offset=(v.byteOffset||0)+(a.byteOffset||0);if(offset+a.count*dim*size>b.length)throw Error("accessor bounds");return Array.from({length:a.count*dim},(_,i)=>size===4?dv.getFloat32(offset+i*4,true):dv.getUint16(offset+i*2,true))}
    let p=read(prim.attributes.POSITION),n=read(prim.attributes.NORMAL),c=read(prim.attributes.COLOR_0),ix=read(prim.indices);let uv=prim.attributes.TEXCOORD_0===undefined?null:read(prim.attributes.TEXCOORD_0);total+=ix.length/3;if(n.length!==p.length||c.length!==p.length||ix.some(x=>x>=p.length/3)||(uv&&uv.length!==p.length/3*2))throw Error("readback geometry");
    const vertices=Array.from({length:p.length/3},(_,i)=>{let q=rotate(p.slice(i*3,i*3+3)).map((v,k)=>v+placed.position[k]);q[1]-=1.30;return {x:220+440*lod+dot(q,right)*117,y:185-dot(q,up)*117,z:dot(q,eye),n:rotate(n.slice(i*3,i*3+3)),c:c.slice(i*3,i*3+3),uv:uv?uv.slice(i*2,i*2+2):null}});
    const edge=(a,b,x,y)=>(x-a.x)*(b.y-a.y)-(y-a.y)*(b.x-a.x);
    for(let i=0;i<ix.length;i+=3){let [a,b,d]=ix.slice(i,i+3).map(j=>vertices[j]),area=edge(a,b,d.x,d.y);if(Math.abs(area)<1e-10)continue;
      let minX=Math.max(lod*440,Math.floor(Math.min(a.x,b.x,d.x))),maxX=Math.min(lod*440+439,Math.ceil(Math.max(a.x,b.x,d.x))),minY=Math.max(0,Math.floor(Math.min(a.y,b.y,d.y))),maxY=Math.min(H-1,Math.ceil(Math.max(a.y,b.y,d.y)));
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){let u=edge(b,d,x+.5,y+.5)/area,v=edge(d,a,x+.5,y+.5)/area,w=1-u-v;if(Math.min(u,v,w)<-1e-6)continue;let z=u*a.z+v*b.z+w*d.z,k=y*W+x;if(z<=depth[k])continue;if(depth[k]===-Infinity)coverage[lod]++;depth[k]=z;let norm=unit(a.n.map((q,j)=>u*q+v*b.n[j]+w*d.n[j])),lit=.38+.62*Math.max(0,dot(norm,light));let multiplier=[1,1,1];if(uv&&g.materials[prim.material].pbrMetallicRoughness.baseColorTexture){let tex=maps[0],tu=u*a.uv[0]+v*b.uv[0]+w*d.uv[0],tv=u*a.uv[1]+v*b.uv[1]+w*d.uv[1],xx=tu*tex.w-.5,yy=tv*tex.h-.5;let a0=Math.floor(xx),b0=Math.floor(yy),fx=xx-a0,fy=yy-b0;multiplier=[0,0,0];for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){let tx=((a0+dx)%tex.w+tex.w)%tex.w,ty=((b0+dy)%tex.h+tex.h)%tex.h,weight=(dx?fx:1-fx)*(dy?fy:1-fy);for(let k=0;k<3;k++){let q=tex.pixels[(ty*tex.w+tx)*3+k]/255;multiplier[k]+=weight*(q<=.04045?q/12.92:((q+.055)/1.055)**2.4)}}}for(let j=0;j<3;j++){let linear=Math.max(0,Math.min(1,(u*a.c[j]+v*b.c[j]+w*d.c[j])*lit*multiplier[j]));pix[k*3+j]=Math.round(255*(linear<=.0031308?12.92*linear:1.055*linear**(1/2.4)-.055))}}
    }
    }if(total!==placed.triangles)throw Error("asset triangle count");sceneTotal+=total;
    }if(sceneTotal!==layout.triangles)throw Error("scene triangle count");
  }
  if(coverage.some(x=>x<2000))throw Error("empty render");
  const be=x=>[x>>>24,x>>>16&255,x>>>8&255,x&255];
  function crc(a){let c=0xffffffff;for(let b of a){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
  function chunk(name,data){let a=Array.from(name,x=>x.charCodeAt(0)).concat(data);return [...be(data.length),...a,...be(crc(a))]}
  let raw=[];for(let y=0;y<H;y++)raw.push(0,...pix.slice(y*W*3,(y+1)*W*3));let z=[0x78,1],s1=1,s2=0;for(let i=0;i<raw.length;i+=65535){let a=raw.slice(i,i+65535),n=a.length;z.push(i+n===raw.length?1:0,n&255,n>>8,~n&255,~n>>8&255,...a);for(let x of a){s1=(s1+x)%65521;s2=(s2+s1)%65521}}z.push(...be((s2<<16|s1)>>>0));
  let png=[137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(W),...be(H),8,2,0,0,0]),...chunk("IDAT",z),...chunk("IEND",[])];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="880" height="404" viewBox="0 0 880 404"><rect width="880" height="404" fill="#e8e5e0"/><image width="880" height="370" xlink:href="data:image/png;base64,${b64(png)}"/><path d="M440 0V370" stroke="#b1aba3"/><g font-family="sans-serif" font-size="12" fill="#332b24" text-anchor="middle"><text x="220" y="385">Before · 592 stall triangles</text><text x="660" y="385">After · 992 stall triangles</text><text x="440" y="398" font-size="9">Actual mobile geometry and CPU base color · normal maps not rendered</text></g></svg>`;
  return {svg,coverage,pngBytes:png.length};
}









import {readFileSync,writeFileSync} from 'node:fs';
const old=process.argv[2];if(!old)throw Error('old stall path required');const layout=JSON.parse(readFileSync(new URL('market-layout-lod1.json',import.meta.url),'utf8')).find(x=>x.id==='closing');const names=[...new Set(layout.placed.slice(1).map(x=>x.asset))];const models=Object.fromEntries(names.map(n=>[n,JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'))]));models.before=JSON.parse(readFileSync(old,'utf8'));models.after=JSON.parse(readFileSync(new URL('market-stall-lod1.gltf',import.meta.url),'utf8'));const cases=['before','after'].map((asset,i)=>({...layout,triangles:layout.triangles-(i===0?400:0),placed:[{...layout.placed[0],asset,triangles:i===0?592:992},...layout.placed.slice(1)]}));const out=stallJoineryPreview(cases,models);writeFileSync(new URL('stall-joinery-ab.svg',import.meta.url),out.svg);
