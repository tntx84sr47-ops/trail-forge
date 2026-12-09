// Fixed-camera CPU diagnostic, not a Godot render. Run node sack-preview.mjs.
function sackPreview(models){
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",W=720,H=216;
  function decode(uri){let s=uri.split(",")[1],arr=[];for(let i=0;i<s.length;i+=4){let n=alphabet.indexOf(s[i])<<18|alphabet.indexOf(s[i+1])<<12|Math.max(0,alphabet.indexOf(s[i+2]))<<6|Math.max(0,alphabet.indexOf(s[i+3]));arr.push(n>>16&255);if(s[i+2]!=="=")arr.push(n>>8&255);if(s[i+3]!=="=")arr.push(n&255)}return Uint8Array.from(arr)}
  function b64(bytes){let o="";for(let i=0;i<bytes.length;i+=3){let n=bytes[i]<<16|(bytes[i+1]||0)<<8|(bytes[i+2]||0);o+=alphabet[n>>18&63]+alphabet[n>>12&63]+(i+1<bytes.length?alphabet[n>>6&63]:"=")+(i+2<bytes.length?alphabet[n&63]:"=")}return o}
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=a=>{let l=Math.hypot(...a);return a.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const eye=unit([.8,.63,1]),right=unit(cross([0,1,0],eye)),up=cross(eye,right),light=unit([-.4,.9,.7]),pix=new Uint8Array(W*H*3),depth=new Float32Array(W*H).fill(-Infinity),coverage=[0,0,0,0];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let f=(x%180-90)/80,g=(y-178)/32,shadow=.14*Math.exp(-(f*f+g*g)*2);let v=Math.round(236-12*y/H-60*shadow);pix.set([v,v-2,v-6],(y*W+x)*3)}
  for(let [lod,g] of models.entries()){
    let b=decode(g.buffers[0].uri);if(b.length!==g.buffers[0].byteLength)throw Error("buffer size");let dv=new DataView(b.buffer),prim=g.meshes[0].primitives[0];
    function read(id){let a=g.accessors[id],v=g.bufferViews[a.bufferView],dim=a.type==="VEC3"?3:1,size=a.componentType===5126?4:2,offset=(v.byteOffset||0)+(a.byteOffset||0);if(offset+a.count*dim*size>b.length)throw Error("accessor bounds");return Array.from({length:a.count*dim},(_,i)=>size===4?dv.getFloat32(offset+i*4,true):dv.getUint16(offset+i*2,true))}
    let p=read(prim.attributes.POSITION),n=read(prim.attributes.NORMAL),c=read(prim.attributes.COLOR_0),ix=read(prim.indices);if(ix.length/3!==[2530,594,2530,594][lod]||n.length!==p.length||c.length!==p.length||ix.some(x=>x>=p.length/3))throw Error("readback geometry");
    const vertices=Array.from({length:p.length/3},(_,i)=>{let q=p.slice(i*3,i*3+3);q[1]-=.315;return {x:90+180*lod+dot(q,right)*235,y:108-dot(q,up)*235,z:dot(q,eye),n:n.slice(i*3,i*3+3),c:c.slice(i*3,i*3+3)}});
    const edge=(a,b,x,y)=>(x-a.x)*(b.y-a.y)-(y-a.y)*(b.x-a.x);
    for(let i=0;i<ix.length;i+=3){let [a,b,d]=ix.slice(i,i+3).map(j=>vertices[j]),area=edge(a,b,d.x,d.y);if(Math.abs(area)<1e-10)continue;
      let minX=Math.max(lod*180,Math.floor(Math.min(a.x,b.x,d.x))),maxX=Math.min(lod*180+179,Math.ceil(Math.max(a.x,b.x,d.x))),minY=Math.max(0,Math.floor(Math.min(a.y,b.y,d.y))),maxY=Math.min(H-1,Math.ceil(Math.max(a.y,b.y,d.y)));
      for(let y=minY;y<=maxY;y++)for(let x=minX;x<=maxX;x++){let u=edge(b,d,x+.5,y+.5)/area,v=edge(d,a,x+.5,y+.5)/area,w=1-u-v;if(Math.min(u,v,w)<-1e-6)continue;let z=u*a.z+v*b.z+w*d.z,k=y*W+x;if(z<=depth[k])continue;if(depth[k]===-Infinity)coverage[lod]++;depth[k]=z;let norm=unit(a.n.map((q,j)=>u*q+v*b.n[j]+w*d.n[j])),lit=.38+.62*Math.max(0,dot(norm,light));for(let j=0;j<3;j++){let linear=Math.max(0,Math.min(1,(u*a.c[j]+v*b.c[j]+w*d.c[j])*lit));pix[k*3+j]=Math.round(255*(linear<=.0031308?12.92*linear:1.055*linear**(1/2.4)-.055))}}
    }
  }
  if(coverage.some(x=>x<2000))throw Error("empty render");
  const be=x=>[x>>>24,x>>>16&255,x>>>8&255,x&255];
  function crc(a){let c=0xffffffff;for(let b of a){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
  function chunk(name,data){let a=Array.from(name,x=>x.charCodeAt(0)).concat(data);return [...be(data.length),...a,...be(crc(a))]}
  let raw=[];for(let y=0;y<H;y++)raw.push(0,...pix.slice(y*W*3,(y+1)*W*3));let z=[0x78,1],s1=1,s2=0;for(let i=0;i<raw.length;i+=65535){let a=raw.slice(i,i+65535),n=a.length;z.push(i+n===raw.length?1:0,n&255,n>>8,~n&255,~n>>8&255,...a);for(let x of a){s1=(s1+x)%65521;s2=(s2+s1)%65521}}z.push(...be((s2<<16|s1)>>>0));
  let png=[137,80,78,71,13,10,26,10,...chunk("IHDR",[...be(W),...be(H),8,2,0,0,0]),...chunk("IDAT",z),...chunk("IEND",[])];
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="375" viewBox="0 0 720 250"><rect width="720" height="250" fill="#e8e5e0"/><image width="720" height="216" xlink:href="data:image/png;base64,${b64(png)}"/><path d="M180 0V216M360 0V216M540 0V216" stroke="#b1aba3"/><g font-family="sans-serif" font-size="10" fill="#332b24" text-anchor="middle"><text x="90" y="229">Full · LOD0 · 2,530 tris</text><text x="270" y="229">Full · LOD1 · 594 tris</text><text x="450" y="229">Half · LOD0 · 2,530 tris</text><text x="630" y="229">Half · LOD1 · 594 tris</text><text x="360" y="243" font-size="8">Actual CPU geometry diagnostic · fixed camera and scale · no Godot</text></g></svg>`;
  return {svg,coverage,pngBytes:png.length};
}

import {readFileSync,writeFileSync} from 'node:fs';
const names=['full','half'].flatMap(f=>[0,1].map(l=>'grain-sack-'+f+'-lod'+l+'.gltf'));const r=sackPreview(names.map(n=>JSON.parse(readFileSync(new URL(n,import.meta.url),'utf8'))));writeFileSync(new URL('sack-preview.svg',import.meta.url),r.svg);console.log(JSON.stringify({coverage:r.coverage,pngBytes:r.pngBytes}));
