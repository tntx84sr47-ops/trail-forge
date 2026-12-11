// Optional glTF localized body morphs; not biomechanical simulation.
function createHorseBodyMorph(api){
 const names=['breath','flex.FL','flex.FR','flex.HL','flex.HR'],ids=['FL','FR','HL','HR'],alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',cl=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=cl(x);return x*x*(3-2*x);},band=(x,a,b,c,d)=>smooth((x-a)/(b-a))*smooth((d-x)/(d-c)),add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,s)=>a.map(x=>x*s),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>mul(v,1/Math.hypot(...v));
 function encode(b){let s='';for(let i=0;i<b.length;i+=3){const v=(b[i]<<16)|((b[i+1]||0)<<8)|(b[i+2]||0);s+=alphabet[(v>>>18)&63]+alphabet[(v>>>12)&63]+(i+1<b.length?alphabet[(v>>>6)&63]:'=')+(i+2<b.length?alphabet[v&63]:'=');}return s;}
 function bake(source){
  if(source.meshes?.length!==1||source.meshes[0].primitives.length!==4||source.meshes[0].weights||source.animations.some(a=>a.name==='BreathIdle'))throw Error('unsupported or already morphed horse');
  const b=api.bytes(source),doc=JSON.parse(JSON.stringify(source)),mesh=doc.meshes[0],skin=doc.skins[0],coat=mesh.primitives[0],p=api.read(source,b,coat.attributes.POSITION),n=api.read(source,b,coat.attributes.NORMAL),j=api.read(source,b,coat.attributes.JOINTS_0),w=api.read(source,b,coat.attributes.WEIGHTS_0),trunk=skin.joints.findIndex(i=>doc.nodes[i].name==='trunk'),hips=ids.map(id=>skin.joints.findIndex(i=>doc.nodes[i].name==='hip.'+id));
  if(trunk<0||hips.some(i=>i<0)||doc.materials[coat.material].name!=='Bay coat')throw Error('unsupported joints');
  const chunks=[b];let offset=b.length;
  function append(rows,type,bounds=false){const count=rows.length,n=type==='SCALAR'?1:3,data=new Uint8Array(count*n*4),dv=new DataView(data.buffer);rows.forEach((a,i)=>a.forEach((x,k)=>dv.setFloat32((i*n+k)*4,x,true)));const pad=(4-offset%4)%4;if(pad){chunks.push(new Uint8Array(pad));offset+=pad;}const view=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:data.length})-1;chunks.push(data);offset+=data.length;const a={bufferView:view,componentType:5126,count,type};if(bounds){a.min=Array.from({length:n},(_,k)=>Math.min(...rows.map((_,i)=>dv.getFloat32((i*n+k)*4,true))));a.max=Array.from({length:n},(_,k)=>Math.max(...rows.map((_,i)=>dv.getFloat32((i*n+k)*4,true))));}return doc.accessors.push(a)-1;}
  const bodyCount=source.asset.extras.detail==='near'?205:source.asset.extras.detail==='mid'?107:0;
  if(!bodyCount||!j.slice(0,bodyCount).every((a,i)=>a[0]===trunk&&w[i][0]===1))throw Error('unexpected torso topology');
  function field(k,v){const [x,y,z]=v;if(k===0){const m=band(x,-.55,-.32,.13,.34)*band(y,.91,1.06,1.32,1.50);return [0,-.014*m*smooth((1.28-y)/.26),.045*z*m];}
   const hip=doc.nodes[skin.joints[hips[k-1]]].translation,m=band(y,.57,.69,.84,.96);return [.13*(x-hip[0])*m,0,.13*(z-hip[2])*m];}
  function normalDelta(k,v,n0){const h=1e-4,cols=[0,1,2].map(i=>{const a=[...v],z=[...v];a[i]+=h;z[i]-=h;const d=mul(sub(field(k,a),field(k,z)),1/(2*h));d[i]+=1;return d;});const transformed=unit(add(add(mul(cross(cols[1],cols[2]),n0[0]),mul(cross(cols[2],cols[0]),n0[1])),mul(cross(cols[0],cols[1]),n0[2])));return sub(transformed,n0);}
  coat.targets=names.map((_,k)=>{const dp=[],dn=[];for(let i=0;i<p.length;i++){const active=k===0?i<bodyCount:j[i][0]===hips[k-1]&&w[i][0]>.999;const d=active?field(k,p[i]):[0,0,0];dp.push(d);dn.push(active&&Math.hypot(...d)>1e-12?normalDelta(k,p[i],n[i]):[0,0,0]);}return {POSITION:append(dp,'VEC3',true),NORMAL:append(dn,'VEC3')};});
  for(const prim of mesh.primitives.slice(1)){const count=doc.accessors[prim.attributes.POSITION].count,zero=append(Array.from({length:count},()=>[0,0,0]),'VEC3',true);prim.targets=names.map(()=>({POSITION:zero,NORMAL:zero}));}
  mesh.weights=names.map(()=>0);mesh.extras={...mesh.extras,targetNames:names};const node=doc.nodes.findIndex(n=>n.mesh===0);if(node<0)throw Error('missing mesh node');
  const base={Walk:.12,Trot:.22,Canter:.34,Gallop:.45};
  for(const a of doc.animations){if(!(a.name in base))throw Error('unexpected gait');const input=a.samplers[0].input,times=api.read(source,b,input),angles=ids.map(id=>{const c=a.channels.find(c=>doc.nodes[c.target.node].name==='hip.'+id&&c.target.path==='rotation');if(!c)throw Error('missing hip');return api.read(source,b,a.samplers[c.sampler].output);});
   const rows=times.flatMap((_,i)=>[[base[a.name]],...angles.map(q=>[cl(Math.abs(2*Math.atan2(q[i][2],q[i][3]))/.95)*(.50+base[a.name])])]);for(let k=0;k<5;k++)rows[rows.length-5+k]=[...rows[k]];const output=append(rows,'SCALAR'),sampler=a.samplers.push({input,output,interpolation:'LINEAR'})-1;a.channels.push({sampler,target:{node,path:'weights'}});
  }
  const times=Array.from({length:81},(_,i)=>[i*.05]),weights=times.flatMap(([t])=>[[(1-Math.cos(t*Math.PI/2))*.5],[0],[0],[0],[0]]),input=append(times,'SCALAR',true),output=append(weights,'SCALAR');doc.animations.push({name:'BreathIdle',samplers:[{input,output,interpolation:'LINEAR'}],channels:[{sampler:0,target:{node,path:'weights'}}],extras:{loop:true,weightsOnly:true}});
  const out=new Uint8Array(offset);let cur=0;for(const c of chunks){out.set(c,cur);cur+=c.length;}doc.buffers[0]={...doc.buffers[0],byteLength:out.length,uri:'data:application/octet-stream;base64,'+encode(out)};doc.asset.extras={...doc.asset.extras,bodyMorph:{targets:names,method:'localized analytic displacement and normal correction',nativeValidated:false}};return doc;
 }
 return {bake};
}
export {createHorseBodyMorph};
