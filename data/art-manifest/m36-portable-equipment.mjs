// M3.6: procedural torso armour fitted to actual M3 44-joint body; no runtime deps.
function makeMaterialTexture(kind,size=64){
 if(!["padding","leather","iron"].includes(kind)||size!==64)throw Error("unsupported material");
 const wrap=x=>(x+size)%size,cl=x=>Math.round(Math.max(0,Math.min(255,x))),height=[],rough=[];
 const noise=(x,y)=>{let v=Math.imul(wrap(x)+19,374761393)^Math.imul(wrap(y)+31,668265263);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295;};
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const n=noise(x,y),s=Math.sin(2*Math.PI*x/size),t=Math.cos(2*Math.PI*y/size),warp=Math.sin(2*Math.PI*x/4),weft=Math.sin(2*Math.PI*y/4);
  if(kind==="padding"){height.push(.46+.11*warp+.11*weft+.075*warp*weft+.055*(n-.5));rough.push(.88+.06*n);}
  else if(kind==="leather"){height.push(.5+.065*Math.sin(2*Math.PI*(x+y)/8)+.1*(n-.5)+.03*s*t);rough.push(.72+.13*n);}
  else{height.push(.5+.022*(n-.5)+.025*Math.sin(2*Math.PI*x/16)*Math.cos(2*Math.PI*y/16));rough.push(.43+.14*n+.055*s*t);}
 }
 const h=(x,y)=>height[wrap(y)*size+wrap(x)],normal=[],orm=[];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const a=(h(x-1,y)-h(x+1,y))*.75,b=(h(x,y-1)-h(x,y+1))*.75,l=Math.hypot(a,b,1);normal.push(cl(127.5+127.5*a/l),cl(127.5+127.5*b/l),cl(127.5+127.5/l));orm.push(255,cl(rough[y*size+x]*255),kind==="iron"?255:0);}
 // PNG: RGB8, filter 0, zlib stored blocks. Self-contained deterministic source, no package dependency.
 function png(rgb){const bytes=[137,80,78,71,13,10,26,10],be=n=>[n>>>24&255,n>>>16&255,n>>>8&255,n&255];
  const crc=a=>{let c=0xffffffff;for(const v of a){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  function chunk(name,data){const body=[...name].map(c=>c.charCodeAt(0)).concat(data);bytes.push(...be(data.length),...body,...be(crc(body)));}
  const rows=[];for(let y=0;y<size;y++)rows.push(0,...rgb.slice(y*size*3,(y+1)*size*3));
  const z=[0x78,0x01];let a=1,b=0;for(const v of rows){a=(a+v)%65521;b=(b+a)%65521;}
  for(let i=0;i<rows.length;i+=65535){const block=rows.slice(i,i+65535),n=block.length;z.push(i+n===rows.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255,...block);}
  z.push(...be((b<<16)|a));chunk("IHDR",[...be(size),...be(size),8,2,0,0,0]);chunk("IDAT",z);chunk("IEND",[]);
  const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";let enc="";for(let i=0;i<bytes.length;i+=3){const v=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}
  return {uri:"data:image/png;base64,"+enc,bytes:bytes.length};
 }
 return {normal:png(normal),orm:png(orm),normalPixels:normal,ormPixels:orm,size};
}
export function buildEquipment(base,family="lamellar",lod="near",fit="legacy"){
 if(!["legacy","core-fit"].includes(fit))throw Error("fit profile");
 if(!["quilt","lamellar","composite"].includes(family)||!["near","mid"].includes(lod))throw Error("unknown variant");
 const d=JSON.parse(JSON.stringify(base)),g=d.meshes[0].primitives[0];if(d.skins[0].joints.length!==44||d.nodes[0].name!=="HeroBody")throw Error("rig mismatch");
 const abc="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",raw=d.buffers[0].uri.split(",")[1],bytes=[];
 for(let i=0;i<raw.length;i+=4){const [a,b,c,e]=raw.slice(i,i+4).split("").map(v=>abc.indexOf(v)),v=(a<<18)|(b<<12)|(Math.max(c,0)<<6)|Math.max(e,0);bytes.push(v>>16&255);if(c>=0)bytes.push(v>>8&255);if(e>=0)bytes.push(v&255);}
 if(bytes.length!==d.buffers[0].byteLength)throw Error("buffer mismatch");
 const dv=new DataView(Uint8Array.from(bytes).buffer),sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
 function read(id){const a=d.accessors[id],b=d.bufferViews[a.bufferView],n=sizes[a.type],s=a.componentType===5126?4:2,o=(b.byteOffset||0)+(a.byteOffset||0);if(!n||b.byteStride||![5123,5126].includes(a.componentType))throw Error("input format");return Array.from({length:a.count*n},(_,i)=>s===4?dv.getFloat32(o+i*s,true):dv.getUint16(o+i*s,true));}
 const p=read(g.attributes.POSITION),js=read(g.attributes.JOINTS_0),ws=read(g.attributes.WEIGHTS_0),ix=read(g.indices),at=i=>p.slice(i*3,i*3+3),sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const coreWeight=id=>ws.slice(id*4,id*4+4).reduce((sum,w,k)=>sum+([0,5,7].includes(js[id*4+k])?w:0),0);const tris=[];for(let k=0;k<ix.length;k+=3){const ids=ix.slice(k,k+3),[a,b,c]=ids.map(at);if((fit==='core-fit'&&ids.some(id=>coreWeight(id)<.5))||[a,b,c].some(v=>Math.abs(v[0])>.285)||Math.max(a[1],b[1],c[1])<1||Math.min(a[1],b[1],c[1])>1.43)continue;tris.push({ids,a,e:sub(b,a),f:sub(c,a)});}
 function sample(y,t,offset){const dir=[Math.sin(t),0,Math.cos(t)],o=[0,y,0];let best=null;for(const tri of tris){const h=cross(dir,tri.f),det=dot(tri.e,h);if(Math.abs(det)<1e-10)continue;const s=sub(o,tri.a),u=dot(s,h)/det;if(u< -1e-7||u>1+1e-7)continue;const q=cross(s,tri.e),v=dot(dir,q)/det;if(v< -1e-7||u+v>1+1e-7)continue;const r=dot(tri.f,q)/det;if(r<=0||best&&r<=best.r)continue;best={r,ids:tri.ids,bary:[1-u-v,u,v]};}
 if(!best)throw Error("unfitted "+y+" "+t);const weights=new Map();best.ids.forEach((id,k)=>{for(let j=0;j<4;j++){const w=Math.max(0,best.bary[k])*ws[id*4+j];if(w>0)weights.set(js[id*4+j],(weights.get(js[id*4+j])||0)+w);}});const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((s,v)=>s+v[1],0);if(!(sum>0))throw Error("weights");while(top.length<4)top.push([0,0]);return {p:[dir[0]*(best.r+offset),y,dir[2]*(best.r+offset)],j:top.map(v=>v[0]),w:top.map(v=>v[1]/sum)};}
 const surfaces=new Map(),palette={padding:[.29,.235,.14],leather:[.16,.085,.041],iron:[.35,.38,.39]};let patches=0,minClearance=Infinity,closedPanels=0,closedEdges=0,hardwarePieces=0;const thickness=.0024;
 // Closed metal panels: front/back grids plus perimeter walls, all using the same interpolated skin.
 function patch(name,y0,y1,t0,t1,ny,nt,offset,shade,solid=0){
  if(!surfaces.has(name))surfaces.set(name,{p:[],uv:[],j:[],w:[],c:[],ix:[]});
  const s=surfaces.get(name),start=s.p.length/3,n=(ny+1)*(nt+1),firstIndex=s.ix.length;patches++;
  for(let layer=0;layer<(solid?2:1);layer++)for(let a=0;a<=ny;a++)for(let b=0;b<=nt;b++){
   const u=b/nt,v=a/ny,off=offset(u,v)-layer*solid,q=sample(y0+(y1-y0)*v,t0+(t1-t0)*u,off);minClearance=Math.min(minClearance,off);
   s.p.push(...q.p);s.uv.push(u,1-v);s.j.push(...q.j);s.w.push(...q.w);
   s.c.push(...palette[name].map(c=>c*shade(u,v)*(layer?.72:1)));
  }
  for(let a=0;a<ny;a++)for(let b=0;b<nt;b++){const i=start+a*(nt+1)+b,j=i+1,k=i+nt+1,l=k+1;s.ix.push(i,j,k,j,l,k);if(solid)s.ix.push(i+n,k+n,j+n,j+n,k+n,l+n);}
  if(solid){
   const rim=[];
   for(let b=0;b<nt;b++)rim.push(start+b);
   for(let a=0;a<ny;a++)rim.push(start+a*(nt+1)+nt);
   for(let b=nt;b>0;b--)rim.push(start+ny*(nt+1)+b);
   for(let a=ny;a>0;a--)rim.push(start+a*(nt+1));
   for(let k=0;k<rim.length;k++){const a=rim[k],b=rim[(k+1)%rim.length];s.ix.push(b,a,a+n,b,a+n,b+n);}
   // Validate manifold edges and opposite directed incidence for this exact panel.
   const edges=new Map();for(let k=firstIndex;k<s.ix.length;k+=3)for(let j=0;j<3;j++){const a=s.ix[k+j],b=s.ix[k+(j+1)%3],key=Math.min(a,b)+":"+Math.max(a,b),e=edges.get(key)||[0,0];e[0]++;e[1]+=a<b?1:-1;edges.set(key,e);}
   for(const [count,orientation] of edges.values())if(count!==2||orientation!==0)throw Error("nonmanifold solid panel");
   closedPanels++;closedEdges+=edges.size;
  }
 }
 // Domed rivet caps on the outside of the plates. Base is concealed in the underlying metal.
 function rivet(y,t,off,ry,rt){
  const name="iron",s=surfaces.get(name),start=s.p.length/3,segments=6;
  const add=(yy,tt,oo,u,v,shade)=>{const q=sample(yy,tt,oo);s.p.push(...q.p);s.uv.push(u,v);s.j.push(...q.j);s.w.push(...q.w);s.c.push(...palette[name].map(c=>c*shade));};
  add(y,t,off+.0025,.5,.5,1.25);
  for(let k=0;k<segments;k++){const a=k*Math.PI*2/segments;add(y+ry*Math.sin(a),t+rt*Math.cos(a),off,.5+.5*Math.cos(a),.5+.5*Math.sin(a),.88);}
  for(let k=0;k<segments;k++)s.ix.push(start,start+1+k,start+1+(k+1)%segments);
  hardwarePieces++;
 }
 const near=lod==="near",full=2*Math.PI,cols=near?24:16,rows=near?6:4;
 // Full circumference below armholes; upper chest and back extend separately.
 for(const [y0,y1,t0,t1,columns,rn] of [[1.025,fit==='core-fit'?1.20:1.335,0,full,cols,rows],[fit==='core-fit'?1.20:1.335,1.435,-.82,.82,near?8:5,fit==='core-fit'?(near?4:4):2],[fit==='core-fit'?1.20:1.335,1.435,Math.PI-.82,Math.PI+.82,near?8:5,fit==='core-fit'?(near?4:4):2]])for(let r=0;r<rn;r++)for(let c=0;c<columns;c++)patch("padding",y0+r*(y1-y0)/rn,y0+(r+1)*(y1-y0)/rn,t0+c*(t1-t0)/columns,t0+(c+1)*(t1-t0)/columns,near?(family==='quilt'?3:2):2,near?(family==='quilt'?3:2):2,(u,v)=>.007+.009*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),(u,v)=>.68+.32*Math.sin(Math.PI*u)*Math.sin(Math.PI*v));
 patch("leather",1.041,1.081,0,full,2,near?48:24,()=>.025,()=>.92);
 if(family!=="quilt"){const n=family==="composite"?5:near?12:8,m=family==="composite"?3:5;for(const center of [0,Math.PI])for(let r=0;r<m;r++)for(let c=0;c<n;c++){const arc=.81,span=2*arc/n,step=.32/m,t0=center-arc+c*span+.004,t1=center-arc+(c+1)*span-.004,y0=1.09+r*step;patch("iron",y0,y0+step*(family==="composite"?1.025:1.09),t0,t1,near?2:1,near?2:1,(u,v)=>.030+.006*(1-v)+.003*Math.sin(Math.PI*u),(u,v)=>.8+.2*Math.sin(Math.PI*u)*Math.sin(Math.PI*v),thickness);if(near){const u=.5,v=.76;rivet(y0+(y0+step*(family==='composite'?1.025:1.09)-y0)*v,t0+(t1-t0)*u,.030+.006*(1-v)+.003,.0035,.018);}}for(const center of [0,Math.PI])for(const sign of [-1,1])patch("leather",1.095,1.425,center+sign*.83-.026,center+sign*.83+.026,near?12:6,2,()=>.029,()=>.78);}
 // Belt closure uses four thick metal edges and a central pin; remains visual-only.
 const buckleParts=[[1.048,1.055,-.13,.13],[1.067,1.074,-.13,.13],[1.055,1.067,-.13,-.09],[1.055,1.067,.09,.13],[1.058,1.063,-.10,.10]];
 for(const [a,b,c,e] of buckleParts){patch("iron",a,b,c,e,1,near?3:1,()=>.031,()=>.98,thickness);hardwarePieces++;}
 function write(values,type,component=5126,target=34962,range=false){const n=sizes[type],size=component===5126?4:2;while(bytes.length%4)bytes.push(0);const off=bytes.length,b=new Uint8Array(values.length*size),v=new DataView(b.buffer);values.forEach((x,i)=>{if(!Number.isFinite(x))throw Error("nonfinite");if(size===4)v.setFloat32(i*4,x,true);else{if(x<0||x>65535||!Number.isInteger(x))throw Error("index");v.setUint16(i*2,x,true);}});for(const x of b)bytes.push(x);const bufferView=d.bufferViews.push({buffer:0,byteOffset:off,byteLength:b.length,target})-1,a={bufferView,componentType:component,count:values.length/n,type};if(range){a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);values.forEach((x,i)=>{const j=i%n,v=size===4?Math.fround(x):x;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v);});}return d.accessors.push(a)-1;}
 let triangles=0,vertices=0,maxWeightError=0;const primitives=[];
 for(const [name,s] of surfaces){const nn=Array(s.p.length).fill(0),count=s.p.length/3,q=i=>s.p.slice(i*3,i*3+3);for(let k=0;k<s.ix.length;k+=3){const [a,b,c]=s.ix.slice(k,k+3),v=cross(sub(q(b),q(a)),sub(q(c),q(a)));if(Math.hypot(...v)<1e-10)throw Error("degenerate face");for(const id of [a,b,c])for(let j=0;j<3;j++)nn[id*3+j]+=v[j];}
 const normals=[];for(let i=0;i<count;i++){const v=nn.slice(i*3,i*3+3),l=Math.hypot(...v);if(l<1e-10)throw Error("normal");normals.push(...v.map(x=>x/l));maxWeightError=Math.max(maxWeightError,Math.abs(s.w.slice(i*4,i*4+4).reduce((a,b)=>a+b,0)-1));if(s.j.slice(i*4,i*4+4).some(j=>j<0||j>=44))throw Error("joint");}
 const tex=makeMaterialTexture(name);d.images??=[];d.textures??=[];d.samplers??=[];
 const sampler=d.samplers.push({magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497})-1;
 const texture=(kind,asset)=>{const source=d.images.push({name:"M36 "+name+" "+kind,uri:asset.uri})-1;return d.textures.push({source,sampler})-1;};
 const orm=texture("ORM",tex.orm);
 // Metal side-wall UVs are degenerate until the atlas pass; do not attach a normal map to those faces.
 const normalTexture=name==="iron"?{}:{normalTexture:{index:texture("normal",tex.normal),scale:name==="padding"?.65:.4}};
 const material=d.materials.push({name:"M36 "+name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1],metallicFactor:name==="iron"?.78:0,roughnessFactor:1,metallicRoughnessTexture:{index:orm}},...normalTexture,doubleSided:false})-1;
 primitives.push({attributes:{POSITION:write(s.p,"VEC3",5126,34962,true),NORMAL:write(normals,"VEC3"),TEXCOORD_0:write(s.uv,"VEC2"),COLOR_0:write(s.c,"VEC3"),JOINTS_0:write(s.j,"VEC4",5123),WEIGHTS_0:write(s.w,"VEC4")},indices:write(s.ix,"SCALAR",5123,34963),material});triangles+=s.ix.length/3;vertices+=count;}
 if(triangles>(near?7000:2500)||primitives.length>3||maxWeightError>1e-6)throw Error("budget "+triangles);
 const mesh=d.meshes.push({name:"M36 "+family+" "+lod,primitives})-1,node=d.nodes.push({name:"M36_Equipment_"+family,mesh,skin:0})-1;d.scenes[d.scene||0].nodes.push(node);while(bytes.length%4)bytes.push(0);let enc="";for(let i=0;i<bytes.length;i+=3){const a=bytes[i],b=bytes[i+1]||0,c=bytes[i+2]||0,v=(a<<16)|(b<<8)|c;enc+=abc[v>>18&63]+abc[v>>12&63]+(i+1<bytes.length?abc[v>>6&63]:"=")+(i+2<bytes.length?abc[v&63]:"=");}d.buffers[0]={byteLength:bytes.length,uri:"data:application/octet-stream;base64,"+enc};const audit={family,lod,fit,vertices,triangles,primitives:primitives.length,patches,closedPanels,closedEdges,hardwarePieces,metalThicknessM:thickness,minRadialClearanceM:minClearance,maxWeightError,skinJoints:44,textureCount:(d.images?.length??0)-(base.images?.length??0),textureResolution:64,addedBytes:bytes.length-base.buffers[0].byteLength};d.asset.extras={...d.asset.extras,m36:audit};return {doc:d,audit};
}
