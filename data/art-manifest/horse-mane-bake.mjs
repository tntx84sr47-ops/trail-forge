// Optional six-joint mane bake for the existing portable horse; no runtime simulation.
function createManeBaker(api){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',names=['mane.0','mane.1','mane.2','mane.3','mane.4','mane.5'],rad=Math.PI/180,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t),sub=(a,b)=>a.map((x,i)=>x-b[i]),unit=q=>q.map(x=>x/Math.hypot(...q)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),qm=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],axis=(i,a)=>{const q=[0,0,0,Math.cos(a*rad/2)];q[i]=Math.sin(a*rad/2);return q;};
 function encode(b){let s='';for(let i=0;i<b.length;i+=3){const v=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);s+=alphabet[(v>>>18)&63]+alphabet[(v>>>12)&63]+(i+1<b.length?alphabet[(v>>>6)&63]:'=')+(i+2<b.length?alphabet[v&63]:'=');}return s;}
 const gaitAmp={Walk:5,Trot:7,Canter:9,Gallop:11};
 function bake(source,{wind=0}={}){
  if(!Number.isFinite(wind)||Math.abs(wind)>1)throw Error('wind must be normalized -1..1');
  if(source.nodes.some(n=>names.includes(n.name)))throw Error('mane already present');
  const b=api.bytes(source),doc=JSON.parse(JSON.stringify(source)),skin=doc.skins[0],neck=doc.nodes.findIndex(n=>n.name==='neck'),neckSlot=skin.joints.indexOf(neck),prim=doc.meshes[0].primitives[2],attrs=prim.attributes;
  if(neckSlot<0||doc.materials[prim.material].name!=='Mane and tail'||doc.nodes[neck].rotation||doc.nodes[neck].scale)throw Error('unsupported horse rig');
  const ps=api.read(source,b,attrs.POSITION),js=api.read(source,b,attrs.JOINTS_0),ws=api.read(source,b,attrs.WEIGHTS_0),ids=js.map((a,i)=>a[0]===neckSlot&&ws[i][0]===1?i:-1).filter(i=>i>=0),count=ids.length/35;
  if(![6,12].includes(count)||!ids.every((x,i)=>x===ids[0]+i))throw Error('unexpected mane loft topology');
  const first=ids[0],roots=Array.from({length:count},(_,i)=>ps[first+i*35+33]),p0=roots[0],p1=roots.at(-1);
  for(let k=0;k<count;k++)if(Math.hypot(...sub(roots[k],mix(p0,p1,k/(count-1))))>1e-6)throw Error('unexpected root layout');
  const oldCount=skin.joints.length,oldIBM=source.accessors[skin.inverseBindMatrices],iv=source.bufferViews[oldIBM.bufferView],start=(iv.byteOffset||0)+(oldIBM.byteOffset||0);
  if(oldIBM.type!=='MAT4'||oldIBM.componentType!==5126||oldIBM.count!==oldCount||iv.byteStride||iv.buffer!==0)throw Error('unsupported inverse binds');
  const idv=new DataView(b.buffer,b.byteOffset,b.byteLength),matrix=Array.from({length:oldCount*16},(_,i)=>idv.getFloat32(start+i*4,true)),neckBind=matrix.slice(neckSlot*16,neckSlot*16+16),neckPos=[-neckBind[12],-neckBind[13],-neckBind[14]];
  if(neckBind.some((x,i)=>i<12&&Math.abs(x-([0,5,10].includes(i)?1:0))>1e-7))throw Error('unsupported neck bind');
  const chunks=[b];let offset=b.length;
  function append(rows,type,componentType,target){const n={VEC4:4,MAT4:16}[type],size=componentType===5126?4:2,data=new Uint8Array(rows.length*n*size),dv=new DataView(data.buffer);rows.forEach((row,i)=>row.forEach((x,j)=>componentType===5126?dv.setFloat32((i*n+j)*size,x,true):dv.setUint16((i*n+j)*size,x,true)));const pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad;}const bv=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length,...(target?{target}:{})})-1;chunks.push(data);offset+=data.length;return doc.accessors.push({bufferView:bv,componentType,count:rows.length,type})-1;}
  for(let i=0;i<6;i++){const p=mix(p0,p1,i/5),idx=doc.nodes.push({name:names[i],translation:sub(p,neckPos)})-1;(doc.nodes[neck].children??=[]).push(idx);skin.joints.push(idx);matrix.push(1,0,0,0,0,1,0,0,0,0,1,0,-p[0],-p[1],-p[2],1);}
  skin.inverseBindMatrices=append(Array.from({length:oldCount+6},(_,i)=>matrix.slice(i*16,i*16+16)),'MAT4',5126);
  for(let k=0;k<count;k++){const t=k/(count-1)*5,lo=Math.floor(t),hi=Math.min(5,lo+1),f=t-lo;
   for(let j=0;j<35;j++){const i=first+k*35+j,w=j<11||j===33?0:j<22?.48:1;if(!w)continue;js[i]=[neckSlot,oldCount+lo,oldCount+hi,0];ws[i]=[1-w,w*(1-f),w*f,0];}
  }
  attrs.JOINTS_0=append(js,'VEC4',5123,34962);attrs.WEIGHTS_0=append(ws,'VEC4',5126,34962);
  for(const a of doc.animations){const amp=gaitAmp[a.name];if(!amp)throw Error('unexpected gait');const input=a.samplers[0].input,ts=api.read(source,b,input).map(x=>x[0]),duration=ts.at(-1);
   for(let i=0;i<6;i++){const p=i/5,qs=ts.map(t=>{const u=2*Math.PI*t/duration;return unit(qm(axis(0,amp*Math.sin(u-.8*p)+wind*6),axis(2,amp*.4*Math.sin(2*u-.65*p))));});for(let j=1;j<qs.length;j++)if(dot(qs[j-1],qs[j])<0)qs[j]=qs[j].map(x=>-x);qs[qs.length-1]=[...qs[0]];const output=append(qs,'VEC4',5126),sampler=a.samplers.push({input,output,interpolation:'LINEAR'})-1;a.channels.push({sampler,target:{node:skin.joints[oldCount+i],path:'rotation'}});}
  }
  const out=new Uint8Array(offset);let cursor=0;for(const c of chunks){out.set(c,cursor);cursor+=c.length;}doc.buffers[0]={...doc.buffers[0],byteLength:out.length,uri:'data:application/octet-stream;base64,'+encode(out)};doc.asset.extras={...doc.asset.extras,maneMotion:{joints:6,wind,method:'periodic weighted crest sections',nativeValidated:false}};
  return doc;
 }
 return {bake};
}
export {createManeBaker};
