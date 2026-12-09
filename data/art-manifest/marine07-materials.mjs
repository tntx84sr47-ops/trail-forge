// MARINE-07 review-only material adapter. No runtime dependencies or copied M3.4 generator.
export function marineMaterialMesh(mesh,recipe,{wet=0,axis=[0,0,1],tileMeters}={}){
 if(!Number.isFinite(tileMeters)||tileMeters<=0||!Number.isFinite(wet)||wet<0||wet>1||!Array.isArray(axis)||axis.length!==3||!axis.every(Number.isFinite)||Math.hypot(...axis)<.1)throw Error("invalid material mapping");
 const P=mesh.positions,N=mesh.normals,C=mesh.colors.slice(),U=[],T=[];
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>a.map(x=>x/Math.hypot(...a));
 for(let i=0;i<P.length;i+=9){
  const n=unit(N.slice(i,i+3));let v=axis.map((x,k)=>x-dot(axis,n)*n[k]);
  if(Math.hypot(...v)<.12){const alt=Math.abs(n[1])<.8?[0,1,0]:[1,0,0];v=alt.map((x,k)=>x-dot(alt,n)*n[k]);}
  v=unit(v);const u=unit(cross(v,n));
  for(let j=0;j<3;j++){const k=i+3*j,p=P.slice(k,k+3);U.push(dot(p,u)/tileMeters,dot(p,v)/tileMeters);T.push(...u,1);
   if(wet>0){const a=Math.min(1,Math.max(0,(.22-p[1])/.40)),f=1-.28*wet*a*a*(3-2*a);for(let l=0;l<3;l++)C[k+l]*=f;}
  }
 }
 return {...mesh,positions:P,normals:N,colors:C,uv:U,tangents:T,recipe};
}
export function marineTextureMaps(bakeMaterial,surfaces,id,{size=128,grade=2,condition=.7,wet=0,seed=42}={}){
 if(typeof bakeMaterial!=="function"||!Object.hasOwn(surfaces,id)||![64,128,256].includes(size)||!Number.isFinite(wet)||wet<0||wet>1)throw Error("invalid material request");
 const a=bakeMaterial(id,size,grade,seed,condition),n=size*size,lin=x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4},srgb=x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)),clamp=x=>Math.min(1,Math.max(0,x));
 const mean=[0,0,0];for(let i=0;i<a.albedo.length;i+=4)for(let c=0;c<3;c++)mean[c]+=lin(a.albedo[i+c])/n;
 const albedo=new Uint8Array(a.albedo.length),orm=a.orm.slice(),normal=a.normal.slice();
 for(let i=0;i<a.albedo.length;i+=4){
  // Relative modulation avoids multiplying the existing vertex palette by dark oak twice.
  for(let c=0;c<3;c++)albedo[i+c]=srgb(clamp(.91+.40*(lin(a.albedo[i+c])/Math.max(.001,mean[c])-1)));
  albedo[i+3]=255;orm[i+1]=Math.round(255*clamp(orm[i+1]/255-wet*.20));orm[i+3]=255;
 }
 return {size,id,albedo,orm,normal,tileMeters:surfaces[id].meters,grade,condition,wet,meanSourceLinear:mean};
}
export function marineBase64(bytes){const alpha="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let s="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,v=a<<16|b<<8|c;s+=alpha[v>>18]+alpha[(v>>12)&63]+(i+1<bytes.length?alpha[(v>>6)&63]:"=")+(i+2<bytes.length?alpha[v&63]:"=");}return s;}
export function marinePng(rgba,size,srgb){
 if(!Number.isInteger(size)||size<1||rgba.length!==size*size*4)throw Error("bad png");
 const be=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255],crc=bytes=>{let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
 const chunk=(type,bytes)=>{const t=Array.from(type,x=>x.charCodeAt(0)),body=Uint8Array.from([...t,...bytes]);return Uint8Array.from([...be(bytes.length),...body,...be(crc(body))]);};
 const raw=new Uint8Array(size*(size*4+1));for(let y=0;y<size;y++)raw.set(rgba.subarray(y*size*4,(y+1)*size*4),y*(size*4+1)+1);
 // zlib stored blocks, reproducible and dependency-free; offline shipping compressor can replace.
 const z=[0x78,0x01];let a=1,b=0;for(let i=0;i<raw.length;i+=65535){const n=Math.min(65535,raw.length-i),last=i+n===raw.length;z.push(last?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255);for(let j=i;j<i+n;j++){const x=raw[j];z.push(x);a=(a+x)%65521;b=(b+a)%65521;}}z.push(...be((b<<16)|a));
 const chunks=[Uint8Array.from([137,80,78,71,13,10,26,10]),chunk("IHDR",[...be(size),...be(size),8,6,0,0,0]),...(srgb?[chunk("sRGB",[0])]:[]),chunk("IDAT",z),chunk("IEND",[])],out=new Uint8Array(chunks.reduce((s,c)=>s+c.length,0));let o=0;for(const c of chunks){out.set(c,o);o+=c.length;}return out;
}
export function marinePbrGltf(parts,{name,marineGltf,maps}){
 if(!Array.isArray(parts)||!parts.length||typeof marineGltf!=="function")throw Error("missing parts");
 const g={asset:{version:"2.0",generator:"Trail Frontier MARINE-07 / M3.4 material review"},scene:0,scenes:[{name:"PBR candidate",nodes:[0]},{name:"Flat reference",nodes:[1]}],nodes:[{name:name+"-pbr",children:[]},{name:name+"-flat",children:[]}],meshes:[],buffers:[],bufferViews:[],accessors:[],materials:[],images:[],textures:[],samplers:[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}],extras:{artOnly:true,reference:"same geometry and vertex colors; flat is not previous game capture"}};
 const materials=new Map();
 function material(recipe,side){
  const key=recipe+":"+side;if(materials.has(key))return materials.get(key);
  const m=maps[recipe];if(!m)throw Error("missing maps "+recipe);
  const tex={};for(const k of ["albedo","normal","orm"]){const image=g.images.push({name:recipe+"-"+k,uri:"data:image/png;base64,"+marineBase64(marinePng(m[k],m.size,k==="albedo"))})-1;tex[k]=g.textures.push({source:image,sampler:0})-1;}
  const pbr=g.materials.push({name:recipe,pbrMetallicRoughness:{baseColorTexture:{index:tex.albedo},metallicRoughnessTexture:{index:tex.orm},roughnessFactor:1,metallicFactor:1},normalTexture:{index:tex.normal},occlusionTexture:{index:tex.orm},doubleSided:side,extras:{tileMeters:m.tileMeters,condition:m.condition,wet:m.wet}})-1;
  const flat=g.materials.push({name:recipe+"-flat",pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],roughnessFactor:.84,metallicFactor:recipe==="forged_iron"?1:0},doubleSided:side})-1;materials.set(key,[pbr,flat]);return [pbr,flat];
 }
 for(const p of parts){
  const m=p.mesh,d=marineGltf(m,p.id),bi=g.buffers.length,vi=g.bufferViews.length,ai=g.accessors.length;
  g.buffers.push(...d.buffers);g.bufferViews.push(...d.bufferViews.map(v=>({...v,buffer:v.buffer+bi})));g.accessors.push(...d.accessors.map(a=>({...a,bufferView:a.bufferView+vi})));
  const ta=new Uint8Array(m.tangents.length*4),dv=new DataView(ta.buffer);for(let j=0;j<m.tangents.length;j++)dv.setFloat32(j*4,m.tangents[j],true);
  const tb=g.buffers.push({byteLength:ta.length,uri:"data:application/octet-stream;base64,"+marineBase64(ta)})-1,tv=g.bufferViews.push({buffer:tb,byteLength:ta.length,target:34962})-1,tacc=g.accessors.push({bufferView:tv,componentType:5126,count:m.positions.length/3,type:"VEC4"})-1;
  const attrs={...Object.fromEntries(Object.entries(d.meshes[0].primitives[0].attributes).map(([k,v])=>[k,v+ai])),TANGENT:tacc};
  const mat=material(m.recipe,!!p.doubleSided);
  for(let i=0;i<2;i++){const mi=g.meshes.push({name:p.id,primitives:[{attributes:attrs,mode:4,material:mat[i]}]})-1,ni=g.nodes.push({name:p.id,mesh:mi,translation:p.translation||[0,0,0],extras:{sockets:m.sockets??{}}})-1;g.nodes[i].children.push(ni);}
 }
 return g;
}
